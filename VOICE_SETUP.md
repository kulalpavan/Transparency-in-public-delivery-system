# Voice Recognition Setup Guide

## Issue Fixed

The voice recognition feature was failing with "Could not recognize speech. Please try again." error after the first attempt because:

1. **Wrong API endpoint**: Frontend was calling backend (port 8000) instead of AI engine (port 8001) for voice services
2. **Missing API key**: Voice services require OpenAI API key for Whisper (speech-to-text) and TTS (text-to-speech)
3. **Poor error handling**: No clear error messages when audio was empty or API key was missing
4. **No state cleanup**: Previous transcription/response wasn't cleared on new recording

## Changes Made

### 1. Frontend (`VoiceInteractionWidget.tsx`)
- ✅ Now calls AI engine directly on port 8001 for voice APIs
- ✅ Added empty audio detection (< 1000 bytes)
- ✅ Improved error messages for failed transcription
- ✅ Clear previous results when starting new recording
- ✅ Better validation of transcribed text
- ✅ Uses `NEXT_PUBLIC_AI_ENGINE_URL` environment variable

### 2. AI Engine (`config.py` & `voice_service.py`)
- ✅ Added `OPENAI_API_KEY` configuration field
- ✅ Changed fallback behavior to return clear error instead of mock response
- ✅ Better error messages when API key is missing

## Setup Instructions

### Option 1: With OpenAI API Key (Full Functionality)

1. **Get OpenAI API Key**:
   - Go to https://platform.openai.com/api-keys
   - Create a new API key
   - Copy the key (starts with `sk-...`)

2. **Add to AI Engine `.env` file**:
   ```bash
   cd yojana-tracker/ai-engine
   notepad .env
   ```
   
   Add this line:
   ```
   OPENAI_API_KEY=sk-your-actual-key-here
   ```

3. **Add to Frontend `.env.local` file** (create if doesn't exist):
   ```bash
   cd yojana-tracker/frontend
   notepad .env.local
   ```
   
   Add this line:
   ```
   NEXT_PUBLIC_AI_ENGINE_URL=http://localhost:8001
   ```

4. **Restart services**:
   ```powershell
   # Stop all services (Ctrl+C in each terminal)
   
   # Restart AI Engine
   cd d:\NIMMA DWANI\yojana-tracker\ai-engine
   & "d:\NIMMA DWANI\.venv\Scripts\Activate.ps1"
   $env:PYTHONPATH=".."
   python -m uvicorn main:app --host 127.0.0.1 --port 8001 --reload
   
   # Restart Frontend
   cd d:\NIMMA DWANI\yojana-tracker\frontend
   npm run dev
   ```

### Option 2: Without OpenAI API Key (Limited Functionality)

If you don't have an OpenAI API key, the voice features will show:
> "Voice recognition is not available. OpenAI API key is required for speech-to-text."

You can still use the text-based features:
- Regular scheme search
- Application management
- Dashboard features
- All non-voice functionality

## Testing Voice Recognition

1. Open http://localhost:3002 (or 3001 depending on your port)
2. Log in with demo credentials
3. Find the "Voice Interaction" widget
4. Click the microphone button
5. Speak clearly in Hindi or English
6. Click stop when done
7. Wait for transcription and AI response
8. Audio will play automatically

## Common Issues & Solutions

### Issue: "Could not recognize speech. Please try again."

**Causes:**
- Speaking too quietly or too briefly
- Audio recording is too short (< 1 second)
- Background noise interfering
- Microphone permissions denied

**Solutions:**
- Speak louder and for at least 2-3 seconds
- Grant microphone permissions in browser
- Reduce background noise
- Try speaking in a different environment

### Issue: "Voice recognition is not available"

**Cause:** OpenAI API key is not configured

**Solution:** Follow "Option 1" setup instructions above

### Issue: Can't hear audio response

**Causes:**
- Browser muted or volume too low
- OpenAI API key not configured (TTS requires it)
- Audio playback blocked by browser

**Solutions:**
- Check browser/system volume
- Ensure OPENAI_API_KEY is set in `.env`
- Click "Replay Audio" button to try again

### Issue: Microphone not working

**Solutions:**
- Check browser microphone permissions (address bar icon)
- Try a different browser (Chrome/Edge recommended)
- Check Windows microphone privacy settings
- Restart browser

## API Endpoints

Voice services are hosted on the AI Engine (port 8001):

- `POST /api/voice/speech-to-text` - Convert audio to text
- `POST /api/voice/text-to-speech` - Convert text to audio
- `POST /api/voice/voice-query` - Combined voice query (STT + RAG + TTS)
- `GET /api/voice/health` - Check if voice services are available

## Cost Considerations

OpenAI API usage:
- Whisper API: ~$0.006 per minute of audio
- TTS API: ~$0.015 per 1,000 characters

For testing, costs are minimal. For production, consider:
- Implementing rate limiting
- Caching common queries
- Using local alternatives (Mozilla DeepSpeech, Festival TTS)

## Future Enhancements

- [ ] Add support for local speech recognition (Web Speech API)
- [ ] Implement audio caching for repeated queries
- [ ] Add support for more Indian languages (Tamil, Telugu, etc.)
- [ ] Voice activity detection (auto-stop when user stops speaking)
- [ ] Real-time streaming transcription
- [ ] Offline mode with local models

## Architecture

```
┌─────────────┐
│  Browser    │
│  (Frontend) │
└──────┬──────┘
       │ Audio Blob
       │ via FormData
       ▼
┌─────────────────┐
│  AI Engine      │
│  Port 8001      │
├─────────────────┤
│ /api/voice/     │
│   speech-to-text│ ──► OpenAI Whisper API
│   text-to-speech│ ──► OpenAI TTS API
└─────────────────┘
```

## Browser Compatibility

✅ Chrome/Edge (Recommended)
✅ Firefox
⚠️ Safari (may have audio format issues)
❌ Internet Explorer (not supported)

## Security Notes

- Never commit `.env` files with real API keys to Git
- Add `.env.local` to `.gitignore`
- Use environment variables in production
- Rotate API keys regularly
- Monitor usage on OpenAI dashboard

