# CLAUDE.md
timestamp: Saturday, 18/4/2026

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ReferralWriter AI is a medical referral letter generator for dental/medical practitioners. It has a **Next.js frontend** and an **Express/Node backend** running as separate processes. The database is **PostgreSQL hosted on Railway**. Authentication is handled entirely via **Firebase Authentication** (the old session-based auth has been removed from the active branch).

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
ANTHROPIC_API_KEY=<your anthropic api key>
DEEPGRAM_API_KEY=<your deepgram api key>
FIREBASE_PROJECT_ID=dental-ref-writer
FIREBASE_CLIENT_EMAIL=<service account client_email from Firebase console>
FIREBASE_PRIVATE_KEY=<service account private_key from Firebase console>
```

> **Note**: `SESSION_SECRET` is no longer required — session-based auth has been removed in `v2-development`.

> **Firebase Admin credentials**: Download the service account JSON from Firebase Console → Project Settings → Service Accounts → Generate new private key. Copy `client_email` and `private_key` into `.env`.

### Frontend (`frontend/.env.local`)
```
WATCHPACK_POLLING=true
NEXT_PUBLIC_API_URL=http://localhost:3003
```
> **Important**: Use `localhost:3003` for local development, NOT the machine's network IP (e.g. `10.0.0.226:3003`).

> **Warning**: `.env` and `.env.local` are excluded from git. Recreate manually on new machines.

## Authentication (Firebase)

Authentication is now entirely handled by **Firebase Authentication** (project: `dental-ref-writer`). The old `express-session` / `connect-pg-simple` session system has been removed from `v2-development`.

### How it works
1. **Frontend** authenticates with Firebase using `signInWithEmailAndPassword` or `createUserWithEmailAndPassword`.
2. After sign-in, the frontend calls `POST /api/firebase-auth/sync-user` to create/verify a local `firebase_users` row.
3. All subsequent authenticated API calls include an `Authorization: Bearer <firebase-id-token>` header, set automatically by `fetchWithAuth()` in `frontend/lib/api.ts`.
4. The backend verifies the token using **Firebase Admin SDK** (`backend/lib/firebase-admin.js`) via the `requireFirebaseAuth` middleware.

### Auth flow
```
Login → Firebase Auth → sync-user → onboarding check → main app
                                  ↓ (first-time users)
                               /onboarding page → set clinic details → main app
