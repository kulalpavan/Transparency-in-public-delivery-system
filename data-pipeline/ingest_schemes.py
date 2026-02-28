"""
Data Pipeline — How We Load 700+ Schemes
Flow: myScheme API → Clean & Chunk → Embed (text-embedding-3-small) → Store in ChromaDB
Weekly cron job keeps it fresh.
"""

import asyncio
import json
import logging
import re
import uuid
from typing import List, Optional
import httpx
import chromadb
from openai import AsyncOpenAI
from datetime import datetime

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

MYSCHEME_API_BASE = "https://api.myscheme.gov.in"
EMBEDDING_MODEL = "text-embedding-3-small"
CHROMA_HOST = "localhost"
CHROMA_PORT = 8002
COLLECTION_NAME = "yojana_schemes"
BATCH_SIZE = 50
MAX_CHUNK_TOKENS = 500


# ─── Step 1: Fetch from myScheme API ─────────────────────────────────────────

async def fetch_all_schemes(api_key: Optional[str] = None) -> List[dict]:
    """Pull all 700+ schemes from api.myscheme.gov.in — structured JSON, no scraping."""
    headers = {}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    schemes = []
    page = 1

    async with httpx.AsyncClient(timeout=30.0) as client:
        while True:
            try:
                resp = await client.get(
                    f"{MYSCHEME_API_BASE}/schemes",
                    params={"page": page, "limit": 50, "lang": "en"},
                    headers=headers,
                )
                if resp.status_code == 404:
                    break
                resp.raise_for_status()
                data = resp.json()

                batch = data.get("schemes", data.get("data", []))
                if not batch:
                    break

                schemes.extend(batch)
                logger.info(f"Fetched page {page} — {len(batch)} schemes (total: {len(schemes)})")

                if len(batch) < 50:
                    break
                page += 1
            except httpx.HTTPError as e:
                logger.warning(f"API error on page {page}: {e}. Using sample data.")
                break

    if not schemes:
        logger.warning("No schemes fetched from API — using built-in sample schemes")
        schemes = get_sample_schemes()

    logger.info(f"Total schemes fetched: {len(schemes)}")
    return schemes


