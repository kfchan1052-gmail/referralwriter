# CLAUDE.md
timestamp: Wednesday, 30/4/2026 (updated)

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ReferralWriter AI is a medical referral letter generator for dental/medical practitioners. It has a **Next.js frontend** and an **Express/Node backend** running as separate processes. The database is **PostgreSQL hosted on Railway**. Authentication is handled entirely via **Firebase Authentication** — session-based auth has been completely removed from `v2-development`. Active development is on the `v3-development` branch.

## Railway Deployment Configuration

Railway hosts two separate services — backend and frontend. Each has its own `railway.json`:

- **Backend**: uses root `/railway.json` — start command: `node server.js`
- **Frontend**: uses `/frontend/railway.json` — start command: `npm start`, build command: `npm install && npm run build`

Never delete or modify these files without updating both Railway services accordingly.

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

> **Note**: `SESSION_SECRET` is no longer required — session-based auth has been completely removed in `v2-development`. `express-session` and `connect-pg-simple` packages are also removed.

> **Firebase Admin credentials**: Download the service account JSON from Firebase Console → Project Settings → Service Accounts → Generate new private key. Copy `client_email` and `private_key` into `.env`.

### Frontend (`frontend/.env.local`)
```
WATCHPACK_POLLING=true
NEXT_PUBLIC_API_URL=http://localhost:3003
```
> **Important**: Use `localhost:3003` for local development, NOT the machine's network IP (e.g. `10.0.0.226:3003`).

> **Warning**: `.env` and `.env.local` are excluded from git. Recreate manually on new machines.

## Authentication (Firebase)

Authentication is now entirely handled by **Firebase Authentication** (project: `dental-ref-writer`). The old `express-session` / `connect-pg-simple` session system has been completely removed from `v2-development`, including:
- `express-session` and `connect-pg-simple` packages
- `/api/auth/*` routes (login, logout, me, signup-request, update-profile)
- `requireAuth` and `requireAdmin` session middleware
- `frontend/components/login-page.tsx` (deleted)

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
| POST | `/api/firebase-auth/signature` | Firebase | Save signature image URL (Firebase Storage URL, not base64) |
| GET | `/api/firebase-auth/signature-proxy` | Firebase | Proxy-fetch signature image from Firebase Storage (avoids CORS/mixed-content issues) |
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
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state including `colorScheme`, `senderWebsite`, and cc1–cc4 recipient fields.
- **`app/page.tsx`**: Main app. Checks Firebase auth state on load via `onAuthStateChanged`. Redirects to `/firebase-login` if unauthenticated, `/onboarding` if not yet onboarded.

### Frontend Pages and Routes
| Route | File | Purpose |
|-------|------|---------|
| `/` | `app/page.tsx` | Main letter composer (requires auth) |
| `/firebase-login` | `app/firebase-login/page.tsx` | Login and sign-up page (Firebase Auth) |
| `/firebase-login/reset-password` | `app/firebase-login/reset-password/page.tsx` | Password reset via Firebase email |
| `/onboarding` | `app/onboarding/page.tsx` | First-time setup wizard (clinic details, first location) |
| `/settings` | `app/settings/page.tsx` | User settings — Profile, Account, Information Presets, Subscription tabs |
| `/speech-test` | `app/speech-test/page.tsx` | Development/testing page for speech recognition |

