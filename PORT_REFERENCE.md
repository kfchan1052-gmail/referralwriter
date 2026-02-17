# ReferralWriter AI — Port & Configuration Reference

## Quick Reference

| Component        | Option 1 | Option 2 | Option 3 |
|-----------------|----------|----------|----------|
| **Backend**     | 3000     | 3003     | TBD      |
| **Frontend**    | 3002     | 3002     | 3002     |
| **Git Branch**  | master   | option2  | option3  |

---

## How to Start Each Option

### Option 1 (Simple API)
**Terminal 1 — Backend:**
```bash
cd ~/Desktop/dental_App/option1/backend
git checkout master
node server.js
# Running on http://localhost:3000
```

**Terminal 2 — Frontend:**
```bash
cd ~/Desktop/dental_App/option1/frontend
npm run dev -- -p 3002
# Running on http://localhost:3002
```

**Frontend API URL** (`recipient-search-dialog.tsx`):
```js
const API_URL = "http://localhost:3000"
```

**Search endpoint:** `POST /api/recommend`

---

### Option 2 (Moderate API)
**Terminal 1 — Backend:**
```bash
cd ~/Desktop/dental_App/option1/backend
git checkout option2
node server.js
# Running on http://localhost:3003
```

**Terminal 2 — Frontend:**
```bash
cd ~/Desktop/dental_App/option1/frontend
npm run dev -- -p 3002
# Running on http://localhost:3002
```

**Frontend API URL** (`recipient-search-dialog.tsx`):
```js
const API_URL = "http://localhost:3003"
```

**Search endpoint:** `POST /api/search/recommend`

---

### Option 3 (Advanced API) — Coming Soon
**Terminal 1 — Backend:**
```bash
cd ~/Desktop/dental_App/option1/backend
git checkout option3
node server.js
# Port: TBD
```

**Frontend API URL** (`recipient-search-dialog.tsx`):
```js
const API_URL = "http://localhost:TBD"
```

**Search endpoint:** `POST /api/search/recommend`

---

## API Endpoints Comparison

| Endpoint                     | Option 1 | Option 2 | Option 3 |
|-----------------------------|----------|----------|----------|
| `GET  /api/health`          | ✅       | ✅       | ✅       |
| `GET  /api/practitioners`   | ✅       | ✅       | ✅       |
| `GET  /api/practitioners/:id` | ✅     | ✅       | ✅       |
| `GET  /api/practices`       | ✅       | ✅       | ✅       |
| `GET  /api/practices/:id`   | ✅       | ✅       | ✅       |
| `POST /api/recommend`       | ✅       | ❌       | ❌       |
| `POST /api/search/recommend`| ❌       | ✅       | ✅       |
| `GET  /api/search/quick`    | ❌       | ✅       | ✅       |
| `GET  /api/search/advanced` | ❌       | ✅       | ✅       |
| `GET  /api/search`          | ✅       | ❌       | ❌       |
| `GET  /api/specialities`    | ✅       | ❌       | ❌       |
| `GET  /api/suburbs`         | ✅       | ❌       | ❌       |
| `GET  /api/utils/specialities` | ❌    | ✅       | ✅       |
| `GET  /api/utils/suburbs`   | ❌       | ✅       | ✅       |
| `GET  /api/utils/postcodes` | ❌       | ✅       | ✅       |
| `GET  /api/utils/stats`     | ❌       | ✅       | ✅       |

---

## Feature Comparison

| Feature              | Option 1 | Option 2 | Option 3 |
|---------------------|----------|----------|----------|
| **Pagination**      | ❌       | ✅       | ✅       |
| **Sorting**         | ❌       | ✅       | ✅       |
| **Validation**      | ❌       | ❌       | ✅       |
| **Request Logging** | ❌       | ✅       | ✅       |
| **Statistics**      | ❌       | ✅       | ✅       |
| **Exact Match**     | ❌       | ❌       | ✅       |
| **Error Handling**  | Basic    | Good     | Excellent|

---

## Switching Between Options

### Switch to Option 1
```bash
# 1. Stop backend (Ctrl+C)
# 2. Switch branch
git checkout master
# 3. Start backend
node server.js
# 4. Update recipient-search-dialog.tsx
#    API_URL = "http://localhost:3000"
#    endpoint = /api/recommend
```

### Switch to Option 2
```bash
# 1. Stop backend (Ctrl+C)
# 2. Switch branch
git checkout option2
# 3. Start backend
node server.js
# 4. Update recipient-search-dialog.tsx
#    API_URL = "http://localhost:3003"
#    endpoint = /api/search/recommend
```

---

## Useful Test Commands

### Option 1 (port 3000)
```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/practitioners?limit=5
curl http://localhost:3000/api/specialities
curl -X POST http://localhost:3000/api/recommend \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Andrew"}'
```

### Option 2 (port 3003)
```bash
curl http://localhost:3003/api/health
curl http://localhost:3003/api/practitioners?limit=5
curl http://localhost:3003/api/utils/stats
curl http://localhost:3003/api/utils/specialities
curl -X POST http://localhost:3003/api/search/recommend \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Andrew"}'
```

---

## Notes

- Frontend always runs on port **3002**
- Always manually refresh browser after switching options (`F5`)
- Keep this file updated when Option 3 port is decided
- Backend must be running before testing search in frontend