def get_sample_schemes() -> List[dict]:
    """Sample schemes for development/demo when API is unavailable."""
    return [
        {
            "scheme_code": "PM-KISAN",
            "name": "PM Kisan Samman Nidhi",
            "name_hindi": "पीएम किसान सम्मान निधि",
            "ministry": "Ministry of Agriculture and Farmers Welfare",
            "department": "Department of Agriculture",
            "description": "Income support of Rs. 6000 per year to small and marginal farmers with landholding up to 2 hectares.",
            "benefits": "Rs. 6,000 per year in three equal installments of Rs. 2,000 each directly to bank accounts via DBT.",
            "benefit_amount": 6000,
            "disbursement_method": "DBT",
            "eligibility": {
                "min_age": 18,
                "gender": "All",
                "states": ["ALL"],
                "income_limit": 200000,
                "other": "Must own farmland up to 2 hectares. Aadhaar mandatory."
            },
            "required_documents": ["Aadhaar Card", "Land ownership documents", "Bank passbook"],
            "source_url": "https://pmkisan.gov.in",
        },
        {
            "scheme_code": "PMAY-G",
            "name": "Pradhan Mantri Awaas Yojana - Gramin",
            "name_hindi": "प्रधान मंत्री आवास योजना - ग्रामीण",
            "ministry": "Ministry of Rural Development",
            "department": "Rural Housing",
            "description": "Financial assistance for construction of pucca houses for homeless and kutcha house dwellers in rural areas.",
            "benefits": "Rs. 1.20 lakh in plains and Rs. 1.30 lakh in hilly/difficult areas for house construction.",
            "benefit_amount": 120000,
            "disbursement_method": "DBT",
            "eligibility": {
                "min_age": 18,
                "gender": "All",
                "states": ["ALL"],
                "caste": ["SC", "ST", "OBC", "GEN"],
                "other": "BPL families, homeless, or living in kutcha house. SECC 2011 list."
            },
            "required_documents": ["Aadhaar Card", "BPL Certificate", "Land documents", "Bank passbook"],
            "source_url": "https://pmayg.nic.in",
        },
        {
            "scheme_code": "UJJWALA",
            "name": "Pradhan Mantri Ujjwala Yojana",
            "name_hindi": "प्रधान मंत्री उज्ज्वला योजना",
            "ministry": "Ministry of Petroleum and Natural Gas",
            "department": "Oil and Gas",
            "description": "Free LPG connection to women from BPL households to reduce indoor air pollution and health hazards.",
            "benefits": "Free LPG connection. EMI facility for stove and first refill.",
            "benefit_amount": 1600,
            "disbursement_method": "In-kind",
            "eligibility": {
                "min_age": 18,
                "gender": "Female",
                "states": ["ALL"],
                "caste": ["SC", "ST", "OBC", "GEN"],
                "other": "BPL household. No LPG connection in household."
            },
            "required_documents": ["Aadhaar Card", "BPL ration card", "Bank passbook", "Self-declaration"],
            "source_url": "https://pmuy.gov.in",
        },
        {
            "scheme_code": "PMSBY",
            "name": "Pradhan Mantri Suraksha Bima Yojana",
            "name_hindi": "प्रधान मंत्री सुरक्षा बीमा योजना",
            "ministry": "Ministry of Finance",
            "department": "Financial Services",
            "description": "Accidental death and disability insurance cover for Rs. 2 lakh at annual premium of Rs. 12.",
            "benefits": "Rs. 2 lakh for accidental death/total disability; Rs. 1 lakh for partial disability.",
            "benefit_amount": 200000,
            "disbursement_method": "Insurance Claim",
            "eligibility": {
                "min_age": 18,
                "max_age": 70,
                "gender": "All",
                "states": ["ALL"],
                "other": "Must have savings bank account. Annual premium Rs. 12."
            },
            "required_documents": ["Aadhaar Card", "Bank account details"],
            "source_url": "https://jansuraksha.gov.in",
        },
        {
            "scheme_code": "PMJJBY",
            "name": "Pradhan Mantri Jeevan Jyoti Bima Yojana",
            "name_hindi": "प्रधान मंत्री जीवन ज्योति बीमा योजना",
            "ministry": "Ministry of Finance",
            "department": "Financial Services",
            "description": "Life insurance cover of Rs. 2 lakh at yearly premium of Rs. 330.",
            "benefits": "Rs. 2 lakh life insurance cover on death due to any cause.",
            "benefit_amount": 200000,
            "disbursement_method": "Insurance Claim",
            "eligibility": {
                "min_age": 18,
                "max_age": 50,
                "gender": "All",
                "states": ["ALL"],
                "other": "Must have savings bank/post office account. Annual premium Rs. 330."
            },
            "required_documents": ["Aadhaar Card", "Bank account details"],
            "source_url": "https://jansuraksha.gov.in",
        },
        {
            "scheme_code": "APY",
            "name": "Atal Pension Yojana",
            "name_hindi": "अटल पेंशन योजना",
            "ministry": "Ministry of Finance",
            "department": "Financial Services",
            "description": "Pension scheme for unorganised sector workers to get fixed monthly pension of Rs. 1000-5000 after age 60.",
            "benefits": "Guaranteed monthly pension of Rs. 1000, 2000, 3000, 4000, or 5000 after age 60.",
            "benefit_amount": 5000,
            "disbursement_method": "Monthly pension",
            "eligibility": {
                "min_age": 18,
                "max_age": 40,
                "gender": "All",
                "states": ["ALL"],
                "other": "Must have savings bank/post office account. Not an income tax payer."
            },
            "required_documents": ["Aadhaar Card", "Bank account details", "Mobile number"],
            "source_url": "https://enps.nsdl.com",
        },
        {
            "scheme_code": "PMJAY",
            "name": "Pradhan Mantri Jan Arogya Yojana (Ayushman Bharat)",
            "name_hindi": "प्रधान मंत्री जन आरोग्य योजना (आयुष्मान भारत)",
            "ministry": "Ministry of Health and Family Welfare",
            "department": "National Health Authority",
            "description": "Health insurance of Rs. 5 lakh per family per year for secondary and tertiary hospitalization.",
            "benefits": "Rs. 5 lakh health cover per family per year. Cashless treatment at empanelled hospitals.",
            "benefit_amount": 500000,
            "disbursement_method": "Cashless health services",
            "eligibility": {
                "min_age": 0,
                "max_age": 999,
                "gender": "All",
                "states": ["ALL"],
                "caste": ["SC", "ST", "OBC", "GEN"],
                "other": "SECC 2011 database. BPL or identified beneficiary families."
            },
            "required_documents": ["Aadhaar Card", "Ration card", "Income certificate"],
            "source_url": "https://pmjay.gov.in",
        },
        {
            "scheme_code": "NSFDC",
            "name": "National Scheduled Castes Finance and Development Corporation",
            "name_hindi": "राष्ट्रीय अनुसूचित जाति वित्त एवं विकास निगम",
            "ministry": "Ministry of Social Justice and Empowerment",
            "department": "NSFDC",
            "description": "Concessional loans for economic and developmental activities for SC people below double poverty line.",
            "benefits": "Loans at concessional interest rates (2-6%) up to Rs. 15 lakh for income generating activities.",
            "benefit_amount": 1500000,
            "disbursement_method": "Loan",
            "eligibility": {
                "min_age": 18,
                "gender": "All",
                "states": ["ALL"],
                "caste": ["SC"],
                "income_limit": 162000,
                "other": "Annual family income below double the poverty line."
            },
            "required_documents": ["Aadhaar Card", "Caste certificate", "Income certificate", "Bank passbook"],
            "source_url": "https://www.nsfdc.nic.in",
        },
    ]