### Settings Page Tab Structure (`/settings`)
| Tab | Content |
|-----|---------|
| **Profile** | Personal Details (name, salutation, phone), Professional Details (speciality, AHPRA, provider number, post-nominals), Signature editor (Use Saved / Draw modes, saves to Firebase Storage) |
| **Account** | Change Password, Change Email, Danger Zone (delete account) |
| **Information Presets** | Practice location preset management (add, edit, delete, set default, toggle searchable) |
| **Subscription** | Subscription info (placeholder) |

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. See **Control Panel Sections** below for current section order and behaviour. Deepgram + WebKit speech dictation. AI Polish button.
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas (A4: 595x842px). PDF export via `getPages()`. Header and footer colours driven by `data.colorScheme` from `lib/color-schemes.ts`. Renders CC recipients cc1–cc4 dynamically (any slot with a name).
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend`. Live search with debouncing. Used by both the main RECIPIENT section and each extra CC recipient subsection.
- **`components/admin-panel.tsx`**: User management (Admin role only — legacy panel).
- **`components/preset-modal.tsx`**: Add/edit practice location presets.
- **`components/sender-search-dialog.tsx`**: Search practitioners to populate sender fields.
- **`components/sender-confirm-dialog.tsx`**: Confirms detected sender from dictation.
- **`components/global-dictation-popup.tsx`**: Full-letter dictation flow using Deepgram.
- **`components/signature-pad.tsx`**: Freehand canvas signature drawing component (used in Settings → Profile).
- **`components/email-letter-panel.tsx`**: Compose and send letter by email. Auto-generates subject line from recipient, CC, and patient fields.
- **`components/thumbnails-panel.tsx`**: Page thumbnails for multi-page letters.
- **`components/screenshot-panel.tsx`**: Screenshot capture feature.

### Control Panel Sections (current order)

| Section | Collapsible | Notes |
|---------|-------------|-------|
| **USER INFO** | Yes | Summary line (name + speciality). Edit Info button links to `/settings?tab=profile`. Signature shown read-only. |
| **SENDER PRACTICE LOCATION** | Yes | Standalone section below USER INFO. Preset selector at top loads saved locations. Fields: Practice Location (renamed from Clinic Name), Practice Website, Address Line 1 & 2, Phone, Email, Fax. Read-only Header/Footer Colour Scheme display (reflects selected preset's `colour_scheme`; edit via Settings → Information Presets). |
| **DATE** | Yes | Letter date field. |
| **RECIPIENT** | Header always visible | Summary line (name + speciality + clinic) shown when collapsed. Search button opens `RecipientSearchDialog`. Dynamic "+ Add Recipient" button adds up to 4 extra CC recipient subsections (cc1–cc4). Each subsection has a coloured header, its own search, and a trash bin remove button. |
| **PATIENT** | Yes | Patient name, DOB, address, phone. |
| **BODY** | **Never collapsible** | Always visible. Dictate, Polish (AI), and Clear buttons. |
| **STYLES** | Yes | Header & Footer Colour dropdown — 8 colour schemes from `lib/color-schemes.ts`. |

### Extra CC Recipients (cc1–cc4)
- Added dynamically when the user clicks "+ Add Recipient" (max 4 total).
- Each slot (cc1, cc2, cc3, cc4) has fixed field names in `LetterData`: `cc{n}Salutation`, `cc{n}FirstName`, `cc{n}LastName`, `cc{n}Speciality`, `cc{n}ClinicName`, `cc{n}ClinicAddressLine1`, `cc{n}ClinicAddressLine2`, `cc{n}Email`.
- Each subsection header has a distinct pastel colour: cc1=blue, cc2=green, cc3=yellow, cc4=pink.
- Each subsection has its own Search button (shared `RecipientSearchDialog` instance, keyed by `ccSearchSlot` state).
- Removing a slot clears its fields and removes it from `extraRecipients` array; remaining slots do not renumber.
- Rendered in `letter-draft-panel.tsx` for any slot where `cc{n}FirstName` or `cc{n}LastName` is non-empty.

### Email Subject Auto-Generation (`email-letter-panel.tsx`)
Subject is auto-populated in this format:
```
ATTN: {recipientSalutation} {recipientFirstName} {recipientLastName}[, CC: {cc1Name}[, {cc2Name}...]] - RE: {patientName} DOB {patientDOB} (Correspondence dated: {date})
```
- CC section is omitted entirely if no cc1–cc4 slots have a name filled.
- `DOB {patientDOB}` is omitted if `patientDOB` is empty.
- `(Correspondence dated: {date})` is omitted if `date` is empty.
- `RE: ...` part is omitted entirely if `patientName` is empty.
- User can manually override the subject; it re-syncs when any source field changes.

### Key Frontend Libraries
| File | Purpose |
|------|---------|
| `lib/firebase.ts` | Firebase app init — exports `firebaseAuth` and `firebaseStorage` |
| `lib/api.ts` | `fetchWithAuth()` — adds Firebase Bearer token to all API requests |
| `lib/letter-context.tsx` | `LetterData` context — holds all letter form state (sender, recipient, cc1–cc4, patient, body, styles) |
| `lib/color-schemes.ts` | 8 colour scheme definitions (background/text/accent) for letter header/footer |
| `lib/presets.ts` | `LocationPreset` type + helpers to fetch/format practice location presets. Includes `website` and `colour_scheme` fields. |
| `lib/upload-signature.ts` | `uploadSignatureToStorage()` — uploads signature data URL to Firebase Storage, returns download URL |
| `lib/config.ts` | `API_URL` constant from `NEXT_PUBLIC_API_URL` |
| `lib/types.ts` | Shared TypeScript types — `User` interface |

### Signature Feature
- **Control panel**: Read-only display of saved signature image. No draw/save UI in control panel.
- **Settings → Profile tab**: Full signature editor — "Use Saved" / "Draw" modes. `SignaturePad` canvas component. "Save Signature" uploads to Firebase Storage via `uploadSignatureToStorage()` (`signatures/{uid}/signature.png`), then saves the URL to the backend via `POST /api/firebase-auth/signature`. Only the Firebase Storage URL is stored in `firebase_users.signature_image` — not base64 data.

### Colour Schemes (`lib/color-schemes.ts`)
Eight named schemes (green, blue, grey, pink, orange, cyan, magenta, purple) each with `background`, `text`, and `accent` hex values. Selected via the **Styles** collapsible in the control panel. Applied in `letter-draft-panel.tsx` to header/footer canvas drawing. Default: `"green"`.

### Render Loop Fix
> **IMPORTANT**: Previously had infinite re-render loop. Root cause was `poll: 1000` in `next.config.mjs` webpack config. Removed. Additional fixes: `useMemo` on context value, `sigImageSrcRef` guard, `isMounted` ref in thumbnails panel.

### Frontend to Backend Connection
The API URL is set via `NEXT_PUBLIC_API_URL` in `frontend/.env.local`. Always use `localhost:3003` locally.

The signature image URL is stored per-user in `firebase_users.signature_image` and loaded from `GET /api/firebase-auth/me` on app load.

## Database

- **PostgreSQL hosted on Railway** (not local SQLite anymore)
- Connection via `DATABASE_PUBLIC_URL` in `backend/.env`
- Sessions table (`session`) is no longer used in `v2-development`

### Tables
| Table | Description |
|-------|-------------|
| `users` | Legacy session-auth users (not used in v2-development) |
| `practitioner` | Imported practitioner directory |
| `practice` | Practice records (augmented with `fax`, `address_line1`, `address_line2`, `website`) |
| `contact_details` | Practitioner–practice associations + location presets (augmented with `preset_name`, `is_default`, `is_searchable`, `firebase_uid`, `website`, `colour_scheme`) |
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
signature_image TEXT                          -- Firebase Storage URL (not base64)
status          TEXT NOT NULL DEFAULT 'approved'
practitioner_id INTEGER (FK → practitioner.prac_id ON DELETE SET NULL)
onboarding_complete BOOLEAN NOT NULL DEFAULT false
created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
```

