"""
RAG Pipeline — Core AI Engine
Dual-mode: LOCAL (sentence-transformers + ChromaDB PersistentClient, free)
           or CLOUD (Google Gemini embeddings + Gemini 1.5, requires API key).

Flow:
  Citizen query → embed → vector search → retrieve top-K scheme chunks →
      LOCAL:  structured answer from retrieved chunks (no LLM cost)
      CLOUD:  Gemini 1.5 generates grounded answer using ONLY retrieved context

Set GEMINI_API_KEY in .env for cloud mode. Leave as default for local mode.
"""

import logging
import os
from typing import Optional, List

import chromadb
from chromadb.config import Settings as ChromaSettings

from config import settings

logger = logging.getLogger(__name__)


# ── System prompt (used in cloud/LLM mode) ───────────────────────────────────
SYSTEM_PROMPT = """You are YojanaTracker — a helpful government assistance advisor helping Indian citizens discover welfare schemes they qualify for.

CRITICAL RULES:
1. You ONLY answer based on the scheme documents provided below. Never make up schemes.
2. If a scheme is not in the retrieved documents, say "I could not find a matching scheme in our database."
3. Always mention the specific eligibility criteria that match the citizen's profile.
4. MUST respond in {language} language. If language is 'en', respond ONLY in English. If 'hi', respond ONLY in Hindi (Devanagari script). If 'kn', respond ONLY in Kannada (Kannada script).
5. Be empathetic and conversational — these are often vulnerable citizens seeking help.
6. For documents: If you find "REQUIRED DOCUMENTS" section in the context, mention them naturally. If not found, say "Contact the department for specific document requirements."

Retrieved Scheme Documents:
{context}

Citizen Profile:
{citizen_profile}

Citizen Query: {query}

IMPORTANT: Your entire response MUST be in {language_full} language as specified. Do not mix languages.

RESPONSE STYLE & FORMATTING:
- Write in a natural, conversational tone like speaking with a helpful government officer
- **Use markdown bold syntax** for scheme names, section headers, and important terms by wrapping them in **double asterisks**
- Example: **Scheme Name**, **Benefits:**, **Why you qualify:**, **Required Documents:**
- Use brief lists for documents or specific eligibility criteria when needed
- Keep the tone warm, informative, and direct

Structure your response naturally:

Start with a brief personalized greeting based on their situation. For each matching scheme, write the scheme name in **bold**, explain what benefits are offered and why they qualify based on their profile. 

Use **bold headers** like:
- **Benefits:** for benefit details
- **Why you qualify:** for eligibility match explanation  
- **Required Documents:** for document list

If documents are listed in the context, mention them naturally. Conclude with clear guidance on how to proceed with the application.

If no schemes match, explain why honestly and suggest alternative steps they can take."""


# ── Local embeddings wrapper ──────────────────────────────────────────────────

class SentenceTransformerEmbedder:
    """Thin wrapper around sentence-transformers for ChromaDB."""

    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        logger.info(f"Loading sentence-transformer model: {model_name} ...")
        from sentence_transformers import SentenceTransformer
        self._model = SentenceTransformer(model_name)
        logger.info("Local embedding model loaded.")

    def embed_query(self, text: str) -> List[float]:
        return self._model.encode(text, show_progress_bar=False).tolist()

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self._model.encode(texts, show_progress_bar=False).tolist()

    # LangChain Embeddings interface compatibility
    def __call__(self, input: List[str]) -> List[List[float]]:
        return self.embed_documents(input)


# ── LangChain Embeddings shim for Chroma vectorstore ─────────────────────────

class _LangChainEmbeddingsShim:
    """Minimal shim so SentenceTransformerEmbedder works with LangChain Chroma."""

    def __init__(self, embedder: SentenceTransformerEmbedder):
        self._embedder = embedder

    def embed_query(self, text: str) -> List[float]:
        return self._embedder.embed_query(text)

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return self._embedder.embed_documents(texts)


# ── RAG Pipeline ──────────────────────────────────────────────────────────────

