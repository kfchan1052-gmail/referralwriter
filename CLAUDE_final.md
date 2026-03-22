# CLAUDE.md
timestamp: Sunday, 1/3/2026

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ReferralWriter AI is a medical referral letter generator for dental/medical practitioners. It has a **Next.js frontend** and an **Express/SQLite backend** running as separate processes.

## Running the App

### Quick Start (recommended)
```bash
# First time setup (run once after cloning)
./setup.sh

# Start both servers
./start.sh
```

### Manual Start
Both servers must run simultaneously in separate terminals:

```bash
# Backend (from /backend/)
cd backend && node server.js      # port 3003
cd backend && npm run dev         # with nodemon auto-reload

# Frontend (from /frontend/)
cd frontend && npm run dev -- -p 3002    # Next.js dev server, port 3002
cd frontend && npm run build             # Production build
cd frontend && npm run lint              # ESLint
```

### Important: npm install
Always use `--legacy-peer-deps` flag when installing frontend dependencies:
```bash
cd frontend && npm install --legacy-peer-deps
```
A `frontend/.npmrc` file is committed to git with `legacy-peer-deps=true` to automate this.

### Important: Linux inotify limit
On Linux, you may need to increase the file watch limit for Next.js to work:
```bash
echo fs.inotify.max_user_watches=524288 | sudo tee -a /etc/sysctl.conf
echo fs.inotify.max_user_instances=512 | sudo tee -a /etc/sysctl.conf
sudo sysctl -p
```
This is handled automatically by `setup.sh`.

No test suite is configured.

## Architecture

### Backend (`/backend/`)
- **`server.js`**: Express app with route modules mounted at startup. Uses `better-sqlite3` (synchronous SQLite). Serves static files from `public/` (e.g., signature image). Uses `nodemailer` + `dotenv` for email sending. Includes session-based auth with `express-session` + `connect-sqlite3`.
- **`functions/relaxedRecommendation.js`**: Core search algorithm. Scores SQLite results with CASE WHEN expressions, then iteratively drops search parameters in a fixed `RELAX_ORDER` until results are found.
- **`db/app.db`**: SQLite database with tables:
  - `practitioner` (prac_id, first_name, last_name, salutation, speciality, ahpra_no)
  - `practice` (practice_id, practice_name, street_no, street_name, street_type, suburb, post_code, phone_no, practice_email)
  - `contact_details` (join table: prac_id + practice_id + practitioner_email + practitioner_phone_no)
  - `users` (user_id, account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number)
- **`db/sessions.db`**: SQLite database for session storage.
- **`public/images/signature.jpg`**: Saved signature image served as a static file.
- **`.env`**: Environment variables for email and session secret (not committed to git).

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
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state — sender, recipient, CC recipient, patient, body, signature, header/footer style. All components read/write via `useLetterData()`. Uses `useMemo` on context value and `useCallback` on `updateField` to prevent unnecessary re-renders.
- **`app/page.tsx`**: Checks session on load via `/api/auth/me`. Shows `LoginPage` if not authenticated, otherwise renders `AppContent` wrapped in `LetterProvider`.
- **`app/page.tsx` → `AppContent`**: Three-panel layout: ControlPanel (510px left, collapsible) | LetterDraftPanel + EmailLetterPanel (center, email collapsible) | ThumbnailsPanel (180px right)

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Includes hardcoded `SAVED_SENDERS` and `SAVED_RECIPIENTS` presets. Integrates **Deepgram API** (default) and **WebKit Web Speech API** (`webkitSpeechRecognition`, `en-AU` locale) for dictation. Contains signature mode toggle (see Signature section below). Has AI Polish button to improve letter body via Claude.
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas elements (A4: 595x842px). Exposes `getPages()` via `forwardRef`/`useImperativeHandle` for PDF export. useEffect dependencies use specific fields (not whole `data` object) to avoid render loops. Uses `useMemo` for `senderFullName` and `recipientFullName`. Uses `sigImageSrcRef` to prevent signature image reload loop.
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend` with search fields; displays relaxed-search notice when fewer params were used. Has live search with debouncing. Expanded fields: practice address, AHPRA number, email address.
- **`components/thumbnails-panel.tsx`**: Uses canvas refs from LetterDraftPanel to render page thumbnails. Uses `isMounted` ref to skip initial render.
- **`components/email-letter-panel.tsx`**: Email composition panel with Send button. Calls `POST /api/email/send` on backend.
- **`components/signature-pad.tsx`**: Freehand signature capture component using HTML Canvas.
- **`components/login-page.tsx`**: Login form that calls `POST /api/auth/login`.
- **`components/admin-panel.tsx`**: User management panel (Admin role only). Create, edit, delete users.

### Signature Feature
The signature section in `control-panel.tsx` has two modes:
- **Use Saved** (default): Displays `signature.jpg` from the backend as a static image preview.
- **Draw**: Shows the freehand `SignaturePad` canvas component for drawing a signature.

Buttons above signature field: **Use Saved** | **Draw**
Button below signature field: **Clear Signature** (always visible)

Switching modes updates `signatureImage` in the letter context accordingly.

### Render Loop Fix
> **IMPORTANT**: The app previously had an infinite re-render loop. The root cause was `poll: 1000` in `next.config.mjs` webpack config causing webpack to poll for file changes every second. This has been removed. Additional fixes applied:
> - `useMemo` on `senderFullName` and `recipientFullName` in `letter-draft-panel.tsx`
> - Removed redundant `useEffect(() => { calculatePages() }, [calculatePages])`
> - `useMemo` on context value in `letter-context.tsx`
> - `sigImageSrcRef` guard in signature image preload to prevent reload loop
> - `isMounted` ref in `thumbnails-panel.tsx` to skip initial render

### Email Feature
Email is sent from the backend via Gmail SMTP using Nodemailer. Configuration is stored in `backend/.env`:

```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=referralwriter1@gmail.com
EMAIL_PASS=<gmail app password>
EMAIL_FROM=ReferralWriter <referralwriter1@gmail.com>
SESSION_SECRET=<random secret string>
ANTHROPIC_API_KEY=<your anthropic api key>
DEEPGRAM_API_KEY=<your deepgram api key>
```

> Warning: `.env` is excluded from git. If setting up on a new machine, recreate it manually.

The CC field in `email-letter-panel.tsx` always includes:
- Sender email (auto-populated from letter context)
- 2nd recipient email (if set)
- `kfchan1052@yahoo.com` (hardcoded admin copy)

> NOTE: For testing, all emails in the SQLite database have been suffixed with `aa` (e.g. `admin@clinic.com.au` becomes `admin@clinic.com.auaa`) to prevent accidental sending to real addresses during development.

### Authentication
- Session-based auth using `express-session` with SQLite session store (`connect-sqlite3`)
- Sessions stored in `backend/db/sessions.db`
- Session duration: 8 hours
- On frontend load, `page.tsx` calls `GET /api/auth/me` to check session
- Logged-in user data populates the `LetterProvider` with sender details
- Admin role can manage users via the Users button in the header

### Frontend to Backend Connection
The API URL is hardcoded in multiple components at `http://localhost:3003`.
The signature image URL is hardcoded in `lib/letter-context.tsx`:
```ts
signatureImage: "http://localhost:3003/public/images/signature.jpg"
```
> Note: The `http://` prefix is required — omitting it will cause the signature image to silently fail to load.