# ─── Step 2: Clean & Chunk ────────────────────────────────────────────────────

def clean_text(text: str) -> str:
    """Strip HTML, normalize whitespace."""
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def chunk_scheme(scheme: dict) -> List[dict]:
    """
    Split each scheme into focused chunks:
    - eligibility chunk
    - benefits chunk
    - documents chunk
    - overview chunk
    This improves RAG retrieval precision.
    """
    chunks = []
    base_metadata = {
        "scheme_code": scheme.get("scheme_code", ""),
        "scheme_name": scheme.get("name", ""),
        "ministry": scheme.get("ministry", ""),
        "department": scheme.get("department", ""),
    }

    # Overview chunk
    overview = f"""Scheme: {scheme.get('name', '')}
Hindi Name: {scheme.get('name_hindi', '')}
Ministry: {scheme.get('ministry', '')}
Description: {clean_text(scheme.get('description', ''))}"""
    chunks.append({
        "id": f"{scheme.get('scheme_code', uuid.uuid4())}_overview",
        "text": overview,
        "metadata": {**base_metadata, "chunk_type": "overview"},
    })

    # Eligibility chunk
    eligibility = scheme.get("eligibility", {})
    elig_text = f"""Scheme: {scheme.get('name', '')} — ELIGIBILITY CRITERIA
Age: {eligibility.get('min_age', 'Any')} to {eligibility.get('max_age', 'Any')} years
Gender: {eligibility.get('gender', 'All')}
States: {', '.join(eligibility.get('states', ['All India']))}
Income Limit: {'Rs. ' + str(eligibility.get('income_limit')) if eligibility.get('income_limit') else 'No limit'}
Caste Categories: {', '.join(eligibility.get('caste', ['All categories']))}
Other criteria: {eligibility.get('other', 'None')}"""
    chunks.append({
        "id": f"{scheme.get('scheme_code', uuid.uuid4())}_eligibility",
        "text": elig_text,
        "metadata": {**base_metadata, "chunk_type": "eligibility"},
    })

    # Benefits chunk
    benefit_text = f"""Scheme: {scheme.get('name', '')} — BENEFITS AND AMOUNT
Benefits: {clean_text(scheme.get('benefits', ''))}
Benefit Amount: {scheme.get('benefit_amount', 'N/A')}
Disbursement Method: {scheme.get('disbursement_method', 'N/A')}"""
    chunks.append({
        "id": f"{scheme.get('scheme_code', uuid.uuid4())}_benefits",
        "text": benefit_text,
        "metadata": {**base_metadata, "chunk_type": "benefits"},
    })

    # Documents chunk
    docs_list = scheme.get("required_documents", [])
    docs_text = f"""Scheme: {scheme.get('name', '')} — REQUIRED DOCUMENTS
Documents needed to apply: {', '.join(docs_list) if docs_list else 'See official website'}
Apply at: {scheme.get('source_url', 'myscheme.gov.in')}"""
    chunks.append({
        "id": f"{scheme.get('scheme_code', uuid.uuid4())}_documents",
        "text": docs_text,
        "metadata": {**base_metadata, "chunk_type": "documents"},
    })

    return chunks


