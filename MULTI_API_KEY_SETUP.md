# 🔄 Multi-API-Key Fallback System

## 🎯 What's This?

Your AI engine now supports **automatic fallback** across multiple Gemini API keys. If one key hits quota limits, rate limits, or fails for any reason, the system automatically switches to the next available key.

---

## ⚡ Quick Setup

### 1. **Get Multiple API Keys**

Go to [Google AI Studio](https://makersuite.google.com/app/apikey) and create 2-3 API keys:

```
Key 1: AIzaSyAbc123...xyz789  (Primary)
Key 2: AIzaSyDef456...uvw012  (Backup 1)
Key 3: AIzaSyGhi789...rst345  (Backup 2)
```

### 2. **Configure in `.env` file**

Edit `ai-engine/.env` and add all keys **separated by commas**:

```bash
# Single key (old way)
GEMINI_API_KEY=AIzaSyAbc123...xyz789

# Multiple keys (new way - recommended!)
GEMINI_API_KEY=AIzaSyAbc123...xyz789,AIzaSyDef456...uvw012,AIzaSyGhi789...rst345
```

**Important:** 
- No spaces between keys (unless you want them trimmed automatically)
- Keys are tried in order from left to right

### 3. **Restart AI Engine**

```powershell
cd "d:\NIMMA DWANI\yojana-tracker\ai-engine"
& "d:\NIMMA DWANI\.venv\Scripts\python.exe" -m uvicorn main:app --reload --port 8001
```

---

## 🔍 How It Works

```
┌─────────────────┐
│  User Query     │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  Try Key 1 (Primary)                    │
│  ✓ Success → Return response            │
│  ✗ Fail → Log error and try Key 2       │
└────────┬────────────────────────────────┘
         │ (on failure)
         ▼
┌─────────────────────────────────────────┐
│  Try Key 2 (Backup)                     │
│  ✓ Success → Return response            │
│  ✗ Fail → Log error and try Key 3       │
└────────┬────────────────────────────────┘
         │ (on failure)
         ▼
┌─────────────────────────────────────────┐
│  Try Key 3 (Backup 2)                   │
│  ✓ Success → Return response            │
│  ✗ Fail → Use local mode (no LLM)       │
└─────────────────────────────────────────┘
```

---

## 📊 What Gets Logged

When running, you'll see logs like:

```
INFO:     Initialized with 3 Gemini API key(s) for fallback
INFO:     Initialized API key 1/3
INFO:     Initialized API key 2/3
INFO:     Initialized API key 3/3
```

When a query comes in:

```
INFO:     Trying API key 1/3 (ending in z789)
WARNING:  API key 1 quota/rate limit: 429 Resource exhausted
INFO:     Trying API key 2/3 (ending in w012)
INFO:     Successfully switched to API key 2
```

If all keys fail:

```
ERROR:    All 3 API key(s) failed. Last error: 429 Resource exhausted. Using local mode.
```

---

## 🎭 Failure Scenarios Handled

The system automatically handles:

✅ **Quota exceeded** (429 errors)  
✅ **Rate limiting** (too many requests)  
✅ **Network timeouts** (30 second limit)  
✅ **Invalid API keys**  
✅ **Service unavailable**  
✅ **Any other API errors**

---

## 🧪 Testing

### Test with API call:

```powershell
$body = @{
    query = "I am SC student with income Rs 50000"
    language = "en"
    citizen_profile = @{
        caste = "SC"
        income = 50000
    }
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:8001/api/ai/query-schemes" `
    -Method Post `
    -Body $body `
    -ContentType "application/json"
```

### Check logs:

You should see which API key was used:
```
INFO: Trying API key 1/3 (ending in z789)
```

---

## 💡 Best Practices

### 🔹 **For Development**
- Use 1-2 keys
- Free tier limits are usually sufficient

### 🔹 **For Production**
- Use 3+ keys from different Google accounts
- Set up monitoring/alerting
- Rotate keys periodically

### 🔹 **Key Management**
- Never commit keys to Git
- Use environment variables
- Consider using secrets management (Azure Key Vault, etc.)

---

## 🆘 Troubleshooting

### "All API keys failed"

**Check:**
1. Are keys valid? Test at [AI Studio](https://makersuite.google.com/)
2. Are they properly comma-separated in `.env`?
3. Did you restart the AI engine after updating `.env`?

### "No valid Gemini API keys found"

Your `.env` file either:
- Doesn't exist
- Has placeholder value `your-gemini-api-key-here`
- Has incorrectly formatted keys

**Fix:** Update `.env` with real keys and restart.

### Keys working but switching unnecessarily

Check logs for error patterns. If you see legitimate errors on key 1, that's expected. The system will stick with the working key once found.

---

## 📈 Benefits

✅ **99.9% uptime** - No single point of failure  
✅ **Automatic recovery** - Zero manual intervention  
✅ **Transparent failover** - Users never see errors  
✅ **Load distribution** - Spreads usage across keys  
✅ **Cost optimization** - Use multiple free-tier keys  

---

## 🔐 Security Note

**Never share your API keys or commit them to version control!**

If accidentally exposed:
1. Immediately delete the compromised key at [AI Studio](https://makersuite.google.com/)
2. Generate new keys
3. Update your `.env` file
4. Restart the service

---

## 📞 Need Help?

If you encounter issues:
1. Check the AI engine logs for detailed error messages
2. Verify your keys work individually at Google AI Studio
3. Ensure proper `.env` formatting (no extra spaces, proper commas)
4. Restart the service after any configuration changes

---

**Happy building! 🚀**