## Branch Structure

This repo has three API complexity options on separate git branches:
- `master` (option1): Simple API, port 3001
- `option2`: Moderate API with pagination, routing, logging — port 3003
- `option3`: Advanced API (port 3005)
- `option2-login`: Based on option2 — adds login, Deepgram, panel toggles, expanded search
- `option2-deepgram` (**current**): Based on option2-login — adds live search with debouncing, practice address/AHPRA/email search fields — **port 3003** ← YOU ARE HERE

## Git and Deployment

- Repository hosted on GitHub: `https://github.com/kfchan2873/referralwriter-api`
- `.gitignore` excludes: `node_modules/`, `.next/`, `.env*.local`, `*.db`, `*.sqlite`, `.env`
- The `.next/` build folder is excluded from git — regenerate locally with `npm run build`
- The `backend/.env` file is excluded from git — recreate manually on new machines
- `setup.sh` and `start.sh` scripts are committed to root for easy deployment
- `frontend/.npmrc` is committed with `legacy-peer-deps=true`

---

## Recent Changes (as of 1/3/2026)

- **Infinite render loop fixed**: Root cause was `poll: 1000` webpack config in `next.config.mjs`. Removed. Multiple supporting React hook fixes applied (see Render Loop Fix section above).
- **Signature UI redesigned**: Buttons reorganised — Use Saved | Draw above field, Clear Signature below.
- **Setup/start scripts added**: `setup.sh` and `start.sh` in project root for easy deployment.
- **`.npmrc` added**: `frontend/.npmrc` with `legacy-peer-deps=true` to fix npm install on fresh clone.
- **Admin user removed**: Default admin test account deleted from database to avoid confusion.
- **Auth routes added**: Full session-based login/logout/me endpoints in backend.
- **AI Polish feature**: Button in control panel to polish letter body text via Claude API.
- **Live search with debouncing**: Recipient search fires automatically as user types.
- **Expanded search fields**: Practice address, AHPRA number, email added to recipient search dialog.

## Recent Changes (as of 22/3/2026)

### Dictation Refactor — Systematic Rebuild
- **Global Dictation popup**: Pre-filled test sentence for development (Deepgram auto-start disabled)
- **Backend parse-dictation route**: Added `POST /api/ai/parse-dictation` to handle Claude AI parsing server-side (fixes CORS issue with direct Anthropic API calls from browser)
- **SenderSearchDialog**: New component (`components/sender-search-dialog.tsx`) — pre-filled from Claude's extracted sender keywords + logged-in user's session data
- **RecipientSearchDialog**: Updated to accept `initialValues` prop for pre-filling from dictation
- **Sequential dialog flow**: After Save & Close → Sender Match opens first → on select, Recipient Search opens automatically
- **ParsedFields interface**: Expanded to include sender, recipient, patient, and body fields
- **Peter Solder**: Added to database (prac_id: 891) with practice and contact_details records