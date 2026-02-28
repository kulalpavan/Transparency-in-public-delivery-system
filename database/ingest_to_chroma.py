"""
Embed all schemes from SQLite into ChromaDB (local, file-based — no Docker needed).

Pipeline:
  SQLite schemes → 3 text chunks per scheme → sentence-transformers embeddings → ChromaDB

Usage:
  cd d:\\NIMMA DWANI\\yojana-tracker
  pip install chromadb sentence-transformers
  python database/ingest_to_chroma.py [--reset] [--model all-MiniLM-L6-v2]

Args:
  --reset   Wipe existing ChromaDB collection before re-ingesting
  --model   sentence-transformers model (default: all-MiniLM-L6-v2)
"""

import asyncio
import os
import sys
import json
import argparse
import logging

# ── Setup paths ───────────────────────────────────────────────────────────────
REPO_ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
BACKEND_DIR = os.path.join(REPO_ROOT, 'backend')
CHROMA_DIR = os.path.join(REPO_ROOT, 'data', 'chroma')

os.chdir(BACKEND_DIR)
sys.path.insert(0, BACKEND_DIR)
os.environ.setdefault('DATABASE_URL', 'sqlite+aiosqlite:///./yojanatracker.db')

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from sqlalchemy import select
from models import Scheme

logging.basicConfig(level=logging.INFO, format='%(levelname)s  %(message)s')
log = logging.getLogger(__name__)

COLLECTION_NAME = "yojana_schemes"


# ── Chunk builders ────────────────────────────────────────────────────────────

def build_eligibility_chunk(s: Scheme) -> tuple[str, dict]:
    """Returns (text, metadata) for the eligibility chunk."""
    parts = [f"SCHEME: {s.name}"]
    if s.name_hindi:
        parts.append(f"({s.name_hindi})")
    parts.append(f"\nMINISTRY: {s.ministry or '—'}")
    if s.department:
        parts.append(f"\nDEPARTMENT: {s.department}")
    parts.append("\n\nELIGIBILITY CRITERIA:")

    if s.min_age or s.max_age:
        age_str = []
        if s.min_age:
            age_str.append(f"Minimum age {s.min_age} years")
        if s.max_age:
            age_str.append(f"Maximum age {s.max_age} years")
        parts.append(f"- Age: {', '.join(age_str)}")

    if s.gender_eligibility and s.gender_eligibility != "All":
        parts.append(f"- Gender: {s.gender_eligibility} only")

    if s.income_limit:
        parts.append(f"- Annual income must be below Rs {s.income_limit:,.0f}")

    if s.caste_eligibility:
        caste_list = s.caste_eligibility if isinstance(s.caste_eligibility, list) else json.loads(s.caste_eligibility or '[]')
        if caste_list and caste_list != ["GEN", "OBC", "SC", "ST"]:
            parts.append(f"- Caste categories: {', '.join(caste_list)}")

    if s.other_criteria:
        criteria = s.other_criteria if isinstance(s.other_criteria, dict) else json.loads(s.other_criteria or '{}')
        for key, val in criteria.items():
            readable = key.replace("_", " ").title()
            if val is True:
                parts.append(f"- Must be: {readable}")
            elif val is False:
                parts.append(f"- Must NOT have: {readable}")
            else:
                parts.append(f"- {readable}: {val}")

    scope = "Central Government" if s.is_central else "State Government"
    parts.append(f"\nSCOPE: {scope}")

    text = " ".join(parts)
    meta = {
        "scheme_id": s.id,
        "scheme_code": s.scheme_code,
        "scheme_name": s.name,
        "chunk_type": "eligibility",
        "ministry": s.ministry or "",
        "is_central": int(s.is_central or 0),
        "min_age": s.min_age or 0,
        "max_age": s.max_age or 0,
        "income_limit": float(s.income_limit or 0),
        "gender": s.gender_eligibility or "All",
    }
    return text, meta


def build_benefits_chunk(s: Scheme) -> tuple[str, dict]:
    """Returns (text, metadata) for the benefits/description chunk."""
    parts = [f"SCHEME: {s.name}"]
    if s.description:
        parts.append(f"\n\nABOUT: {s.description}")
    if s.benefits:
        parts.append(f"\n\nBENEFITS: {s.benefits}")
    if s.benefit_amount and s.benefit_amount > 0:
        parts.append(f"\n\nAMOUNT: Rs {s.benefit_amount:,.0f}")
    if s.disbursement_method:
        parts.append(f"\nDISBURSEMENT MODE: {s.disbursement_method}")
    if s.source_url:
        parts.append(f"\nOFFICIAL WEBSITE: {s.source_url}")

    text = " ".join(parts)
    meta = {
        "scheme_id": s.id,
        "scheme_code": s.scheme_code,
        "scheme_name": s.name,
        "chunk_type": "benefits",
        "ministry": s.ministry or "",
        "benefit_amount": float(s.benefit_amount or 0),
        "is_central": int(s.is_central or 0),
    }
    return text, meta