```

### Frontend Firebase config (`frontend/lib/firebase.ts`)
Exports `firebaseAuth` (Firebase Auth instance) and `firebaseStorage` (Firebase Storage). Firebase config is hardcoded in this file (project: `dental-ref-writer`, bucket: `dental-ref-writer.firebasestorage.app`).

### `fetchWithAuth` utility (`frontend/lib/api.ts`)
Wraps `fetch` to automatically attach the Firebase ID token as a Bearer header. Use this for all authenticated API calls instead of plain `fetch`.

## Session & Cookie Configuration (Legacy — not used in v2-development)

> **This section applies only to the `master` / `postgres-migration` branches which still use session-based auth.**

The backend session cookie in `server.js` must be configured as follows for **local development**:
```js
cookie: {
  secure: false,        // Must be false for HTTP (local). Set true only for HTTPS (production).
  maxAge: 24 * 60 * 60 * 1000,
  sameSite: "lax"       // Use "none" only with secure:true in production
}
```

For **Railway production deployment**, detect environment:
```js
cookie: {
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 24 * 60 * 60 * 1000
}
```

## Architecture

### Backend (`/backend/`)
- **`server.js`**: Express app with all route modules. Uses **PostgreSQL** via `pg` pool (Railway hosted). No session middleware in `v2-development`.
- **`middleware/firebase-auth.js`**: `requireFirebaseAuth` middleware — verifies Firebase Bearer token and auto-creates `firebase_users` row if missing.
- **`lib/firebase-admin.js`**: Firebase Admin SDK initialisation and `verifyFirebaseToken()` helper. Reads `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` from env.
- **`lib/db.js`**: PostgreSQL pool (reads `DATABASE_PUBLIC_URL`).
- **`routes/screenshots.js`**: Watches screenshot folder using chokidar with `usePolling: true` (required on Linux).
- **`.env`**: Environment variables (not committed to git).

### API Routes (all at `localhost:3003`)
| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/api/health` | None | Health check |
| GET | `/api/practitioners[/:id]` | None | List/filter practitioners with pagination |
| GET | `/api/practices[/:id]` | None | List/filter practices with pagination |
| POST | `/api/search/recommend` | Optional | Relaxed scored search (used by frontend) |
| GET | `/api/search/quick` | None | Quick autocomplete search |
| GET | `/api/search/advanced` | None | Multi-field advanced search |
| GET | `/api/utils/specialities\|suburbs\|postcodes\|stats` | None | Lookup data |
| POST | `/api/email/send` | None | Send email via Gmail SMTP (Nodemailer) |
| POST | `/api/ai/polish` | None | Polish letter body text via Claude AI |
| GET | `/api/users` | None | List all users (legacy Admin panel) |
| **Firebase Auth routes** | | | |
| POST | `/api/firebase-auth/sync-user` | None | Create/verify `firebase_users` row after sign-up |
| POST | `/api/firebase-auth/login` | None | Fetch local profile after Firebase sign-in |
| GET | `/api/firebase-auth/me` | Firebase | Get own profile |
| GET | `/api/firebase-auth/profile/:firebase_uid` | Firebase | Get profile by UID |
| PUT | `/api/firebase-auth/update-profile` | Firebase | Update personal/professional details |
| POST | `/api/firebase-auth/signature` | Firebase | Save signature image URL |
| GET | `/api/firebase-auth/locations` | Firebase | List user's practice locations (presets) |
| POST | `/api/firebase-auth/locations` | Firebase | Add a practice location preset |
| PUT | `/api/firebase-auth/locations/:id` | Firebase | Edit a practice location preset |
| DELETE | `/api/firebase-auth/locations/:id` | Firebase | Delete a practice location preset |
| PUT | `/api/firebase-auth/locations/:id/set-default` | Firebase | Set default location |
| PUT | `/api/firebase-auth/locations/:id/toggle-searchable` | Firebase | Toggle recipient search visibility |
| DELETE | `/api/firebase-auth/delete-account` | Firebase | Delete account and all user data |
| POST | `/api/firebase-auth/sync-all-users` | Firebase | Admin: sync all users |

### Frontend (`/frontend/`)
- **Next.js 13** (App Router), **TypeScript**, **Tailwind CSS**, **shadcn/ui** components
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state including `colorScheme`.
- **`app/page.tsx`**: Main app. Checks Firebase auth state on load via `onAuthStateChanged`. Redirects to `/firebase-login` if unauthenticated, `/onboarding` if not yet onboarded.

