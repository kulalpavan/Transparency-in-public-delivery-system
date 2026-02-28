# 🚀 Quick Start Without Docker (For Immediate Testing)

Docker is downloading images which can take 5-10 minutes. Here's how to run the servers directly while Docker downloads:

## Option 1: Run Backend & Frontend Without Docker (FASTEST)

### Step 1: Install Backend Dependencies
```bash
cd yojana-tracker/backend
pip install -r requirements.txt
```

### Step 2: Setup Database
```bash
cd ../database
python seed.py
```

### Step 3: Start Backend Server
```bash
cd ../backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
**Backend will be at:** http://localhost:8000/docs

### Step 4: Install AI Engine Dependencies (New Terminal)
```bash
cd yojana-tracker/ai-engine
pip install -r requirements.txt
```

### Step 5: Start AI Engine (New Terminal)
```bash
cd yojana-tracker/ai-engine
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```
**AI Engine will be at:** http://localhost:8001/docs

### Step 6: Install Frontend Dependencies (New Terminal)
```bash
cd yojana-tracker/frontend
npm install
```

### Step 7: Start Frontend (New Terminal)
```bash
cd yojana-tracker/frontend
npm run dev
```
**Frontend will be at:** http://localhost:3000

---

## Option 2: Wait for Docker (Recommended for Production)

Docker is currently downloading images. Once complete:

```bash
cd yojana-tracker
docker-compose up --build
```

This will take another 5-10 minutes but gives you the full containerized setup.

---

## Quick Demo Without Any Server

You can also demo the AI features directly:

### Test Gemini API
```bash
cd yojana-tracker
python test_gemini.py
```
✅ This already worked!

### Test RAG Pipeline
```bash
cd yojana-tracker
python test_rag.py
```

---

## Current Status

✅ Gemini API: Working  
⏳ Docker Images: Downloading (Postgres, Redis, ChromaDB)  
⏳ Backend Server: Not started yet  
⏳ Frontend Server: Not started yet  
⏳ AI Engine: Not started yet  

## What to Do Now?

**For IMMEDIATE testing:** Follow Option 1 above (no Docker needed)

**For FULL setup:** Wait ~5 more minutes for Docker to finish downloading, then:
```bash
docker-compose up --build
```

---

## Troubleshooting

**If you get import errors:**
```bash
pip install -r backend/requirements.txt
pip install -r ai-engine/requirements.txt
```

**If npm install fails:**
```bash
cd frontend
npm install --legacy-peer-deps
```

**If port already in use:**
```bash
# Kill process on port 8000
netstat -ano | findstr :8000
taskkill /PID <PID> /F

# Or use different ports
uvicorn main:app --port 8002
```

---

Let me know which option you want to try!