def build_documents_chunk(s: Scheme) -> tuple[str, dict]:
    """Returns (text, metadata) for the required documents chunk."""
    parts = [f"SCHEME: {s.name}"]
    parts.append(f"\nFULL NAME: {s.name}")
    if s.name_hindi:
        parts.append(f" ({s.name_hindi})")

    docs = s.required_documents if isinstance(s.required_documents, list) else json.loads(s.required_documents or '[]')
    if docs:
        parts.append("\n\nREQUIRED DOCUMENTS TO APPLY:")
        for doc in docs:
            parts.append(f"- {doc}")
    else:
        parts.append("\n\nREQUIRED DOCUMENTS: Aadhaar Card and relevant supporting documents as per department norms.")

    parts.append(f"\nHOW TO APPLY: Visit the official portal at {s.source_url or 'myscheme.gov.in'} or nearest Common Service Centre (CSC).")
    parts.append(f"\nSCHEME CODE: {s.scheme_code}")

    text = " ".join(parts)
    meta = {
        "scheme_id": s.id,
        "scheme_code": s.scheme_code,
        "scheme_name": s.name,
        "chunk_type": "documents",
        "ministry": s.ministry or "",
        "is_central": int(s.is_central or 0),
    }
    return text, meta


def make_chunks(s: Scheme) -> list[tuple[str, str, dict]]:
    """Returns list of (chunk_id, text, metadata) for a scheme."""
    chunks = []
    for idx, (text, meta) in enumerate([
        build_eligibility_chunk(s),
        build_benefits_chunk(s),
        build_documents_chunk(s),
    ]):
        chunk_type = ["eligibility", "benefits", "documents"][idx]
        chunk_id = f"{s.id}_{chunk_type}"
        chunks.append((chunk_id, text, meta))
    return chunks


# ── Fetch schemes from SQLite ─────────────────────────────────────────────────

async def fetch_all_schemes() -> list:
    engine = create_async_engine(
        os.environ['DATABASE_URL'],
        echo=False,
        connect_args={"check_same_thread": False},
    )
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        result = await session.execute(select(Scheme))
        schemes = result.scalars().all()
    await engine.dispose()
    return schemes


# ── Main ingest ───────────────────────────────────────────────────────────────

def run_ingest(model_name: str, reset: bool):
    import chromadb
    from chromadb.config import Settings as ChromaSettings
    from sentence_transformers import SentenceTransformer

    log.info(f"Loading sentence-transformer model: {model_name}")
    model = SentenceTransformer(model_name)
    log.info("Model loaded.")

    # Local persistent ChromaDB — no Docker
    os.makedirs(CHROMA_DIR, exist_ok=True)
    log.info(f"ChromaDB path: {CHROMA_DIR}")
    client = chromadb.PersistentClient(
        path=CHROMA_DIR,
        settings=ChromaSettings(anonymized_telemetry=False),
    )

    if reset:
        try:
            client.delete_collection(COLLECTION_NAME)
            log.info(f"Deleted existing collection: {COLLECTION_NAME}")
        except Exception:
            pass

    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )
    existing_ids = set(collection.get()["ids"])
    log.info(f"Existing chunks in collection: {len(existing_ids)}")

    schemes = asyncio.run(fetch_all_schemes())
    log.info(f"Found {len(schemes)} schemes in SQLite")

    if not schemes:
        log.error("No schemes found in DB! Run 'python database/fetch_myscheme.py' first.")
        sys.exit(1)

    all_chunks = []
    for s in schemes:
        all_chunks.extend(make_chunks(s))

    # Filter already-ingested
    new_chunks = [(cid, txt, meta) for cid, txt, meta in all_chunks if cid not in existing_ids]
    log.info(f"New chunks to ingest: {len(new_chunks)} (skipping {len(all_chunks) - len(new_chunks)} existing)")

    if not new_chunks:
        print("\n[OK] ChromaDB already up-to-date — nothing new to ingest.")
        return

    # Batch embed and upsert
    BATCH = 64
    total_done = 0
    for i in range(0, len(new_chunks), BATCH):
        batch = new_chunks[i : i + BATCH]
        ids = [c[0] for c in batch]
        texts = [c[1] for c in batch]
        metas = [c[2] for c in batch]

        log.info(f"Embedding batch {i // BATCH + 1} ({len(batch)} chunks)...")
        embeddings = model.encode(texts, show_progress_bar=False).tolist()

        collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=texts,
            metadatas=metas,
        )
        total_done += len(batch)
        print(f"  [{total_done}/{len(new_chunks)}] ingested", end="\r", flush=True)

    print()
    total_in_collection = collection.count()
    print(f"\n[OK] Ingested {total_done} new chunks into ChromaDB.")
    print(f"     Total chunks in collection '{COLLECTION_NAME}': {total_in_collection}")
    print(f"     ChromaDB path: {CHROMA_DIR}")
    print("\n     Next step: start ai-engine with local mode enabled.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="all-MiniLM-L6-v2",
                        help="sentence-transformers model name (default: all-MiniLM-L6-v2)")
    parser.add_argument("--reset", action="store_true",
                        help="Delete and re-create the ChromaDB collection first")
    args = parser.parse_args()

    try:
        import chromadb
        import sentence_transformers
    except ImportError as e:
        print(f"\n[ERROR] Missing dependency: {e}")
        print("Install with:\n  pip install chromadb sentence-transformers\n")
        sys.exit(1)

    run_ingest(args.model, args.reset)