### Schema Migrations
`server.js` runs idempotent `ALTER TABLE … ADD COLUMN IF NOT EXISTS` migrations at startup via `runSchemaMigrations()`. These cover:
- `firebase_users`: `practitioner_id`, `onboarding_complete`
- `contact_details`: `preset_name`, `is_default`, `is_searchable`, `firebase_uid`, `website`, `colour_scheme` (default `'green'`)
- `practice`: `fax`, `address_line1`, `address_line2`, `website`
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
| `v2-development` | Firebase auth, onboarding, presets, settings, colour schemes, multi-recipient CC |
| `v3-development` | **Current** — UI/UX polish: Gmail-style email panel, HiDPI canvas, reduced spacing, Global Dictate removed, colour scheme per preset, preset modal redesign |
| `sqlite-backup` | SQLite database backup |
| `screenshot` | Screenshot capture feature branch |

## Git and Deployment

- Repository: `https://github.com/kfchan2873/referralwriter-api`
- `.gitignore` excludes: `node_modules/`, `.next/`, `.env*.local`, `*.db`, `*.sqlite`, `.env`
- `backend/.env` is excluded from git — recreate manually on new machines
- `frontend/.env.local` is excluded from git — recreate manually
- `frontend/tsconfig.tsbuildinfo` must never be committed to git. It is in `frontend/.gitignore`. If Railway builds fail with a "mount conflict" error on `tsconfig.tsbuildinfo`, run: `git rm --cached frontend/tsconfig.tsbuildinfo` then recommit.