### Frontend Pages and Routes
| Route | File | Purpose |
|-------|------|---------|
| `/` | `app/page.tsx` | Main letter composer (requires auth) |
| `/firebase-login` | `app/firebase-login/page.tsx` | Login and sign-up page |
| `/firebase-login/reset-password` | `app/firebase-login/reset-password/page.tsx` | Password reset via Firebase email |
| `/onboarding` | `app/onboarding/page.tsx` | First-time setup wizard (clinic details, first location) |
| `/settings` | `app/settings/page.tsx` | User settings — Profile, Account, Information Presets, Subscription tabs |
| `/speech-test` | `app/speech-test/page.tsx` | Development/testing page for speech recognition |

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Collapsible sections: User Info, Sender Practice Location, Date, Recipient Information, Patient Information, Body, Styles. Deepgram + WebKit speech dictation. AI Polish button. Signature displayed read-only (edit in Settings).
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas (A4: 595x842px). PDF export via `getPages()`. Header and footer colours driven by `data.colorScheme` from `lib/color-schemes.ts`.
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend`. Live search with debouncing.
- **`components/admin-panel.tsx`**: User management (Admin role only — legacy panel).
- **`components/preset-modal.tsx`**: Add/edit practice location presets.
- **`components/sender-search-dialog.tsx`**: Search practitioners to populate sender fields.
- **`components/sender-confirm-dialog.tsx`**: Confirms detected sender from dictation.
- **`components/global-dictation-popup.tsx`**: Full-letter dictation flow using Deepgram.
- **`components/signature-pad.tsx`**: Freehand canvas signature drawing component.
- **`components/email-letter-panel.tsx`**: Compose and send letter by email.
- **`components/thumbnails-panel.tsx`**: Page thumbnails for multi-page letters.
- **`components/screenshot-panel.tsx`**: Screenshot capture feature.

### Key Frontend Libraries
| File | Purpose |
|------|---------|
| `lib/firebase.ts` | Firebase app init — exports `firebaseAuth` and `firebaseStorage` |
| `lib/api.ts` | `fetchWithAuth()` — adds Firebase Bearer token to all API requests |
| `lib/letter-context.tsx` | `LetterData` context — holds all letter form state |
| `lib/color-schemes.ts` | 8 colour scheme definitions (background/text/accent) for letter header/footer |
| `lib/presets.ts` | `LocationPreset` type + helpers to fetch/format practice location presets |
| `lib/upload-signature.ts` | `uploadSignatureToStorage()` — uploads signature PNG to Firebase Storage |
| `lib/config.ts` | `API_URL` constant from `NEXT_PUBLIC_API_URL` |
| `lib/types.ts` | Shared TypeScript types (e.g. `User`) |

### Signature Feature
- **Control panel**: Read-only display of saved signature image. Edit/draw functionality moved to Settings.
- **Settings → Profile tab**: Full signature editor — "Use Saved" / "Draw" modes. `SignaturePad` canvas component. "Save Signature" uploads to Firebase Storage via `uploadSignatureToStorage()`, then saves the URL to the backend via `POST /api/firebase-auth/signature`.

### Colour Schemes (`lib/color-schemes.ts`)
Eight named schemes (green, blue, grey, pink, orange, cyan, magenta, purple) each with `background`, `text`, and `accent` hex values. Selected via the **Styles** collapsible in the control panel. Applied in `letter-draft-panel.tsx` to header/footer canvas drawing. Default: `"green"`.

### Render Loop Fix
> **IMPORTANT**: Previously had infinite re-render loop. Root cause was `poll: 1000` in `next.config.mjs` webpack config. Removed. Additional fixes: `useMemo` on context value, `sigImageSrcRef` guard, `isMounted` ref in thumbnails panel.

### Frontend to Backend Connection
The API URL is set via `NEXT_PUBLIC_API_URL` in `frontend/.env.local`. Always use `localhost:3003` locally.

The signature image URL is now stored per-user in `firebase_users.signature_image` and loaded from `GET /api/firebase-auth/me` on app load. It is no longer hardcoded.

## Database

- **PostgreSQL hosted on Railway** (not local SQLite anymore)
- Connection via `DATABASE_PUBLIC_URL` in `backend/.env`
- Sessions table (`session`) is no longer used in `v2-development`

### Tables
| Table | Description |
|-------|-------------|
| `users` | Legacy session-auth users (not used in v2-development) |
| `practitioner` | Imported practitioner directory |
| `practice` | Practice records (augmented with `fax`, `address_line1`, `address_line2`) |
| `contact_details` | Practitioner–practice associations + location presets (augmented with `preset_name`, `is_default`, `is_searchable`, `firebase_uid`) |
| `firebase_users` | App users authenticated via Firebase |
| `session` | Legacy express-session store (not used in v2-development) |

### `firebase_users` Table Schema
```sql
user_id         SERIAL PRIMARY KEY
firebase_uid    TEXT UNIQUE NOT NULL
account_no      TEXT UNIQUE NOT NULL          -- format: FBU001, FBU002, ...
username        TEXT UNIQUE NOT NULL
role            TEXT NOT NULL DEFAULT 'Doctor'
first_name      TEXT
last_name       TEXT
salutation      TEXT DEFAULT 'Dr'
post_nominals   TEXT
speciality      TEXT
clinic_name     TEXT
address_line1   TEXT
address_line2   TEXT
phone           TEXT
email           TEXT
provider_number TEXT
ahpra_number    TEXT
signature_image TEXT                          -- Firebase Storage URL
status          TEXT NOT NULL DEFAULT 'approved'
practitioner_id INTEGER (FK → practitioner.prac_id ON DELETE SET NULL)
onboarding_complete BOOLEAN NOT NULL DEFAULT false
created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
```

### Schema Migrations
`server.js` runs idempotent `ALTER TABLE … ADD COLUMN IF NOT EXISTS` migrations at startup via `runSchemaMigrations()`. These cover:
- `firebase_users`: `practitioner_id`, `onboarding_complete`
- `contact_details`: `preset_name`, `is_default`, `is_searchable`, `firebase_uid`
- `practice`: `fax`, `address_line1`, `address_line2`
- FK constraint fixes: `firebase_users.practitioner_id` → `ON DELETE SET NULL`, `contact_details.prac_id` → `ON DELETE CASCADE`

## Branch Structure

| Branch | Description |
|--------|-------------|
| `master` | Simple API, port 3001 |
| `option2` | Moderate API with pagination, routing, logging — port 3003 |
| `option3` | Advanced API, port 3005 |
| `option2-login` | Adds login, Deepgram, panel toggles, expanded search |
| `option2-deepgram` | Adds live search with debouncing, expanded search fields |
| `option2-dictation` | Adds global dictation popup |
| `postgres-migration` | Migrated from SQLite to PostgreSQL, session-based auth |
| `dev` | Previous development branch |
| `v2-development` | **Current** — Firebase auth, onboarding, presets, settings, colour schemes |
| `sqlite-backup` | SQLite database backup |
| `screenshot` | Screenshot capture feature branch |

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
- Firebase Admin SDK credentials (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) must be set in Railway backend environment
- `NODE_ENV=production` should be set on Railway; no longer affects cookie config (sessions removed) but may affect other behaviour
- Railway may pause free-tier projects when usage limits are exceeded — check billing dashboard

## Recent Changes (as of 18/4/2026)

- **Firebase Authentication**: Replaced session-based auth entirely. Users sign in via Firebase; all API calls use `Authorization: Bearer <token>`. `requireFirebaseAuth` middleware verifies tokens using Firebase Admin SDK.
- **`firebase_users` table**: New table stores per-user profile data (name, salutation, speciality, clinic, address, phone, AHPRA, provider number, signature URL, onboarding status).
- **Onboarding flow**: First-time users are redirected to `/onboarding` to set up their profile and first practice location before reaching the main app.
- **Settings page** (`/settings`): Four-tab settings page — Profile (personal + professional details + signature), Account (password/email change + danger zone), Information Presets (practice location management), Subscription.
- **Practice location presets**: Users can save multiple practice locations, set a default, and toggle visibility in recipient search. Managed via `/api/firebase-auth/locations` endpoints and the Settings → Information Presets tab.
- **Signature moved to Settings**: Signature draw/save UI moved from control panel to Settings → Profile tab. Control panel now shows signature read-only.
- **Colour schemes**: 8 named colour schemes for letter header/footer. Selected in control panel Styles section. Defined in `lib/color-schemes.ts`.
- **Styles collapsible**: New "Styles" section in control panel (after Body) with Header & Footer Colour selector.
- **Sender Practice Location**: Moved from inside User Info collapsible to its own top-level collapsible section.
- **`fetchWithAuth` utility**: Centralised helper that attaches Firebase Bearer token to all fetch calls.
- **Firebase Storage**: Signatures uploaded to Firebase Storage (`signatures/{uid}/signature.png`) and URL stored in `firebase_users.signature_image`.
- **`lib/upload-signature.ts`**: New helper for uploading signature data URLs to Firebase Storage.
- **`lib/presets.ts`**: New helper for fetching and formatting practice location presets.
- **`lib/color-schemes.ts`**: New file defining 8 colour schemes for letter styling.

---

## Previous Changes (as of 10/4/2026)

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
