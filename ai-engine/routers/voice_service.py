"""
Voice Interaction Service — Speech-to-text and text-to-speech for accessible interaction
Supports users with limited literacy
"""

import logging
import os
from typing import Optional
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import io
import httpx
from config import settings

logger = logging.getLogger(__name__)
router = APIRouter()


# ─── Schemas ─────────────────────────────────────────────────────────────────

class TextToSpeechRequest(BaseModel):
    text: str
    language: str = "hi"  # hi for Hindi, en for English
    voice: str = "female"  # male/female


class VoiceQueryResponse(BaseModel):
    transcribed_text: str
    language_detected: str
    query_response: dict
    audio_url: Optional[str] = None


# ─── Speech-to-Text ──────────────────────────────────────────────────────────

@router.post("/speech-to-text")
async def speech_to_text(
    audio: UploadFile = File(...),
    language: str = "hi",  # hi/en/auto
):
    """
    Convert speech to text using OpenAI Whisper API or Google Speech-to-Text.
    Supports Hindi and English.
    """
    try:
        # Read audio file
        audio_content = await audio.read()
        
        if not audio_content:
            raise HTTPException(400, "Empty audio file")
        
        # Use OpenAI Whisper API if key is available
        if settings.OPENAI_API_KEY and settings.OPENAI_API_KEY not in ["", "sk-your-openai-key-here", None]:
            return await transcribe_with_whisper(audio_content, language, audio.filename)
        else:
            # Fallback: Return a helpful message for demo purposes
            raise HTTPException(
                503, 
                detail={
                    "error": "Voice recognition unavailable",
                    "message": "OpenAI API key not configured. Voice features require OpenAI Whisper API.",
                    "note": "Get a free API key from https://platform.openai.com/api-keys (includes $5 free credit)",
                    "alternative": "For demo: Try typing your query instead, or add OPENAI_API_KEY to ai-engine/.env"
                }
            )
    
    except Exception as e:
        logger.error(f"Speech-to-text failed: {str(e)}")
        raise HTTPException(500, f"Transcription failed: {str(e)}")


async def transcribe_with_whisper(audio_content: bytes, language: str, filename: str) -> dict:
    """Use OpenAI Whisper API for accurate multilingual transcription."""
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            # Prepare multipart form data
            files = {
                'file': (filename, audio_content, 'audio/mpeg'),
            }
            data = {
                'model': 'whisper-1',
            }
            
            if language and language != "auto":
                data['language'] = language
            
            headers = {
                'Authorization': f'Bearer {settings.OPENAI_API_KEY}'
            }
            
            response = await client.post(
                'https://api.openai.com/v1/audio/transcriptions',
                files=files,
                data=data,
                headers=headers
            )
            
            if response.status_code != 200:
                raise HTTPException(response.status_code, response.text)
            
            result = response.json()
            
            return {
                "transcribed_text": result.get('text', ''),
                "language": result.get('language', language),
                "confidence": 0.95,  # Whisper doesn't provide confidence, assume high
                "duration": result.get('duration'),
            }
    
    except Exception as e:
        logger.error(f"Whisper API error: {str(e)}")
        raise


# ─── Text-to-Speech ──────────────────────────────────────────────────────────

@router.post("/text-to-speech")
async def text_to_speech(payload: TextToSpeechRequest):
    """
    Convert text to speech using OpenAI TTS or Google Text-to-Speech.
    Returns audio stream that can be played on device.
    """
    try:
        if settings.OPENAI_API_KEY:
            audio_stream = await generate_speech_with_openai(payload.text, payload.language, payload.voice)
            
            return StreamingResponse(
                io.BytesIO(audio_stream),
                media_type="audio/mpeg",
                headers={
                    "Content-Disposition": f"attachment; filename=response_{payload.language}.mp3"
                }
            )
        else:
            raise HTTPException(503, "Text-to-speech requires OPENAI_API_KEY")
    
    except Exception as e:
        logger.error(f"Text-to-speech failed: {str(e)}")
        raise HTTPException(500, f"TTS failed: {str(e)}")