# ─── Step 3: Embed ────────────────────────────────────────────────────────────

async def embed_chunks(chunks: List[dict], openai_api_key: str) -> List[dict]:
    """Convert each chunk to a vector using text-embedding-3-small."""
    client = AsyncOpenAI(api_key=openai_api_key)
    texts = [c["text"] for c in chunks]

    logger.info(f"Embedding {len(texts)} chunks...")
    # Process in batches of 100
    all_embeddings = []
    for i in range(0, len(texts), 100):
        batch = texts[i:i+100]
        response = await client.embeddings.create(
            model=EMBEDDING_MODEL,
            input=batch,
        )
        all_embeddings.extend([r.embedding for r in response.data])
        logger.info(f"  Embedded {min(i+100, len(texts))}/{len(texts)}")

    for chunk, embedding in zip(chunks, all_embeddings):
        chunk["embedding"] = embedding

    return chunks


# ─── Step 4: Store in ChromaDB ────────────────────────────────────────────────

def store_in_chromadb(chunks: List[dict], reset: bool = False):
    """Store embeddings + metadata in ChromaDB. Weekly cron keeps it fresh."""
    client = chromadb.HttpClient(host=CHROMA_HOST, port=CHROMA_PORT)

    if reset:
        try:
            client.delete_collection(COLLECTION_NAME)
            logger.info(f"Deleted existing collection '{COLLECTION_NAME}'")
        except Exception:
            pass

    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )

    # Store in batches
    for i in range(0, len(chunks), BATCH_SIZE):
        batch = chunks[i:i+BATCH_SIZE]
        collection.upsert(
            ids=[c["id"] for c in batch],
            embeddings=[c["embedding"] for c in batch],
            documents=[c["text"] for c in batch],
            metadatas=[c["metadata"] for c in batch],
        )
        logger.info(f"Stored batch {i//BATCH_SIZE + 1} ({min(i+BATCH_SIZE, len(chunks))}/{len(chunks)} chunks)")

    logger.info(f"✅ Ingestion complete. Total chunks in DB: {collection.count()}")
    return collection.count()


# ─── Main Pipeline ────────────────────────────────────────────────────────────

async def run_pipeline(openai_api_key: str, myscheme_api_key: Optional[str] = None, reset: bool = True):
    start = datetime.utcnow()
    logger.info("=" * 60)
    logger.info("🚀 YojanaTracker Data Pipeline Starting")
    logger.info("=" * 60)

    # Step 1: Fetch
    logger.info("\n📡 Step 1: Fetching schemes from myScheme API...")
    schemes = await fetch_all_schemes(myscheme_api_key)

    # Step 2: Clean & Chunk
    logger.info(f"\n✂️  Step 2: Cleaning and chunking {len(schemes)} schemes...")
    all_chunks = []
    for scheme in schemes:
        chunks = chunk_scheme(scheme)
        all_chunks.extend(chunks)
    logger.info(f"Total chunks created: {len(all_chunks)}")

    # Step 3: Embed
    logger.info(f"\n🧠 Step 3: Embedding {len(all_chunks)} chunks with {EMBEDDING_MODEL}...")
    all_chunks = await embed_chunks(all_chunks, openai_api_key)

    # Step 4: Store
    logger.info(f"\n💾 Step 4: Storing in ChromaDB (reset={reset})...")
    total_stored = store_in_chromadb(all_chunks, reset=reset)

    elapsed = (datetime.utcnow() - start).total_seconds()
    logger.info(f"\n✅ Pipeline complete in {elapsed:.1f}s")
    logger.info(f"   Schemes processed: {len(schemes)}")
    logger.info(f"   Chunks stored: {total_stored}")
    logger.info("=" * 60)

    return {"schemes": len(schemes), "chunks": total_stored, "elapsed_seconds": elapsed}


if __name__ == "__main__":
    import os
    from dotenv import load_dotenv
    load_dotenv()
    openai_key = os.getenv("OPENAI_API_KEY")
    myscheme_key = os.getenv("MYSCHEME_API_KEY")
    asyncio.run(run_pipeline(openai_key, myscheme_key, reset=True))
