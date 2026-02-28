"""
Eligibility Check Optimizer — Caching & Performance Enhancements
Ensures eligibility verification completes in under 2 minutes (target: <30 seconds)
"""

import hashlib
import json
import logging
from typing import Optional, Dict, Any
from datetime import datetime, timedelta
from functools import lru_cache

logger = logging.getLogger(__name__)


class EligibilityCache:
    """
    In-memory cache for eligibility checks with TTL.
    Prevents redundant RAG queries for same user+scheme combinations.
    """
    
    def __init__(self, ttl_minutes: int = 60):
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._ttl = timedelta(minutes=ttl_minutes)
    
    def _generate_key(self, scheme_id: str, profile: dict) -> str:
        """Generate cache key from scheme + profile."""
        # Sort profile to ensure consistent hashing
        profile_str = json.dumps(profile, sort_keys=True)
        key_data = f"{scheme_id}:{profile_str}"
        return hashlib.md5(key_data.encode()).hexdigest()
    
    def get(self, scheme_id: str, profile: dict) -> Optional[dict]:
        """Get cached eligibility result if available and not expired."""
        key = self._generate_key(scheme_id, profile)
        
        if key not in self._cache:
            return None
        
        entry = self._cache[key]
        cached_at = entry.get("cached_at")
        
        # Check if expired
        if datetime.utcnow() - cached_at > self._ttl:
            del self._cache[key]
            return None
        
        logger.info(f"Cache HIT for scheme {scheme_id}")
        return entry.get("result")
    
    def set(self, scheme_id: str, profile: dict, result: dict):
        """Store eligibility result in cache."""
        key = self._generate_key(scheme_id, profile)
        self._cache[key] = {
            "result": result,
            "cached_at": datetime.utcnow()
        }
        logger.info(f"Cache SET for scheme {scheme_id}")
    
    def clear(self):
        """Clear all cached entries."""
        self._cache.clear()
        logger.info("Eligibility cache cleared")
    
    def size(self) -> int:
        """Get number of cached entries."""
        return len(self._cache)


# Global cache instance
eligibility_cache = EligibilityCache(ttl_minutes=60)


# ─── Quick Pre-Filter ────────────────────────────────────────────────────────

@lru_cache(maxsize=1000)
def quick_age_filter(scheme_id: str, min_age: Optional[int], max_age: Optional[int], citizen_age: Optional[int]) -> bool:
    """Fast age eligibility check without RAG."""
    if citizen_age is None:
        return True  # Cannot determine, allow RAG to check
    
    if min_age and citizen_age < min_age:
        return False
    
    if max_age and citizen_age > max_age:
        return False
    
    return True


@lru_cache(maxsize=1000)
def quick_gender_filter(scheme_id: str, gender_req: Optional[str], citizen_gender: Optional[str]) -> bool:
    """Fast gender eligibility check."""
    if not gender_req or gender_req.lower() == "all":
        return True
    
    if not citizen_gender:
        return True  # Cannot determine
    
    return citizen_gender.lower() == gender_req.lower()


@lru_cache(maxsize=1000)
def quick_income_filter(scheme_id: str, income_limit: Optional[float], citizen_income: Optional[float]) -> bool:
    """Fast income eligibility check."""
    if not income_limit:
        return True  # No limit
    
    if not citizen_income:
        return True  # Cannot determine
    
    return citizen_income <= income_limit


def quick_eligibility_prefilter(scheme: dict, profile: dict) -> Dict[str, Any]:
    """
    Fast rule-based pre-filter BEFORE expensive RAG query.
    Returns: {"eligible": bool, "reason": str, "needs_rag": bool}
    """
    scheme_id = scheme.get("scheme_code", "")
    
    # Age check
    min_age = scheme.get("min_age")
    max_age = scheme.get("max_age")
    citizen_age = profile.get("age")
    
    if not quick_age_filter(scheme_id, min_age, max_age, citizen_age):
        return {
            "eligible": False,
            "reason": f"Age requirement not met. Scheme requires age {min_age}-{max_age}, citizen is {citizen_age}",
            "needs_rag": False,
            "fast_filtered": True
        }
    
    # Gender check
    gender_req = scheme.get("gender_eligibility")
    citizen_gender = profile.get("gender")
    
    if not quick_gender_filter(scheme_id, gender_req, citizen_gender):
        return {
            "eligible": False,
            "reason": f"Gender requirement not met. Scheme is for {gender_req}",
            "needs_rag": False,
            "fast_filtered": True
        }
    
    # Income check
    income_limit = scheme.get("income_limit")
    citizen_income = profile.get("annual_income")
    
    if not quick_income_filter(scheme_id, income_limit, citizen_income):
        return {
            "eligible": False,
            "reason": f"Income exceeds limit. Maximum allowed: {income_limit}, citizen income: {citizen_income}",
            "needs_rag": False,
            "fast_filtered": True
        }
    
    # State check
    scheme_states = scheme.get("states", ["All India"])
    citizen_state = profile.get("state")
    
    if "All India" not in scheme_states and citizen_state:
        if citizen_state not in scheme_states:
            return {
                "eligible": False,
                "reason": f"State not eligible. Scheme available in: {', '.join(scheme_states)}",
                "needs_rag": False,
                "fast_filtered": True
            }
    
    # Caste check
    caste_eligibility = scheme.get("caste_eligibility", [])
    citizen_caste = profile.get("caste_category")
    
    if caste_eligibility and citizen_caste:
        if citizen_caste not in caste_eligibility:
            return {
                "eligible": False,
                "reason": f"Caste category not eligible. Scheme for: {', '.join(caste_eligibility)}",
                "needs_rag": False,
                "fast_filtered": True
            }
    
    # Passed all quick checks — need RAG for detailed verification
    return {
        "eligible": None,  # Unknown, needs RAG
        "reason": "Passed basic filters, needs detailed RAG verification",
        "needs_rag": True,
        "fast_filtered": False
    }