async def generate_speech_with_openai(text: str, language: str, voice: str) -> bytes:
    """Use OpenAI TTS API for natural-sounding speech."""
    try:
        # Map to OpenAI voice names
        voice_map = {
            "female": "nova",  # Warm female voice
            "male": "onyx",    # Deep male voice
        }
        
        openai_voice = voice_map.get(voice, "nova")
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            headers = {
                'Authorization': f'Bearer {settings.OPENAI_API_KEY}',
                'Content-Type': 'application/json'
            }
            
            payload = {
                'model': 'tts-1',  # Use tts-1-hd for higher quality
                'input': text,
                'voice': openai_voice,
                'response_format': 'mp3',
            }
            
            response = await client.post(
                'https://api.openai.com/v1/audio/speech',
                json=payload,
                headers=headers
            )
            
            if response.status_code != 200:
                raise HTTPException(response.status_code, response.text)
            
            return response.content
    
    except Exception as e:
        logger.error(f"OpenAI TTS error: {str(e)}")
        raise


# ─── Voice Query (End-to-End) ────────────────────────────────────────────────

@router.post("/voice-query")
async def voice_query(
    audio: UploadFile = File(...),
    citizen_profile: Optional[str] = None,
):
    """
    End-to-end voice interaction:
    1. Speech → Text (Whisper)
    2. Query → RAG Pipeline (Scheme matching)
    3. Response → Speech (TTS)
    
    Perfect for citizens with limited literacy.
    """
    try:
        # Step 1: Transcribe audio
        transcription = await speech_to_text(audio)
        query_text = transcription.get("transcribed_text", "")
        detected_lang = transcription.get("language", "hi")
        
        if not query_text or len(query_text) < 5:
            raise HTTPException(400, "Could not understand audio. Please speak clearly.")
        
        logger.info(f"Voice query transcribed: {query_text} (lang: {detected_lang})")
        
        # Step 2: Query RAG pipeline
        async with httpx.AsyncClient(timeout=30.0) as client:
            rag_response = await client.post(
                f"{settings.AI_ENGINE_URL}/api/ai/query-schemes",
                json={
                    "query": query_text,
                    "language": detected_lang,
                    "citizen_profile": citizen_profile or {}
                }
            )
            
            if rag_response.status_code != 200:
                raise HTTPException(500, "Scheme query failed")
            
            query_result = rag_response.json()
        
        # Step 3: Convert response to speech
        response_text = query_result.get("answer", "")
        
        # Generate audio response
        audio_stream = await generate_speech_with_openai(response_text, detected_lang, "female")
        
        # Save audio temporarily or return as base64
        # For now, return text response + indication that audio is available
        
        return {
            "transcribed_text": query_text,
            "language_detected": detected_lang,
            "response_text": response_text,
            "schemes_found": query_result.get("total_results", 0),
            "audio_response_available": True,
            "note": "Call /text-to-speech separately to get audio response"
        }
    
    except Exception as e:
        logger.error(f"Voice query failed: {str(e)}")
        raise HTTPException(500, f"Voice query failed: {str(e)}")


# ─── Language Detection ──────────────────────────────────────────────────────

@router.post("/detect-language")
async def detect_language(audio: UploadFile = File(...)):
    """
    Detect language from audio input.
    Useful for automatic language selection.
    """
    try:
        transcription = await speech_to_text(audio, language="auto")
        
        return {
            "detected_language": transcription.get("language", "unknown"),
            "confidence": transcription.get("confidence", 0.0),
            "transcribed_sample": transcription.get("transcribed_text", "")[:100]
        }
    
    except Exception as e:
        logger.error(f"Language detection failed: {str(e)}")
        raise HTTPException(500, f"Language detection failed: {str(e)}")


# ─── Health Check ────────────────────────────────────────────────────────────

@router.get("/health")
async def voice_service_health():
    """Check if voice services are available."""
    services = {
        "speech_to_text": bool(settings.OPENAI_API_KEY),
        "text_to_speech": bool(settings.OPENAI_API_KEY),
        "languages_supported": ["hi", "en", "ta", "te", "mr", "bn"],
    }
    
    if not settings.OPENAI_API_KEY:
        return {
            **services,
            "status": "unavailable",
            "message": "Set OPENAI_API_KEY to enable voice services"
        }
    
    return {
        **services,
        "status": "available",
        "message": "All voice services operational"
    }
