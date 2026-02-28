from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import time

from rag_pipeline import rag_pipeline
from ocr_service import ocr_service
from eligibility_optimizer import (
    eligibility_cache, 
    batch_eligibility_check, 
    perf_monitor,
    quick_eligibility_prefilter
)

router = APIRouter()


class QuerySchemesRequest(BaseModel):
    query: str
    language: str = "en"
    citizen_profile: dict


class OCRVerifyRequest(BaseModel):
    document_id: str
    document_type: str
    file_content_b64: str
    use_textract: bool = False


class EligibilityCheckRequest(BaseModel):
    scheme_id: str
    citizen_profile: dict


class BatchEligibilityCheckRequest(BaseModel):
    schemes: List[dict]  # List of scheme objects with metadata
    citizen_profile: dict


@router.post("/query-schemes")
async def query_schemes(payload: QuerySchemesRequest):
    """
    RAG-powered scheme discovery.
    Citizen describes situation → top matching schemes with eligibility explanations.
    Auto-falls back to local mode if Gemini API is unavailable.
    """
    try:
        result = await rag_pipeline.query_schemes(
            query=payload.query,
            citizen_profile=payload.citizen_profile,
            language=payload.language,
        )
        return result
    except TimeoutError:
        raise HTTPException(
            status_code=504,
            detail="Request timeout. Please try again with a simpler query."
        )
    except ConnectionError:
        raise HTTPException(
            status_code=502,
            detail="Service connectivity issue. Please try again in a moment."
        )
    except Exception as e:
        import logging
        error_msg = str(e)
        logging.error(f"AI query error: {error_msg}", exc_info=True)
        
        # Don't expose internal quota/API errors to users
        if "429" in error_msg or "quota" in error_msg.lower():
            raise HTTPException(
                status_code=503,
                detail="AI service is currently at capacity. Please try again in a few moments."
            )
        
        raise HTTPException(
            status_code=500,
            detail="Unable to process query. Please try again."
        )


@router.get("/ocr-status")
async def ocr_status():
    """Debug endpoint to check OCR service configuration"""
    import ocr_service as ocr_module
    return {
        "tesseract_available": ocr_module._TESSERACT_AVAILABLE,
        "gemini_available": ocr_module._GEMINI_AVAILABLE,
        "gemini_models_count": len(ocr_module._GEMINI_MODELS),
        "gemini_keys_count": len(ocr_module._GEMINI_API_KEYS),
        "ocr_engine_priority": ["Tesseract", "Gemini Vision", "PIL Image Quality"] if ocr_module._TESSERACT_AVAILABLE else ["Gemini Vision", "PIL Image Quality"] if ocr_module._GEMINI_AVAILABLE else ["PIL Image Quality"]
    }


@router.post("/ocr-verify")
async def ocr_verify(payload: OCRVerifyRequest):
    """
    OCR + cross-validation.
    Kills rejection rates by verifying documents before submission.
    """
    try:
        raw = await ocr_service.verify_document(
            image_b64=payload.file_content_b64,
            document_type=payload.document_type,
            use_textract=payload.use_textract,
        )

        # Normalise to the shape the frontend expects
        status = raw.get("status", "failed")
        is_valid = status in ("verified", "verified_with_warnings")
        issues = list(raw.get("issues", []))
        if not is_valid and raw.get("reason"):
            issues.insert(0, raw["reason"])

        return {
            "document_id": payload.document_id,
            "valid": is_valid,
            "status": status,
            "document_type": raw.get("document_type", payload.document_type),
            "extracted_data": raw.get("extracted_fields", {}),
            "confidence": raw.get("confidence_score", 0.0),
            "issues": issues,
            "raw_text_preview": raw.get("raw_text_preview", ""),
            "ocr_engine": raw.get("ocr_engine", "unknown"),
        }
    except Exception as e:
        raise HTTPException(500, f"OCR verification failed: {str(e)}")


@router.post("/check-eligibility")
async def check_eligibility(payload: EligibilityCheckRequest):
    """
    Optimized eligibility check with caching.
    Target: <30 seconds response time (well under 2 minute requirement).
    """
    start_time = time.time()
    
    try:
        # Check cache first
        cached_result = eligibility_cache.get(payload.scheme_id, payload.citizen_profile)
        
        if cached_result:
            duration = time.time() - start_time
            perf_monitor.record_check(duration, cache_hit=True)
            
            return {
                **cached_result,
                "cached": True,
                "response_time_seconds": round(duration, 3)
            }
        
        # Cache miss - run full eligibility check
        result = await rag_pipeline.check_eligibility(
            scheme_id=payload.scheme_id,
            citizen_profile=payload.citizen_profile,
        )
        
        # Cache the result
        eligibility_cache.set(payload.scheme_id, payload.citizen_profile, result)
        
        duration = time.time() - start_time
        perf_monitor.record_check(duration, cache_hit=False)
        
        return {
            **result,
            "cached": False,
            "response_time_seconds": round(duration, 3)
        }
        
    except Exception as e:
        raise HTTPException(500, f"Eligibility check failed: {str(e)}")


@router.post("/batch-eligibility-check")
async def batch_eligibility_check_api(payload: BatchEligibilityCheckRequest):
    """
    ⚡ FAST BATCH ELIGIBILITY CHECK — Check multiple schemes in parallel.
    
    Optimizations:
    1. Rule-based pre-filtering (age, gender, income, state, caste) - instant
    2. Cache lookup for previously checked schemes
    3. RAG queries only for schemes needing detailed verification
    
    Target: 10-20 schemes in <30 seconds (far under 2 minute requirement)
    """
    start_time = time.time()
    
    try:
        results = await batch_eligibility_check(
            payload.schemes, 
            payload.citizen_profile, 
            rag_pipeline
        )
        
        duration = time.time() - start_time
        
        # Count eligible schemes
        eligible_count = sum(1 for r in results if r.get("eligible") == True)
        cached_count = sum(1 for r in results if r.get("cached") == True)
        fast_filtered_count = sum(1 for r in results if r.get("fast_filtered") == True)
        
        return {
            "total_schemes_checked": len(results),
            "eligible_schemes": eligible_count,
            "ineligible_schemes": len(results) - eligible_count,
            "cached_results": cached_count,
            "fast_filtered": fast_filtered_count,
            "rag_queries": len(results) - cached_count - fast_filtered_count,
            "results": results,
            "response_time_seconds": round(duration, 3),
            "performance": "Excellent ⚡" if duration < 30 else "Good ✓" if duration < 60 else "Acceptable" if duration < 120 else "Slow ⚠",
        }
        
    except Exception as e:
        raise HTTPException(500, f"Batch eligibility check failed: {str(e)}")


@router.get("/health")
async def ai_health():
    return {
        "status": "healthy",
        "rag_initialized": rag_pipeline.initialized,
        "model": "gpt-4o",
        "embedding": "text-embedding-3-small",
        "cache_enabled": True,
        "cache_size": eligibility_cache.size(),
    }


@router.get("/performance-stats")
async def get_performance_stats():
    """
    Get performance statistics for eligibility checks.
    Ensures we're meeting the <2 minute target.
    """
    return perf_monitor.get_stats()


@router.post("/clear-cache")
async def clear_eligibility_cache():
    """Clear the eligibility cache (admin use)."""
    eligibility_cache.clear()
    return {"message": "Eligibility cache cleared", "cache_size": 0}