# ─── Batch Optimization ──────────────────────────────────────────────────────

async def batch_eligibility_check(schemes: list, profile: dict, rag_pipeline) -> list:
    """
    Optimized batch eligibility checking:
    1. Quick pre-filter (rules-based, instant)
    2. Cache lookup
    3. RAG query only for schemes that need it
    
    Target: Complete 10-20 schemes in <30 seconds
    """
    results = []
    schemes_needing_rag = []
    
    for scheme in schemes:
        scheme_id = scheme.get("scheme_code", scheme.get("id"))
        
        # Step 1: Check cache
        cached_result = eligibility_cache.get(scheme_id, profile)
        if cached_result:
            results.append({
                "scheme_id": scheme_id,
                "scheme_name": scheme.get("name", ""),
                **cached_result,
                "cached": True
            })
            continue
        
        # Step 2: Quick pre-filter
        prefilter_result = quick_eligibility_prefilter(scheme, profile)
        
        if not prefilter_result["needs_rag"]:
            # Definitively ineligible, no need for RAG
            result = {
                "scheme_id": scheme_id,
                "scheme_name": scheme.get("name", ""),
                "eligible": prefilter_result["eligible"],
                "reason": prefilter_result["reason"],
                "fast_filtered": True,
                "cached": False
            }
            eligibility_cache.set(scheme_id, profile, result)
            results.append(result)
        else:
            # Needs RAG verification
            schemes_needing_rag.append(scheme)
    
    # Step 3: Batch RAG queries for remaining schemes
    logger.info(f"Quick filtered {len(schemes) - len(schemes_needing_rag)} schemes, running RAG for {len(schemes_needing_rag)}")
    
    for scheme in schemes_needing_rag:
        scheme_id = scheme.get("scheme_code", scheme.get("id"))
        
        # Run RAG check
        try:
            rag_result = await rag_pipeline.check_eligibility(scheme_id, profile)
            
            result = {
                "scheme_id": scheme_id,
                "scheme_name": scheme.get("name", ""),
                **rag_result,
                "fast_filtered": False,
                "cached": False
            }
            
            # Cache the result
            eligibility_cache.set(scheme_id, profile, result)
            results.append(result)
            
        except Exception as e:
            logger.error(f"RAG check failed for {scheme_id}: {str(e)}")
            results.append({
                "scheme_id": scheme_id,
                "scheme_name": scheme.get("name", ""),
                "eligible": None,
                "reason": f"Error checking eligibility: {str(e)}",
                "error": True
            })
    
    return results


# ─── Performance Monitoring ──────────────────────────────────────────────────

class PerformanceMonitor:
    """Track eligibility check performance to ensure <2 minute target."""
    
    def __init__(self):
        self.checks_completed = 0
        self.total_time_seconds = 0.0
        self.cache_hits = 0
        self.cache_misses = 0
    
    def record_check(self, duration_seconds: float, cache_hit: bool = False):
        self.checks_completed += 1
        self.total_time_seconds += duration_seconds
        
        if cache_hit:
            self.cache_hits += 1
        else:
            self.cache_misses += 1
    
    def get_stats(self) -> dict:
        if self.checks_completed == 0:
            return {"message": "No checks completed yet"}
        
        avg_time = self.total_time_seconds / self.checks_completed
        cache_hit_rate = (self.cache_hits / self.checks_completed) * 100 if self.checks_completed > 0 else 0
        
        return {
            "total_checks": self.checks_completed,
            "average_time_seconds": round(avg_time, 2),
            "total_time_seconds": round(self.total_time_seconds, 2),
            "cache_hits": self.cache_hits,
            "cache_misses": self.cache_misses,
            "cache_hit_rate_percent": round(cache_hit_rate, 2),
            "target_met": avg_time < 120,  # <2 minutes
            "performance_rating": "Excellent" if avg_time < 30 else "Good" if avg_time < 60 else "Acceptable" if avg_time < 120 else "Needs Optimization"
        }
    
    def reset(self):
        self.checks_completed = 0
        self.total_time_seconds = 0.0
        self.cache_hits = 0
        self.cache_misses = 0


# Global performance monitor
perf_monitor = PerformanceMonitor()