## Railway Deployment

- Backend deployed as `referralwriter-api` service on Railway
- Frontend deployed as `pleasant-truth` service on Railway
- PostgreSQL database hosted on Railway
- Set all environment variables in Railway dashboard (not via .env files)
- Firebase Admin SDK credentials (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) must be set in Railway backend environment
- `NODE_ENV=production` should be set on Railway; no longer affects cookie config (sessions removed) but may affect other behaviour
- Railway may pause free-tier projects when usage limits are exceeded — check billing dashboard

## Recent Changes (as of 18/5/2026)

- **Multi-step signup flow** — new pages under `frontend/app/signup/`:
  - `page.tsx` — Step 1: "Tell us about yourself" (salutation, first/last name, post nominals, speciality, AHPRA). Form validation, sessionStorage persistence, speciality alias map, calls `POST /api/search/recommend` on Continue.
  - `step2/page.tsx` — Step 2: "Are you any of these healthcare professionals?" Displays up to 4 matched practitioner cards from DB. Card selection activates "Yes, this is me — Claim this profile" button → navigates to Step 3.
  - `step3/page.tsx` — Step 3: "Create your account" (email, password, confirm password). Static UI only — logic TBD.
  - `dispute/page.tsx` — Dispute Health Profile Ownership form. Static UI only — logic TBD.
- **Sign Up button** added to landing page navbar — links to `/signup`
- **Speciality alias map** (`SPECIALITY_ALIASES`) — translates dropdown values (e.g. "Cardiology") to DB-stored practitioner terms (e.g. "Cardiologist") before search. 21 specialties covered.
- **PDF attachment in email** — `generatePdfBase64()` added to `LetterDraftPanelRef`; email send now attaches the letter as a PDF. Express body size limit increased to 25mb in `server.js`.
- **PDF/email filename** now includes patient name + letter date: `PatientName_referral_letter_DD-MM-YYYY.pdf`
- **Signature race condition fixed** — removed `if (!cancelled)` guard from `updateField("signatureImage")` in `control-panel.tsx`; removed raw Firebase Storage URL initialization from `LetterProvider` to prevent CORS failures.
- **"Edit Info" button** in control panel now navigates to `/settings?tab=profile&edit=true` — Profile tab opens directly in edit mode.
- **Google Places autocomplete** on Address Line 1 in preset modal now also auto-fills Suburb, State, and Postcode fields.
- **`POST /api/search/recommend`** — SELECT query expanded to return full practitioner and practice details (salutation, post_nominals, ahpra_no, street_no, street_name, street_type, suburb, state, post_code, phone_no, practitioner_email, practice_name).

---

## Recent Changes (as of 30/4/2026)

