# CLAUDE.md
timestamp: Friday, 10/4/2026

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ReferralWriter AI is a medical referral letter generator for dental/medical practitioners. It has a **Next.js frontend** and an **Express/Node backend** running as separate processes. The database is **PostgreSQL hosted on Railway**.

## Running the App

### Quick Start (recommended after reboot)
```bash
~/start-writer.sh
```
This script handles everything: kills stale ports, sets ulimit, and starts both servers.

### Manual Start
Both servers must run simultaneously in separate terminals:

```bash
# Backend (from /backend/)
cd backend && npm run dev         # port 3003, with nodemon auto-reload

# Frontend (from /frontend/)
cd frontend && npm run dev        # Next.js dev server, port 3002
```

### Important: npm install
Always use `--legacy-peer-deps` flag when installing frontend dependencies:
```bash
cd frontend && npm install --legacy-peer-deps
```
A `frontend/.npmrc` file is committed to git with `legacy-peer-deps=true` to automate this.

## Linux System Configuration (Critical)

### After every reboot, run this before starting servers:
```bash
ulimit -n 65536
```

### Make it permanent (run once):
```bash
echo "* soft nofile 65536" | sudo tee -a /etc/security/limits.conf
echo "* hard nofile 65536" | sudo tee -a /etc/security/limits.conf
echo "fs.inotify.max_user_watches=1048576" | sudo tee -a /etc/sysctl.conf
echo "fs.inotify.max_user_instances=512" | sudo tee -a /etc/sysctl.conf
sudo sysctl -p
```

### inotify / EMFILE errors
On Linux (Deepin 23, Zorin 17), you will get `EMFILE: too many open files` errors if:
- The system `ulimit -n` is at default (1024) — needs to be 65536
- Both backend and frontend are running simultaneously and exhausting inotify watchers

The backend uses **chokidar** in `routes/screenshots.js` to watch a screenshot folder. It must use polling mode to avoid inotify issues:
```js
const watcher = chokidar.watch(SCREENSHOT_FOLDER, {
  usePolling: true,
  interval: 1000,
  depth: 0,
  ...
})
```

The frontend uses **WATCHPACK_POLLING=true** in `.env.local` to avoid inotify issues in Next.js.

### nodemon polling mode
`backend/nodemon.json` is configured to use legacy polling:
```json
{
  "legacyWatch": true,
  "pollingInterval": 1000
}
```

### Port conflicts after reboot
If you get `EADDRINUSE` errors:
```bash
kill $(lsof -t -i:3003)   # kill backend
kill $(lsof -t -i:3002)   # kill frontend
```

### Startup script (`~/start-writer.sh`)
```bash
#!/bin/bash
ulimit -n 65536
kill $(lsof -t -i:3002) 2>/dev/null
kill $(lsof -t -i:3003) 2>/dev/null
sleep 1
cd /home/kwai/Desktop/Projects/clients/dental/writer-v1s/backend && npm run dev &
sleep 3
cd /home/kwai/Desktop/Projects/clients/dental/writer-v1s/frontend && npm run dev
```

## Environment Configuration

### Backend (`backend/.env`)
```
DATABASE_PUBLIC_URL=postgresql://postgres:<password>@junction.proxy.rlwy.net:50224/railway
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=referralwriter1@gmail.com
EMAIL_PASS=<gmail app password>
EMAIL_FROM=ReferralWriter <referralwriter1@gmail.com>
SESSION_SECRET=<random secret string>
ANTHROPIC_API_KEY=<your anthropic api key>
DEEPGRAM_API_KEY=<your deepgram api key>
```

### Frontend (`frontend/.env.local`)
```
WATCHPACK_POLLING=true
NEXT_PUBLIC_API_URL=http://localhost:3003
```
> **Important**: Use `localhost:3003` for local development, NOT the machine's network IP (e.g. `10.0.0.226:3003`). Using the network IP causes session cookies to fail (401 Unauthorized errors) because the cookie domain won't match.

> **Warning**: `.env` and `.env.local` are excluded from git. Recreate manually on new machines.

## Session & Cookie Configuration (Critical)

The backend session cookie in `server.js` must be configured as follows for **local development**:
```js
cookie: {
  secure: false,        // Must be false for HTTP (local). Set true only for HTTPS (production).
  maxAge: 24 * 60 * 60 * 1000,
  sameSite: "lax"       // Use "none" only with secure:true in production
}
```

> **Why this matters**: `secure: true` causes browsers to refuse sending cookies over HTTP, resulting in 401 Unauthorized on all authenticated API calls. This was the root cause of the user management panel not populating after a reboot.

For **Railway production deployment**, set via Railway environment variables:
```
SESSION_SECRET=<your secret>
NODE_ENV=production
```
And update cookie config to detect environment:
```js
cookie: {
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 24 * 60 * 60 * 1000
}
```

## Architecture

### Backend (`/backend/`)
- **`server.js`**: Express app with route modules. Uses **PostgreSQL** via `pg` pool (Railway hosted). Session-based auth with `express-session` + `connect-pg-simple` (sessions stored in Railway PostgreSQL `session` table).
- **`routes/screenshots.js`**: Watches screenshot folder using chokidar with `usePolling: true` (required on Linux).
- **`.env`**: Environment variables (not committed to git).

