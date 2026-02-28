"""
OCR + Cross-Validation Service
Priority:
  1. Tesseract (local, if installed)
  2. Gemini Vision API (cloud, actual read of the image)
  3. PIL image-quality check (sanity fallback)
"""

import base64
import json
import logging
import re
from io import BytesIO
from PIL import Image

logger = logging.getLogger(__name__)

# ── Tesseract availability ────────────────────────────────────────────────────
_TESSERACT_AVAILABLE = False
try:
    import pytesseract
    pytesseract.get_tesseract_version()
    _TESSERACT_AVAILABLE = True
    logger.info("Tesseract OCR available.")
except Exception:
    logger.warning("Tesseract not found — will try Gemini Vision.")

# ── Gemini availability ───────────────────────────────────────────────────────
_GEMINI_AVAILABLE = False
_GEMINI_MODELS = []
_GEMINI_API_KEYS = []
_CURRENT_GEMINI_KEY_INDEX = 0

try:
    import google.generativeai as genai
    from config import settings
    
    if not settings.local_mode:
        _GEMINI_API_KEYS = settings.get_gemini_api_keys()
        if _GEMINI_API_KEYS:
            # Initialize models for each API key
            for i, api_key in enumerate(_GEMINI_API_KEYS):
                try:
                    genai.configure(api_key=api_key)
                    model = genai.GenerativeModel(settings.LLM_MODEL)
                    _GEMINI_MODELS.append(model)
                    logger.info(f"Gemini Vision OCR key {i+1}/{len(_GEMINI_API_KEYS)} initialized (ending in {api_key[-4:]})")
                except Exception as e:
                    logger.warning(f"Failed to init Gemini key {i+1}: {e}")
            
            if _GEMINI_MODELS:
                _GEMINI_AVAILABLE = True
                logger.info(f"Gemini Vision OCR available with {len(_GEMINI_MODELS)} API key(s).")
            else:
                logger.warning("No Gemini API keys could be initialized.")
        else:
            logger.warning("Gemini API key not set — OCR will use PIL fallback only.")
    else:
        logger.warning("Local mode enabled — OCR will use PIL fallback only.")
except Exception as e:
    logger.warning(f"Gemini init failed: {e}")

# ── Extraction prompts per document type ─────────────────────────────────────
_OCR_PROMPTS = {
    "aadhaar": """You are an OCR engine. Extract these fields from the Aadhaar card image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "aadhaar_number": "XXXX XXXX XXXX", "date_of_birth": "DD/MM/YYYY", "gender": "Male/Female/Transgender", "address": "..." }
Return raw JSON only, no markdown.""",

    "pan": """You are an OCR engine. Extract these fields from the PAN card image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "pan_number": "XXXXXXXXXX", "date_of_birth": "DD/MM/YYYY", "father_name": "..." }
Return raw JSON only, no markdown.""",

    "income_certificate": """You are an OCR engine. Extract these fields from the Income Certificate image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "annual_income": "...", "issuing_authority": "...", "certificate_number": "...", "issue_date": "...", "father_name": "..." }
Return raw JSON only, no markdown.""",

    "caste_certificate": """You are an OCR engine. Extract these fields from the Caste Certificate image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "caste": "...", "sub_caste": "...", "issuing_authority": "...", "certificate_number": "...", "father_name": "..." }
Return raw JSON only, no markdown.""",

    "bank_passbook": """You are an OCR engine. Extract these fields from the Bank Passbook image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "account_holder": "...", "account_number": "...", "ifsc_code": "...", "bank_name": "...", "branch": "...", "address": "..." }
Return raw JSON only, no markdown.""",

    "marksheet": """You are an OCR engine. Extract these fields from the School/College Marksheet image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "roll_number": "...", "enrollment_number": "...", "institution_name": "...", "course_name": "...", "marks_percentage": "...", "cgpa": "...", "year_of_study": "...", "education_level": "...", "passing_year": "...", "total_marks": "...", "obtained_marks": "..." }
Return raw JSON only, no markdown.""",

    "bonafide": """You are an OCR engine. Extract these fields from the Bonafide Certificate image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "roll_number": "...", "institution_name": "...", "course_name": "...", "year_of_study": "...", "education_level": "...", "issue_date": "...", "certificate_number": "..." }
Return raw JSON only, no markdown.""",

    "land_ownership": """You are an OCR engine. Extract these fields from the 7/12 Extract or Land Ownership document image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "owner_name": "...", "survey_number": "...", "land_survey_number": "...", "total_land_area": "...", "land_location": "...", "village": "...", "taluka": "...", "district": "...", "document_number": "..." }
Return raw JSON only, no markdown.""",

    "address_proof": """You are an OCR engine. Extract these fields from the Address Proof document image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "address": "...", "document_type": "...", "issue_date": "..." }
Return raw JSON only, no markdown.""",

    "photo_id": """You are an OCR engine. Extract these fields from the Government Photo ID image.
Return ONLY a valid JSON object with these keys (use null if not found):
{ "name": "...", "id_number": "...", "date_of_birth": "...", "id_type": "...", "address": "..." }
Return raw JSON only, no markdown.""",
}