- **Thumbnails panel width reduced**: Right-side thumbnails panel reduced from `w-[180px]` to `w-[135px]` (75% of original) in `app/page.tsx`.
- **Email panel flush against control panel**: Layout restructured in `app/page.tsx` so the email panel spans the full right-side width (toggle + letter draft + thumbnails), starting flush against the control panel edge. Previously it was nested inside the middle flex column, causing a 24px offset equal to the toggle button width.
- **Colour schemes replaced**: `lib/color-schemes.ts` now has 6 schemes replacing the original 8. New keys: `pink` (Pink & White, `#FF1A8C`), `navy` (Navy Blue & Soft White), `charcoal` (Charcoal & Mint), `teal` (Teal & White), `green` (Forest Green & Warm White), `purple` (Midnight Purple & Blush). Removed: `blue`, `grey`, `orange`, `cyan`, `magenta`. Default scheme changed from `"green"` to `"pink"` across `letter-context.tsx`, `preset-modal.tsx`, and `control-panel.tsx`. `SCHEME_LABELS` updated in `preset-modal.tsx` and `control-panel.tsx`.
- **Public Page tab expanded**: `PublicPageTab` in `app/settings/page.tsx` now fetches the logged-in user's `first_name`, `last_name`, and `account_no`. When "Enable Public Page" toggle is ON, three additional cards appear: (1) read-only public URL (`www.referralwriterai.com.au/dr{firstname}{lastname}{accountno}`) with an external link button, (2) circular avatar showing user initials with a camera icon overlay for future photo upload, (3) "About You" textarea for a short bio. All sections hidden when toggle is OFF.
- **Practice Locations tab redesigned**: Location cards updated to new style — bold practice name, teal "Default" pill, address lines split per row, phone | email on one line, website line, "Receive referrals at this location" toggle with Info icon. Button renamed "+ Add Location". Card gap reduced to `gap-1.5`.
- **v3-development is current active branch**: All active development continues on `v3-development`. `v2-development` is the previous stable branch.
- **Settings Profile tab redesigned**: Profile tab now has two modes — read mode (clean display of user data as plain text in the same grid layout, no input borders) and edit mode (triggered by teal Edit button with pencil icon, shows editable fields). Clicking the teal "Done ✓" button saves to backend and returns to read mode, with success/error feedback via Sonner toast notifications. Professional Details card removed entirely.
- **Public Page tab expanded (profile info + locations)**: When "Enable Public Page" toggle is ON, three sections appear: (1) Public Page URL (read-only with external link button), (2) Profile Picture avatar with camera overlay, (3) About You textarea. Below that: Profile Information card (always-visible salutation/name rows, toggleable rows for post-nominals, speciality, AHPRA). Practice Locations card with per-location master toggle and per-field sub-toggles (clinic name, address, suburb/state, phone, email, website, provider number). Provider number sourced from user profile. All toggles local state only.
- **Poppins font applied to letter preview canvas**: Canvas rendering in `letter-draft-panel.tsx` updated to use Poppins 500 (regular body) and Poppins 700 (bold headings/labels) throughout. Google Fonts link added to `app/layout.tsx`. Both weights (plus italic variants) preloaded via `document.fonts.load()` in a dedicated `useEffect` before the first canvas draw (`fontsReady` gate added to render effect dependency array).
- **Email panel constrained to letter preview column**: Email panel no longer stretches across the pages/thumbnails panel. Layout restructured in `app/page.tsx` so the letter draft and email panel share a `flex-1 flex-col` wrapper, with the thumbnails panel as a sibling outside it.
- **Export PDF / Send Email button font size reduced**: Both buttons in the pages/thumbnails panel bottom area changed to `size="sm"` with explicit `text-xs`, icons reduced to `h-3 w-3`, container padding reduced to `p-2`. "Export as PDF" label shortened to "Export PDF".
- **Control panel collapse feature removed**: Control panel is now always visible and fixed at `w-[510px]`. Toggle button, `controlPanelOpen` state, animated width wrapper, and `ChevronLeft`/`ChevronRight` imports all removed from `app/page.tsx`.
- **Header subtitle changed from role to speciality**: Top-right user header in `app/page.tsx` now shows `account_no · speciality` (using `filter(Boolean).join(" · ")`) instead of `account_no · role`. Speciality omitted if empty.
- **Railway frontend crash fixed**: Frontend service was crashing with `Cannot find module '/app/server.js'` because it was using the root `railway.json` (meant for backend). Fixed by adding `frontend/railway.json` with correct Next.js start command (`npm start`) and build command (`npm install && npm run build`).

---

## Recent Changes (as of 29/4/2026)