class RAGPipeline:
    def __init__(self):
        self._chroma_client: Optional[chromadb.Client] = None
        self._collection = None
        self._embedder = None          # SentenceTransformerEmbedder (local) or OpenAIEmbeddings (cloud)
        self._llm = None               # ChatOpenAI (cloud only)
        self._llm_models: List[tuple] = []  # List of (api_key, model) tuples for multi-key fallback
        self._current_key_index = 0    # Track which API key we're currently using
        self._api_keys: List[str] = [] # List of all available API keys
        self.initialized = False
        self._local_mode: Optional[bool] = None

    # ── Initialization ────────────────────────────────────────────────────────

    async def initialize(self):
        """Auto-detect mode and initialize components."""
        self._local_mode = settings.local_mode

        if self._local_mode:
            await self._init_local()
        else:
            await self._init_cloud()

        self.initialized = True
        mode_str = "LOCAL (sentence-transformers + file ChromaDB)" if self._local_mode else "CLOUD (OpenAI + ChromaDB)"
        logger.info(f"RAG pipeline initialized — mode: {mode_str}")

    async def _init_local(self):
        """Initialize with sentence-transformers + persistent ChromaDB."""
        try:
            self._embedder = SentenceTransformerEmbedder(settings.LOCAL_EMBEDDING_MODEL)
        except ImportError:
            logger.error("sentence-transformers not installed. Run: pip install sentence-transformers")
            raise

        chroma_path = settings.CHROMA_PATH
        if not os.path.exists(chroma_path):
            logger.warning(
                f"ChromaDB directory not found: {chroma_path}\n"
                "Run 'python database/fetch_myscheme.py && python database/ingest_to_chroma.py' first."
            )
        os.makedirs(chroma_path, exist_ok=True)

        try:
            self._chroma_client = chromadb.PersistentClient(
                path=chroma_path,
                settings=ChromaSettings(anonymized_telemetry=False),
            )
            self._collection = self._chroma_client.get_or_create_collection(
                name=settings.CHROMA_COLLECTION,
                metadata={"hnsw:space": "cosine"},
            )
            count = self._collection.count()
            logger.info(f"ChromaDB collection '{settings.CHROMA_COLLECTION}': {count} chunks")
        except Exception as e:
            logger.error(f"ChromaDB init failed: {e}")
            raise

    async def _init_cloud(self):
        """Initialize with Google Gemini + ChromaDB (HTTP or Persistent)."""
        try:
            import google.generativeai as genai
        except ImportError:
            logger.error("google-generativeai not installed. Run: pip install google-generativeai")
            raise

        # Get all available API keys
        self._api_keys = settings.get_gemini_api_keys()
        if not self._api_keys:
            logger.warning("No valid Gemini API keys found. Using local mode.")
            await self._init_local()
            return
        
        logger.info(f"Initialized with {len(self._api_keys)} Gemini API key(s) for fallback")
        
        # Store API keys for lazy initialization - don't create models upfront
        # Models will be created on-demand in _llm_answer to save memory
        self._llm_models = [(api_key, None) for api_key in self._api_keys]
        self._current_key_index = 0
        
        # Configure with first API key for now
        genai.configure(api_key=self._api_keys[0])
        self._llm = genai.GenerativeModel(
            model_name=settings.LLM_MODEL,
            generation_config={
                "temperature": 0.1,
                "max_output_tokens": 2000,
            }
        )
        
        # Use local embeddings even in cloud mode (Gemini embeddings handled separately)
        self._embedder = SentenceTransformerEmbedder(settings.LOCAL_EMBEDDING_MODEL)

        if settings.CHROMA_USE_HTTP:
            logger.info(f"Connecting to ChromaDB HTTP at {settings.CHROMA_HOST}:{settings.CHROMA_PORT}")
            self._chroma_client = chromadb.HttpClient(
                host=settings.CHROMA_HOST,
                port=settings.CHROMA_PORT,
            )
        else:
            os.makedirs(settings.CHROMA_PATH, exist_ok=True)
            self._chroma_client = chromadb.PersistentClient(
                path=settings.CHROMA_PATH,
                settings=ChromaSettings(anonymized_telemetry=False),
            )

        self._collection = self._chroma_client.get_or_create_collection(
            name=settings.CHROMA_COLLECTION,
            metadata={"hnsw:space": "cosine"},
        )
        logger.info(f"Gemini LLM ready: {settings.LLM_MODEL}")

    # ── Vector search (works in both modes) ───────────────────────────────────

    def _embed_query(self, text: str) -> List[float]:
        if self._local_mode:
            return self._embedder.embed_query(text)
        else:
            # LangChain OpenAIEmbeddings
            return self._embedder.embed_query(text)

    def _search(self, query: str, k: int = None, where: dict = None) -> list:
        """Returns list of (document_text, metadata, distance)."""
        k = k or settings.TOP_K_RESULTS
        embedding = self._embed_query(query)
        kwargs = dict(query_embeddings=[embedding], n_results=k, include=["documents", "metadatas", "distances"])
        if where:
            kwargs["where"] = where
        result = self._collection.query(**kwargs)
        docs = result["documents"][0]
        metas = result["metadatas"][0]
        distances = result["distances"][0]
        return list(zip(docs, metas, distances))

    # ── Main entry points ─────────────────────────────────────────────────────

    async def query_schemes(self, query: str, citizen_profile: dict, language: str = "en") -> dict:
        """
        RAG query — find matching schemes for a citizen.
        LOCAL:  returns structured answer from chunk content (no LLM cost).
        CLOUD:  GPT-4o generates grounded answer from retrieved chunks.
        """
        if not self.initialized:
            await self.initialize()

        # Retrieve top-K chunks
        hits = self._search(query, k=settings.TOP_K_RESULTS)

        if not hits:
            return {
                "answer": "No matching schemes found in our database for your query. Please try different keywords.",
                "matched_schemes": [],
                "query": query,
                "language": language,
            }

        matched_schemes = []
        for doc_text, meta, distance in hits:
            matched_schemes.append({
                "scheme_name": meta.get("scheme_name"),
                "scheme_code": meta.get("scheme_code"),
                "ministry": meta.get("ministry"),
                "chunk_type": meta.get("chunk_type"),
                "relevance_score": round(1 - float(distance), 4),  # cosine similarity
                "snippet": doc_text[:300],
            })

        if self._local_mode:
            # Free mode: structured answer composed from chunk content
            answer = self._compose_local_answer(query, citizen_profile, hits, language)
            mode = "local"
        else:
            # Cloud mode: Gemini with RAG context (with fallback to local)
            try:
                answer = await self._llm_answer(query, citizen_profile, hits, language)
                mode = "cloud"
            except Exception as e:
                # Ultimate fallback: if _llm_answer itself fails, use local mode
                logger.warning(f"Cloud mode completely failed, using local fallback: {str(e)[:200]}")
                answer = self._compose_local_answer(query, citizen_profile, hits, language)
                mode = "local_fallback"

        return {
            "answer": answer,
            "matched_schemes": matched_schemes,
            "query": query,
            "language": language,
            "mode": mode,
        }

    async def check_eligibility(self, scheme_code: str, citizen_profile: dict) -> dict:
        """Check if citizen is eligible for a specific scheme."""
        if not self.initialized:
            await self.initialize()

        # Search specifically within this scheme's eligibility chunk
        try:
            hits = self._search(
                f"eligibility criteria {scheme_code}",
                k=3,
                where={"scheme_code": scheme_code},
            )
        except Exception:
            # Fallback: no filter
            hits = self._search(f"eligibility criteria {scheme_code}", k=3)

        if not hits:
            return {"eligible": False, "reason": "Scheme not found in vector database."}

        context = "\n".join([doc for doc, _, _ in hits])

        if self._local_mode:
            explanation = self._basic_eligibility_check(context, citizen_profile)
            eligible_guess = any(
                str(v).lower() in context.lower()
                for v in citizen_profile.values()
                if v and len(str(v)) > 2
            )
        else:
            prompt = (
                f"Based on these scheme eligibility criteria:\n{context}\n\n"
                f"Is this citizen eligible?\nCitizen Profile: {citizen_profile}\n\n"
                "Respond: eligible (yes/no), reason (clear explanation), missing_criteria (list if any)."
            )
            response = self._llm.generate_content(prompt)
            explanation = response.text
            eligible_guess = "yes" in explanation.lower()

        return {
            "eligible": eligible_guess,
            "explanation": explanation,
            "scheme_code": scheme_code,
        }

    # ── Local answer composition (no LLM) ─────────────────────────────────────

    def _compose_local_answer(self, query: str, profile: dict, hits: list, language: str = "en") -> str:
        """Build a readable structured answer from retrieved chunk content with proper Markdown formatting."""
        # Note: Local mode always returns English. For Hindi, use cloud mode.
        seen_schemes = {}
        for doc_text, meta, dist in hits:
            code = meta.get("scheme_code", "UNKNOWN")
            if code not in seen_schemes:
                seen_schemes[code] = {
                    "name": meta.get("scheme_name", code),
                    "ministry": meta.get("ministry", "Government of India"),
                    "chunks": [],
                    "score": round(1 - float(dist), 3),
                }
            seen_schemes[code]["chunks"].append((meta.get("chunk_type", ""), doc_text))

        if not seen_schemes:
            return "I couldn't find any schemes matching your query in our database. You may want to try different search terms or visit the [myScheme Portal](https://www.myscheme.gov.in) to browse all available schemes."

        profile_parts = [f"{k} {v}" for k, v in profile.items() if v]
        profile_str = ", ".join(profile_parts) if profile_parts else "your profile"
        
        lines = []
        
        if len(seen_schemes) == 1:
            lines.append(f"Based on {profile_str}, I found a scheme that matches your needs.\n")
        else:
            lines.append(f"Good news! Based on {profile_str}, I found {len(seen_schemes)} schemes you may be eligible for.\n")

        for idx, (code, info) in enumerate(seen_schemes.items(), 1):
            if idx > 1:
                lines.append(f"\n---\n")
            
            lines.append(f"**{info['name']}** (Ministry of {info['ministry']})")
            lines.append(f"Match: {int(info['score'] * 100)}% | Code: {code}\n")
            
            # Collect information
            eligibility_text = ""
            benefits_text = ""
            documents_text = ""
            
            for chunk_type, text in info["chunks"]:
                if chunk_type == "eligibility":
                    elig_part = text.split("ELIGIBILITY CRITERIA:")[-1].strip() if "ELIGIBILITY CRITERIA:" in text else text[:350]
                    eligibility_text = elig_part[:300].strip()
                elif chunk_type == "benefits":
                    ben_part = text.split("BENEFITS:")[-1].split("AMOUNT:")[0].strip() if "BENEFITS:" in text else text[:350]
                    benefits_text = ben_part[:250].strip()
                elif chunk_type == "documents":
                    doc_part = text.split("REQUIRED DOCUMENTS")[1][:400] if "REQUIRED DOCUMENTS" in text else text[:300]
                    documents_text = doc_part[:250].strip()
            
            # Write with bold section headers using markdown
            if benefits_text:
                lines.append(f"\n**Benefits:**")
                lines.append(f"{benefits_text}")
            
            if eligibility_text:
                lines.append(f"\n**Why you qualify:**")
                lines.append(f"{eligibility_text}")
            
            if documents_text:
                # Extract first few document mentions
                doc_lines = [line.strip() for line in documents_text.split('\n') if line.strip()][:3]
                if doc_lines:
                    lines.append(f"\n**Required Documents:**")
                    docs_formatted = ", ".join(doc_lines)
                    lines.append(f"{docs_formatted}")

        lines.append(f"\n\n**Next Steps:**")
        lines.append(f"To apply, visit the official scheme portal or your nearest government office with the required documents. You can also explore more schemes at [myScheme.gov.in](https://www.myscheme.gov.in)")

        return "\n".join(lines)

    def _basic_eligibility_check(self, context: str, profile: dict) -> str:
        """Simple keyword-based eligibility check for local mode."""
        lines = ["Eligibility analysis (AI local mode):\n"]
        lines.append(f"Citizen profile: {profile}\n")
        lines.append("From scheme eligibility criteria:")
        lines.append(context[:800])
        lines.append("\nNote: For precise eligibility, please use the official scheme portal or consult a CSC operator.")
        return "\n".join(lines)

    # ── Cloud LLM answer ──────────────────────────────────────────────────────

    async def _llm_answer(self, query: str, profile: dict, hits: list, language: str = "en") -> str:
        """Generate answer using Gemini with RAG context. Tries all API keys before falling back to local mode."""
        context_parts = []
        for doc_text, meta, _ in hits:
            chunk_type = meta.get('chunk_type', 'general')
            context_parts.append(
                f"Scheme: {meta.get('scheme_name', 'Unknown')}\n"
                f"Ministry: {meta.get('ministry', '')}\n"
                f"Chunk Type: {chunk_type}\n"
                f"Content: {doc_text}"
            )
        context = "\n\n---\n\n".join(context_parts)
        profile_str = ", ".join(f"{k}: {v}" for k, v in profile.items() if v)
        
        # Map language code to full name for clearer instruction
        language_full = "English" if language == "en" else "Hindi" if language == "hi" else "Kannada"

        filled_prompt = SYSTEM_PROMPT.format(
            context=context,
            citizen_profile=profile_str,
            query=query,
            language=language,
            language_full=language_full,
        )
        
        # Try each API key in sequence
        import asyncio
        import google.generativeai as genai
        last_error = None
        
        for attempt_idx, (api_key, cached_model) in enumerate(self._llm_models):
            try:
                # Mask API key for logging (show first/last 4 chars)
                key_display = f"{api_key[:8]}...{api_key[-4:]}" if len(api_key) > 12 else "***"
                logger.info(f"Trying API key {attempt_idx + 1}/{len(self._llm_models)} (ending in {api_key[-4:]})")
                
                # Create model on-demand if not cached
                if cached_model is None:
                    logger.debug(f"Creating model for API key {attempt_idx + 1}")
                    genai.configure(api_key=api_key)
                    model = genai.GenerativeModel(
                        model_name=settings.LLM_MODEL,
                        generation_config={
                            "temperature": 0.1,
                            "max_output_tokens": 2000,
                        }
                    )
                    # Cache it for future use
                    self._llm_models[attempt_idx] = (api_key, model)
                else:
                    model = cached_model
                    genai.configure(api_key=api_key)
                
                response = await asyncio.wait_for(
                    asyncio.to_thread(model.generate_content, filled_prompt),
                    timeout=30.0  # 30 second timeout
                )
                
                # Success! Update current key index and return
                if self._current_key_index != attempt_idx:
                    logger.info(f"Successfully switched to API key {attempt_idx + 1}")
                    self._current_key_index = attempt_idx
                    self._llm = model
                
                return response.text
                
            except asyncio.TimeoutError:
                last_error = f"API key {attempt_idx + 1} timeout"
                logger.warning(f"{last_error} after 30 seconds")
                continue
                
            except Exception as e:
                error_msg = str(e)
                last_error = error_msg
                
                # Check for quota/rate limit errors
                if "429" in error_msg or "quota" in error_msg.lower() or "rate" in error_msg.lower():
                    logger.warning(f"API key {attempt_idx + 1} quota/rate limit: {error_msg[:200]}")
                else:
                    logger.warning(f"API key {attempt_idx + 1} error: {error_msg[:200]}")
                
                # Try next key
                continue
        
        # All API keys failed — fall back to local mode
        logger.error(f"All {len(self._llm_models)} API key(s) failed. Last error: {str(last_error)[:200]}. Using local mode.")
        return self._compose_local_answer(query, profile, hits, language)


# ── Singleton ─────────────────────────────────────────────────────────────────
rag_pipeline = RAGPipeline()