DOCUMENT_EXTRACTORS = {
    "aadhaar": {
        "patterns": {
            "aadhaar_number": r"\b\d{4}\s?\d{4}\s?\d{4}\b",
            "date_of_birth": r"\b\d{2}/\d{2}/\d{4}\b",
            "gender": r"\b(Male|Female|Transgender)\b",
        }
    },
    "pan": {
        "patterns": {
            "pan_number": r"\b[A-Z]{5}[0-9]{4}[A-Z]\b",
            "date_of_birth": r"\b\d{2}/\d{2}/\d{4}\b",
        }
    },
    "income_certificate": {
        "patterns": {
            "annual_income": r"(?i)annual income[:\s]+(?:Rs\.?\s*)?(\d+[\d,]*)",
        }
    },
    "caste_certificate": {
        "patterns": {
            "caste": r"(?i)\b(SC|ST|OBC|General|EWS)\b",
        }
    },
    "bank_passbook": {
        "patterns": {
            "account_number": r"\b\d{9,18}\b",
            "ifsc_code": r"\b[A-Z]{4}0[A-Z0-9]{6}\b",
        }
    },
}


class OCRService:

    # ── 1. Tesseract ─────────────────────────────────────────────────────────
    def extract_text_tesseract(self, image_bytes: bytes) -> str:
        if not _TESSERACT_AVAILABLE:
            return ""
        try:
            image = Image.open(BytesIO(image_bytes)).convert("L")
            if image.size[0] < 1000:
                scale = 1000 / image.size[0]
                image = image.resize(
                    (int(image.size[0] * scale), int(image.size[1] * scale)),
                    Image.LANCZOS,
                )
            return pytesseract.image_to_string(image, lang="eng+hin")
        except Exception as e:
            logger.error(f"Tesseract failed: {e}")
            return ""

    def extract_fields_from_text(self, text: str, document_type: str) -> dict:
        config = DOCUMENT_EXTRACTORS.get(document_type, {})
        extracted = {}
        scores = {}
        for field, pattern in config.get("patterns", {}).items():
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                extracted[field] = match.group(0).strip()
                scores[field] = 0.9
            else:
                scores[field] = 0.0
        confidence = sum(scores.values()) / max(len(scores), 1)
        return {"extracted_fields": extracted, "confidence_score": confidence}

    # ── 2. Gemini Vision ─────────────────────────────────────────────────────
    async def extract_fields_gemini(self, image_bytes: bytes, document_type: str) -> dict:
        """Use Gemini Vision to read the document and return structured fields with multi-key fallback."""
        global _CURRENT_GEMINI_KEY_INDEX
        
        if not _GEMINI_AVAILABLE or not _GEMINI_MODELS:
            logger.error("Gemini Vision not available - no models initialized")
            return {}
        
        prompt = _OCR_PROMPTS.get(document_type, _OCR_PROMPTS["photo_id"])
        
        # Detect mime type
        try:
            img = Image.open(BytesIO(image_bytes))
            fmt = (img.format or "JPEG").upper()
            mime = "image/jpeg" if fmt in ("JPEG", "JPG") else f"image/{fmt.lower()}"
            logger.info(f"Processing image: {img.size[0]}x{img.size[1]}, format: {fmt}, mime: {mime}")
        except Exception as e:
            logger.error(f"Failed to process image: {e}")
            return {}
        
        # Try each API key sequentially
        for attempt in range(len(_GEMINI_MODELS)):
            current_index = (_CURRENT_GEMINI_KEY_INDEX + attempt) % len(_GEMINI_MODELS)
            model = _GEMINI_MODELS[current_index]
            current_key = _GEMINI_API_KEYS[current_index]
            
            try:
                logger.info(f"Trying Gemini Vision OCR with key {current_index + 1}/{len(_GEMINI_MODELS)} (ending in {current_key[-4:]})")
                
                response = model.generate_content([
                    {"mime_type": mime, "data": image_bytes},
                    prompt,
                ])
                
                raw = response.text.strip()
                logger.info(f"Gemini raw response (first 200 chars): {raw[:200]}")
                
                # Strip markdown code fences if present
                raw = re.sub(r"^```(?:json)?\s*", "", raw)
                raw = re.sub(r"\s*```$", "", raw)
                
                try:
                    data = json.loads(raw)
                    logger.info(f"Parsed JSON data: {data}")
                except json.JSONDecodeError as je:
                    logger.error(f"JSON decode failed: {je}, raw response: {raw}")
                    return {}
                
                # Remove null/empty values so the UI shows only found fields
                data = {k: v for k, v in data.items() if v not in (None, "", "null", "N/A", "n/a")}
                
                confidence = min(0.95, 0.6 + len(data) * 0.07)
                
                logger.info(f"✓ Successfully extracted {len(data)} fields using Gemini key {current_index + 1}: {list(data.keys())}")
                
                # Update the current key index for next call
                _CURRENT_GEMINI_KEY_INDEX = current_index
                
                return {"extracted_fields": data, "confidence_score": confidence}
                
            except Exception as e:
                error_msg = str(e).lower()
                logger.error(f"Gemini Vision OCR attempt {attempt + 1} failed with key {current_index + 1}: {e}")
                logger.error(f"Full error  details: {repr(e)}")
                
                # Check if it's a quota/rate limit error
                if any(keyword in error_msg for keyword in ["quota", "rate limit", "429", "resource exhausted"]):
                    logger.warning(f"Key {current_index + 1} hit quota/rate limit, trying next key...")
                    continue
                # If it's not a quota error, don't retry with other keys
                else:
                    logger.error(f"Non-quota error occurred, stopping retries: {e}")
                    return {}
        
        # All keys exhausted
        logger.error("All Gemini API keys exhausted or failed")
        return {}

    # ── 3. PIL quality check (fallback) ──────────────────────────────────────
    def _validate_image_quality(self, image_bytes: bytes) -> dict:
        issues = []
        try:
            image = Image.open(BytesIO(image_bytes))
            w, h = image.size
            if w < 200 or h < 200:
                issues.append("Image resolution too low — please upload a clearer scan")
            if max(w, h) / max(min(w, h), 1) > 5:
                issues.append("Unusual image dimensions — ensure the full document is captured")
            gray = image.convert("L")
            pixels = list(gray.getdata())
            if pixels:
                sample = pixels[::max(1, len(pixels) // 5000)]
                mean = sum(sample) / len(sample)
                variance = sum((p - mean) ** 2 for p in sample) / len(sample)
                if variance < 100:
                    issues.append("Document appears blank or has very low contrast")
            confidence = max(0.0, min(1.0, 0.85 - len(issues) * 0.2))
            return {"passed": len(issues) == 0, "issues": issues, "confidence": confidence}
        except Exception as e:
            return {"passed": False, "issues": [f"Could not process image: {e}"], "confidence": 0.0}

    # ── AWS Textract path ─────────────────────────────────────────────────────
    async def extract_text_textract(self, image_bytes: bytes) -> str:
        try:
            import boto3
            from config import settings
            client = boto3.client(
                "textract",
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=settings.AWS_REGION,
            )
            response = client.detect_document_text(Document={"Bytes": image_bytes})
            return "\n".join(
                b["Text"] for b in response.get("Blocks", []) if b["BlockType"] == "LINE"
            )
        except Exception as e:
            logger.error(f"Textract failed: {e}")
            return ""

    # ── Main entry point ──────────────────────────────────────────────────────
    async def verify_document(
        self,
        image_b64: str,
        document_type: str,
        use_textract: bool = False,
    ) -> dict:
        # Decode
        try:
            image_bytes = base64.b64decode(image_b64)
        except Exception:
            return {"status": "failed", "reason": "Invalid base64 image data"}

        extracted_fields = {}
        confidence = 0.0
        ocr_engine = "none"

        # ── Path A: Textract ─────────────────────────────────────────────────
        if use_textract:
            text = await self.extract_text_textract(image_bytes)
            if text.strip():
                r = self.extract_fields_from_text(text, document_type)
                extracted_fields = r["extracted_fields"]
                confidence = r["confidence_score"]
                ocr_engine = "textract"

        # ── Path B: Tesseract ────────────────────────────────────────────────
        if not extracted_fields and _TESSERACT_AVAILABLE:
            text = self.extract_text_tesseract(image_bytes)
            if text.strip():
                r = self.extract_fields_from_text(text, document_type)
                extracted_fields = r["extracted_fields"]
                confidence = r["confidence_score"]
                ocr_engine = "tesseract"

        # ── Path C: Gemini Vision ────────────────────────────────────────────
        if not extracted_fields and _GEMINI_AVAILABLE:
            r = await self.extract_fields_gemini(image_bytes, document_type)
            if r.get("extracted_fields"):
                extracted_fields = r["extracted_fields"]
                confidence = r["confidence_score"]
                ocr_engine = "gemini_vision"

        # ── Path D: PIL quality check (last resort) ──────────────────────────
        if not extracted_fields:
            quality = self._validate_image_quality(image_bytes)
            if not quality["passed"]:
                return {
                    "status": "failed",
                    "reason": "Document image quality check failed",
                    "document_type": document_type,
                    "extracted_fields": {},
                    "confidence_score": quality["confidence"],
                    "issues": quality["issues"],
                    "raw_text_preview": "",
                    "ocr_engine": "image_quality_check",
                }
            return {
                "status": "verified",
                "document_type": document_type,
                "extracted_fields": {"status": "Image quality verified — no OCR engine available"},
                "confidence_score": quality["confidence"],
                "issues": [],
                "raw_text_preview": "",
                "ocr_engine": "image_quality_check",
                "note": "No OCR engine available — document validated by image quality only",
            }

        # ── Build validation issues ──────────────────────────────────────────
        issues = []
        if document_type == "aadhaar" and not extracted_fields.get("aadhaar_number"):
            issues.append("Aadhaar number not clearly visible — ensure document is flat and well-lit")
        elif document_type == "pan" and not extracted_fields.get("pan_number"):
            issues.append("PAN number not found — ensure the full card is captured")
        elif document_type == "income_certificate" and not extracted_fields.get("annual_income"):
            issues.append("Income amount not legible — check document quality")

        return {
            "status": "verified" if not issues else "verified_with_warnings",
            "document_type": document_type,
            "extracted_fields": extracted_fields,
            "confidence_score": confidence,
            "issues": issues,
            "raw_text_preview": "",
            "ocr_engine": ocr_engine,
        }


ocr_service = OCRService()