- **Styles section removed from control panel**: The "Styles" collapsible section (Header & Footer Colour dropdown) has been removed from the bottom of the control panel. Colour scheme is now set exclusively via the preset (applied automatically when a location preset is selected).
- **Settings header repositioned**: The Back arrow and R logo in the Settings page header are now wrapped in a `max-w-2xl mx-auto` container, aligning them with the left edge of the centred content area instead of the page edge.
- **Settings tab labels corrected**: "Account git status" cleaned up to "Account"; "Information Presets" renamed to "Practice Locations".
- **Practice Locations tab redesigned**: New card style with section heading "Your Practice Locations" and subtitle. Each card shows: bold practice name, teal "Default" pill badge, address lines split across rows (line1 / line2 / suburb-state-postcode), phone | email on one line, website on its own line. Toggle relabelled "Receive referrals at this location" with an Info icon. Edit/delete are icon-only buttons; "Set Default" is a text button shown only on non-default cards. Default card has a teal-tinted background. Button renamed to "+ Add Location".
- **Location card spacing reduced**: Gap between location cards in Practice Locations tab reduced from `gap-3` to `gap-1.5`.
- **Public Page tab added to Settings**: New "Public Page" tab added between Practice Locations and Subscription tabs. Contains "Public Profile Page" heading, subtitle, and a single "Enable Public Page" toggle card (local state only, no backend yet).
- **Tabs stretched to full width**: Settings `TabsList` given `w-full` and each `TabsTrigger` given `flex-1` so all five tabs divide the container equally.
- **Subscription tab redesigned**: New layout with "Subscription & Payments" heading. Two side-by-side plan cards — Free ($0/month, disabled "Current Plan" button) and Premium Unlimited ($29/month, teal border, "Recommended" badge, teal "Upgrade to Premium" button). Billing History section below with placeholder text.
- **Settings R logo and header text made clickable**: The R logo and "ReferralWriter AI / Settings" text group in the Settings header now navigate to `"/"` on click, with `hover:opacity-75` transition. Previously only the Back arrow navigated home.
- **Cog icon navigates directly to /settings**: Clicking the cog (Settings) icon in the main app header now navigates directly to `/settings` without an intermediate dropdown menu. `DropdownMenu` and related imports removed from `app/page.tsx`.
- **Account tab card spacing reduced**: Gap between cards in the Account tab reduced from `gap-4` to `gap-2`.
- **Email Reply-To fixed**: `/api/email/send` backend route now accepts a `reply_to` field and sets it as the `Reply-To` header in nodemailer. Frontend passes the doctor's formatted name + email as `reply_to`. Emails still send from `referralwriter1@gmail.com` (required by Gmail SMTP) but recipients' Reply clicks go to the doctor's address.

---

## Recent Changes (as of 28/4/2026)

- **Email panel redesigned**: `email-letter-panel.tsx` redesigned to Gmail-compose style — vertical row layout (From / To / Cc / Subject / Attachments), bare `<input>` elements with `divide-y` borders, read-only From field showing `senderName <email>`. Removed duplicate "Email Letter" heading. Toggle button in `app/page.tsx` renamed to "✉ Email Panel".
- **Canvas resolution improved**: `letter-draft-panel.tsx` now uses `devicePixelRatio` scaling for sharp HiDPI/Retina rendering. Canvas pixel buffer is scaled by `Math.max(window.devicePixelRatio, 2)` with `ctx.scale(dpr, dpr)` so all drawing uses logical pixels. PDF export is unaffected (jsPDF uses fixed A4 mm dimensions).
- **Global Dictate button removed**: Disabled "Global Dictate" button removed from control panel header entirely. All related imports (`GlobalDictationPopup`, `SenderSearchDialog`, `Tooltip*`, `Info`) and state variables removed. In-section dictation buttons (Patient, Body) are unchanged.
- **Practice Details section removed from Settings**: The "Practice Details" collapsible (clinic name, address fields) removed from Settings → Profile tab. Those fields (`clinic_name`, `address_line1`, `address_line2`) are no longer saved from the profile form.
- **Colour scheme added to location presets**: `colour_scheme` column added to `contact_details` table (default `'green'`). Preset modal (`preset-modal.tsx`) now includes a Header/Footer Colour Scheme dropdown with colour swatches. Control panel Sender Practice Location section shows a read-only colour scheme display that reflects the selected preset; applies to letter via `applyPreset()`. Stored per-user per-location (not globally per practice).
- **Control panel padding reduced**: Vertical spacing reduced to approximately half original values — main container `gap-6 p-4` → `gap-3 p-3`, section header padding `py-1` → `py-0.5`, expanded content `gap-2 mt-2` → `gap-1.5 mt-1`.
- **Preset Name field removed**: `preset_name` field removed from Add/Edit Location modal. Practice name alone identifies the preset.
- **Website and Colour Scheme fields added to preset modal**: `preset-modal.tsx` now includes Website input and Header/Footer Colour Scheme select (8 colour options with swatches).
- **"Clinic Name" renamed to "Practice Location"**: The standalone Clinic Name input in the Sender Practice Location section of the control panel renamed to "Practice Location". Collapsed preview shows this value as the first line.
- **"Practice Location" label removed above preset selector**: The standalone label that previously sat above the preset dropdown was removed. The dropdown is now unlabelled (self-evident from context).
- **Polish function bug fixed**: AI Polish button in the Body section now works correctly.
- **Signature proxy endpoint added**: `GET /api/firebase-auth/signature-proxy` added to backend — proxies the Firebase Storage signature image to avoid CORS/mixed-content issues when rendering the signature on the letter canvas.

