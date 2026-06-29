# Smart Competitor Analysis

A fullstack competitor-tracking app with AI-generated insights.

- **Frontend** (`webapp/`) — Vite + Hono, runs on `http://localhost:5173`
- **Backend** (`backend/`) — Node/Express + Mongoose, runs on `http://localhost:5000`
- **Database** — MongoDB (`smart-competitor-analysis`), seeded from `db-dump/`
- **AI insights** — OpenAI (optional; app runs without it)

> Company identities (name, website, industry, founding year, approximate headcount) are real.
> Soft metrics (web traffic, market share, customer satisfaction, social followers, growth rate)
> are **synthetic estimates** for demo purposes.

---

## Prerequisites (install once)

1. **Node.js ≥ 18** — https://nodejs.org (LTS)
2. **MongoDB Community Server** — `winget install MongoDB.Server`
   (runs as a Windows service on `localhost:27017`)
3. **MongoDB Database Tools** (for `mongorestore`) — `winget install MongoDB.DatabaseTools`

Verify:

```powershell
node --version
mongorestore --version
```

---

## 1. Restore the database

From the project root (the folder containing `db-dump/`):

```powershell
mongorestore --uri="mongodb://localhost:27017" --drop ".\db-dump"
```

This (re)creates the `smart-competitor-analysis` database: `competitors` (45),
`alerts` (90), `watchlists` (54), `users` (6). The `--drop` flag replaces any
existing collections with the dump's contents.

Optional check: open **MongoDB Compass** → connect to `mongodb://localhost:27017`
→ browse `smart-competitor-analysis`.

---

## 2. Configure the backend

The backend reads `backend/.env`. It already contains working dev defaults:

```
MONGO_URI=mongodb://localhost:27017/smart-competitor-analysis
JWT_SECRET=dev-secret-change-me-in-production
PORT=5000
```

To enable AI insights, add your OpenAI key (see [AI features](#ai-features-optional)):

```
OPENAI_API_KEY=sk-your-actual-key-here
```

> If `MONGO_URI` is omitted, the app still runs but falls back to the local JSON
> store (`backend/data/*.json`) and Mongo-only features (watchlists) are unavailable.
> Change `JWT_SECRET` before deploying to production.

---

## 3. Install dependencies & run

**Option A — one command (from project root):**

```powershell
.\run-dev.ps1
```

This opens two PowerShell windows running the backend and frontend dev servers.

**Option B — two terminals manually:**

Terminal 1 — backend:

```powershell
cd backend
npm install
npm run dev          # http://localhost:5000
```

Terminal 2 — frontend:

```powershell
cd webapp
npm install --legacy-peer-deps
npm run dev          # http://localhost:5173
```

Then open **http://localhost:5173**.

---

## First login

Seeded user accounts **can't log in** — they ship with placeholder password
hashes. Create a new account via the **Sign-up** page (it writes to MongoDB).

---

## AI features (optional)

AI insights ("Generate AI Insights" on the Dashboard) require an OpenAI API key.

1. Get a key at https://platform.openai.com/api-keys (starts with `sk-...`).
2. Add it to `backend/.env`: `OPENAI_API_KEY=sk-...`
3. Restart the backend.

The project uses `gpt-4o-mini` (each insight generation costs well under $0.01).
Without a key, the app works fully except AI-generated insights.

---

## API endpoints (demo)

- `GET  /api/dashboard/stats`
- `GET  /api/competitors`
- `GET  /api/alerts`
- `GET  /api/analytics/trends`
- `POST /api/auth/register` — body: `{ name, email, password }`
- `POST /api/auth/login` — body: `{ email, password }`

---

## Maintenance

- **Re-seed from source JSON** (instead of the dump):
  `cd backend && node scripts/import-dataschema.js`
  (idempotent upsert from `dataschema/*.json`; useful if you edit source data).
- **Re-create the dump** after changing data:
  `mongodump --uri="mongodb://localhost:27017/smart-competitor-analysis" --out ".\db-dump"`

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| "Failed to fetch competitors" | Make sure the backend is running on port 5000. Test: http://localhost:5000/api/competitors |
| No data showing | Check the backend terminal says `Connected to MongoDB`; confirm the MongoDB service is running |
| Can't log in | Use the Sign-up page — seeded users have placeholder password hashes |
| "OpenAI API not configured" | Add `OPENAI_API_KEY` to `backend/.env` and restart the backend |
| AI insights load forever | Verify the key in `.env`, check the browser console (F12), restart the backend |