### API Routes (all at `localhost:3003`)
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | Health check |
| GET | `/api/practitioners[/:id]` | List/filter practitioners with pagination |
| GET | `/api/practices[/:id]` | List/filter practices with pagination |
| POST | `/api/search/recommend` | Relaxed scored search (used by frontend) |
| GET | `/api/search/quick` | Quick autocomplete search |
| GET | `/api/search/advanced` | Multi-field advanced search |
| GET | `/api/utils/specialities\|suburbs\|postcodes\|stats` | Lookup data |
| POST | `/api/email/send` | Send email via Gmail SMTP (Nodemailer) |
| POST | `/api/auth/login` | Login with username/password |
| POST | `/api/auth/logout` | Logout and destroy session |
| GET | `/api/auth/me` | Get current logged-in user |
| GET | `/api/users` | List all users (Admin only) |
| POST | `/api/users` | Create user (Admin only) |
| PUT | `/api/users/:id` | Update user (Admin only) |
| DELETE | `/api/users/:id` | Delete user (Admin only) |
| POST | `/api/ai/polish` | Polish letter body text via Claude AI |

### Frontend (`/frontend/`)
- **Next.js 13** (App Router), **TypeScript**, **Tailwind CSS**, **shadcn/ui** components
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state.
- **`app/page.tsx`**: Checks session on load via `/api/auth/me`. Shows `LoginPage` if not authenticated.

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Deepgram + WebKit speech dictation. AI Polish button.
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas (A4: 595x842px). PDF export via `getPages()`.
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend`. Live search with debouncing.
- **`components/admin-panel.tsx`**: User management (Admin role only).
- **`components/login-page.tsx`**: Login form calling `POST /api/auth/login`.

### Signature Feature
Two modes in `control-panel.tsx`:
- **Use Saved**: Displays `signature.jpg` from backend static files.
- **Draw**: Freehand `SignaturePad` canvas component.

### Render Loop Fix
> **IMPORTANT**: Previously had infinite re-render loop. Root cause was `poll: 1000` in `next.config.mjs` webpack config. Removed. Additional fixes: `useMemo` on context value, `sigImageSrcRef` guard, `isMounted` ref in thumbnails panel.

### Frontend to Backend Connection
The API URL is set via `NEXT_PUBLIC_API_URL` in `frontend/.env.local`. Always use `localhost:3003` locally.

The signature image URL is hardcoded in `lib/letter-context.tsx`:
```ts
signatureImage: "http://localhost:3003/public/images/signature.jpg"
```
> Note: The `http://` prefix is required.

## Database

- **PostgreSQL hosted on Railway** (not local SQLite anymore)
- Connection via `DATABASE_PUBLIC_URL` in `backend/.env`
- Sessions stored in `session` table in Railway PostgreSQL (via `connect-pg-simple`)
- Tables: `users`, `practitioners`, `practices`, `contact_details`, `session`

## Branch Structure

| Branch | Description |
|--------|-------------|
| `master` | Simple API, port 3001 |
| `option2` | Moderate API with pagination, routing, logging — port 3003 |
| `option3` | Advanced API, port 3005 |
| `option2-login` | Adds login, Deepgram, panel toggles, expanded search |
| `option2-deepgram` | Adds live search with debouncing, expanded search fields |
| `postgres-migration` | **Current** — migrated from SQLite to PostgreSQL |
| `dev` | Active development branch |

## Git and Deployment

- Repository: `https://github.com/kfchan2873/referralwriter-api`
- `.gitignore` excludes: `node_modules/`, `.next/`, `.env*.local`, `*.db`, `*.sqlite`, `.env`
- `backend/.env` is excluded from git — recreate manually on new machines
- `frontend/.env.local` is excluded from git — recreate manually

## Railway Deployment

- Backend deployed as `referralwriter-api` service on Railway
- Frontend deployed as `pleasant-truth` service on Railway
- PostgreSQL database hosted on Railway
- Set all environment variables in Railway dashboard (not via .env files)
- For production, ensure `NODE_ENV=production` is set so cookie `secure: true` activates
- Railway may pause free-tier projects when usage limits are exceeded — check billing dashboard

## Recent Changes (as of 10/4/2026)

- **Migrated from SQLite to PostgreSQL**: Database now hosted on Railway. Sessions also stored in PostgreSQL via `connect-pg-simple`.
- **Fixed EMFILE errors on Linux**: Added `usePolling: true` to chokidar in `routes/screenshots.js`. Added `nodemon.json` with `legacyWatch: true`. Added `WATCHPACK_POLLING=true` to frontend `.env.local`. Increased system `ulimit` and inotify limits.
- **Fixed 401 session cookie errors**: Changed `secure: true` → `secure: false` and `sameSite: "none"` → `sameSite: "lax"` for local HTTP development.
- **Fixed API URL mismatch**: Frontend `.env.local` must use `localhost:3003` not the machine's network IP.
- **Created startup script**: `~/start-writer.sh` handles port cleanup, ulimit, and server startup in one command.
- **Claude Code installed**: VS Code extension and terminal CLI installed on Deepin 23 and Zorin 17.

---

## Previous Changes (as of 1/3/2026)

- **Infinite render loop fixed**: Root cause was `poll: 1000` webpack config in `next.config.mjs`.
- **Signature UI redesigned**: Buttons reorganised — Use Saved | Draw above field, Clear Signature below.
- **Auth routes added**: Full session-based login/logout/me endpoints in backend.
- **AI Polish feature**: Button in control panel to polish letter body text via Claude API.
- **Live search with debouncing**: Recipient search fires automatically as user types.
- **Expanded search fields**: Practice address, AHPRA number, email added to recipient search dialog.