---

## Recent Changes (as of 24/4/2026)

- **Global dictation parsing fixed**: `global-dictation-popup.tsx` and the `/api/ai/parse-dictation` route in `backend/server.js` updated so the AI correctly splits dictated speech into three separate outputs: (1) clinical body text → letter body field only, (2) patient name/DOB/phone → patient fields, (3) recipient name/speciality/suburb → pre-fills recipient search. Previously the entire dictated text was going verbatim into the letter body.
- **Patient Information collapsed preview**: Control panel now shows a one-line preview of patient details when the Patient Information section is collapsed — matching the existing behaviour of the User Info section. Preview only displays when all three fields (patient name, DOB, phone) are populated. Implemented in `frontend/components/control-panel.tsx`.
- **Rich text body editor**: Letter body field upgraded to support rich text editing.
- **CC preview**: CC recipient sections now show a collapsed preview line when the CC subsection is collapsed.
- **Signature proxy**: Signature image loading updated (proxy fix).
- **Preset preview relocation**: Practice location preset preview UI element moved to a new position in the control panel layout.
- **Salutation defaults**: Default salutation values applied consistently across sender, recipient, and CC fields.
- **Committed and deployed**: All above changes committed to `v2-development` branch with message `"feat: rich text body editor, CC preview, patient preview, signature proxy, polish fix, preset preview relocation, salutation defaults"` and pushed to GitHub/Railway.

---

## Recent Changes (as of 18/4/2026)

- **Firebase Authentication**: Replaced session-based auth entirely. Removed `express-session`, `connect-pg-simple`, `/api/auth/*` routes, `requireAuth`/`requireAdmin` middleware, and `login-page.tsx`. Users sign in via Firebase; all API calls use `Authorization: Bearer <token>`. `requireFirebaseAuth` middleware verifies tokens using Firebase Admin SDK.
- **`firebase_users` table**: New table stores per-user profile data (name, salutation, speciality, clinic, address, phone, AHPRA, provider number, signature URL, onboarding status).
- **Onboarding flow**: First-time users redirected to `/onboarding` to set up profile and first practice location.
- **Settings page** (`/settings`): Four-tab page — Profile (personal + professional + signature editor), Account (password/email change + danger zone), Information Presets (location management), Subscription.
- **Signature moved to Settings**: Draw/save UI in Settings → Profile tab. Control panel shows signature read-only. Signature stored as Firebase Storage URL in `firebase_users.signature_image`.
- **Practice location presets**: Multiple locations per user, set default, toggle visibility in recipient search. Managed via `/api/firebase-auth/locations` endpoints and Settings → Information Presets tab. Presets include `website` field.
- **Practice Website field**: Added `website` column to `practice` and `contact_details` tables. Shown in Sender Practice Location section of control panel.
- **Colour schemes**: 8 named colour schemes for letter header/footer. Selected in STYLES section of control panel. Defined in `lib/color-schemes.ts`.
- **BODY section always visible**: BODY section in control panel is never collapsible — content always shown. Header is a plain non-clickable div.
- **Multi-recipient CC system**: Replaced single "CC 2nd Recipient" checkbox with dynamic "+ Add Recipient" button supporting up to 4 CC slots (cc1–cc4). Each slot has a coloured collapsible subsection with its own search dialog, fields, and trash bin remove button. CC recipients render in the letter and in the email CC field.
- **Auto-generated email subject**: `email-letter-panel.tsx` auto-generates the subject as `ATTN: {recipient}[, CC: {cc1}...] - RE: {patient} DOB {dob} (Correspondence dated: {date})`. User can override.
- **`lib/types.ts`**: New file — shared `User` TypeScript interface.
- **`lib/upload-signature.ts`**: Helper to upload signature data URL to Firebase Storage and return download URL.
- **`lib/presets.ts`**: Helper for fetching and formatting practice location presets.
- **`lib/color-schemes.ts`**: 8 colour schemes for letter styling.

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
