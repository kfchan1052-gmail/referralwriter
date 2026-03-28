# CLAUDE.md
timestamp: Friday, 27/3/2026

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ReferralWriter AI is a medical referral letter generator for dental/medical practitioners. It has a **Next.js frontend** and an **Express/SQLite backend** running as separate processes.

## Running the App

### Quick Start (recommended)
```bash
# First time setup (run once after cloning)
./setup-linux.sh    # Linux
./setup-mac.sh      # macOS
setup-windows.bat   # Windows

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
This is handled automatically by the setup scripts.

### Important: Cross-Platform Node Modules
When moving between Linux distros (e.g. Deepin 23 → Zorin OS), always delete `node_modules` and reinstall:
```bash
cd backend && rm -rf node_modules && npm install
cd frontend && rm -rf node_modules && npm install --legacy-peer-deps
```
This avoids GLIBC incompatibility errors with native packages like `sqlite3` and `better-sqlite3`.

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
| POST | `/api/ai/parse-dictation` | Parse dictation text via Claude AI |
| GET | `/api/ai/sender-lookup` | Email-based sender lookup from practitioners DB |

### Frontend (`/frontend/`)
- **Next.js 13** (App Router), **TypeScript**, **Tailwind CSS**, **shadcn/ui** components
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state — sender, recipient, CC recipient, patient, body, signature, header/footer style. All components read/write via `useLetterData()`. Uses `useMemo` on context value and `useCallback` on `updateField` to prevent unnecessary re-renders.
- **`app/page.tsx`**: Checks session on load via `/api/auth/me`. Shows `LoginPage` if not authenticated, otherwise renders `AppContent` wrapped in `LetterProvider`.
- **`app/page.tsx` → `AppContent`**: Three-panel layout: ControlPanel (510px left, collapsible) | LetterDraftPanel + EmailLetterPanel (center, email collapsible) | ThumbnailsPanel (180px right)

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Includes hardcoded `SAVED_SENDERS` and `SAVED_RECIPIENTS` presets. Integrates **Deepgram API** (default) and **WebKit Web Speech API** (`webkitSpeechRecognition`, `en-AU` locale) for dictation. Contains signature mode toggle. Has AI Polish button, Reset All button, Clear Patient button.
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas elements (A4: 595x842px). Exposes `getPages()` via `forwardRef`/`useImperativeHandle` for PDF export.
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend`. Has live search with debouncing. Accepts `initialValues` prop for pre-filling from dictation. Expanded fields: practice address, AHPRA number, email address.
- **`components/sender-search-dialog.tsx`**: NEW — same as recipient search but labelled "Sender Match". Accepts `initial` prop for pre-filling from dictation + email-based lookup.
- **`components/global-dictation-popup.tsx`**: Full-screen dictation popup with Deepgram live transcription. Parses text via backend `/api/ai/parse-dictation`. Triggers sequential sender → recipient search dialogs.
- **`components/thumbnails-panel.tsx`**: Uses canvas refs from LetterDraftPanel to render page thumbnails.
- **`components/email-letter-panel.tsx`**: Email composition panel with Send button.
- **`components/signature-pad.tsx`**: Freehand signature capture using HTML Canvas.
- **`components/login-page.tsx`**: Login form that calls `POST /api/auth/login`.
- **`components/admin-panel.tsx`**: User management panel (Admin role only).

### Global Dictation Flow
1. Click **Dictate** button (top of control panel) → popup opens, Deepgram auto-starts
2. Speak referral letter content → live transcription appears
3. Click **Save & Close** → backend parses text via `POST /api/ai/parse-dictation`
4. Claude AI extracts: sender clinic hint, recipient name/speciality/suburb, patient name/DOB/phone, body
5. **Sender Match** dialog opens — pre-filled via `GET /api/ai/sender-lookup` (email-based DB lookup) + Claude extraction + session data
6. Select sender → sender fields populate, **Recipient Search** opens automatically pre-filled
7. Select recipient → recipient fields populate
8. Patient fields and body text populated silently

### Email-Based Sender Lookup
- `GET /api/ai/sender-lookup` matches logged-in user's email against `contact_details` table
- Returns their `prac_id` → fetches full practitioner record
- All clinic addresses for that practitioner appear as search results in Sender Match dialog
- Falls back to Claude extraction + session data if no email match found
- Requires user's `email` field in `users` table to match a `practitioner_email` in `contact_details`

### Signature Feature
The signature section in `control-panel.tsx` has two modes:
- **Use Saved** (default): Displays `signature.jpg` from the backend as a static image preview.
- **Draw**: Shows the freehand `SignaturePad` canvas component for drawing a signature.

Buttons above signature field: **Use Saved** | **Draw**
Button below signature field: **Clear Signature** (always visible)

### Reset All
The **Reset All** button in the control panel header clears:
- All sender fields (including personal fields)
- All recipient fields
- All CC2 fields
- All patient fields
- Body text
- Signature
- Date

### Render Loop Fix
> **IMPORTANT**: The app previously had an infinite re-render loop. The root cause was `poll: 1000` in `next.config.mjs` webpack config. This has been removed. Additional fixes applied:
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
DEEPGRAM_API_KEY=<hardcoded in frontend — not needed in .env>
```

> Warning: `.env` is excluded from git. If setting up on a new machine, recreate it manually or use the setup script.

The CC field in `email-letter-panel.tsx` always includes:
- Sender email (auto-populated from letter context)
- 2nd recipient email (if set)
- `kfchan1052@yahoo.com` (hardcoded admin copy)

> NOTE: For testing, all emails in the SQLite database have been suffixed with `aa` (e.g. `admin@clinic.com.au` becomes `admin@clinic.com.auaa`) to prevent accidental sending to real addresses during development.

### Authentication
- Session-based auth using `express-session` with SQLite session store (`connect-sqlite3`)
- Sessions stored in `backend/db/sessions.db`
- Session duration: 8 hours
- Email-based username supported (e.g. `adelaidetoothremovals@gmail.comaa`)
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

## Feature Summary

### Authentication & Users
- Session-based login/logout, 8-hour sessions
- Email-based or username-based login
- Admin role: create, edit, delete users via Admin panel
- Logged-in user auto-populates sender fields

### Control Panel
- Sender, Recipient, CC2, Patient, Body, Signature, Footer Style sections
- Edit Info toggle for sender fields
- Search dialogs for recipient and CC2 (fuzzy, live, debounced)
- Patient dictation (WebKit), Body dictation (Deepgram/WebKit)
- AI Polish for body text
- Clear buttons for patient and body
- Reset All button — clears entire letter
- Screenshot attachment panel

### Global Dictation (AI-Powered)
- Deepgram nova-2-medical, en-AU live transcription
- Claude AI parsing via backend
- Sequential Sender Match → Recipient Search dialogs, pre-filled from dictation
- Email-based sender lookup against practitioners DB

### Letter Preview
- A4 canvas rendering, multi-page support
- Multiple header/footer styles
- PDF export

### Email
- Gmail SMTP via Nodemailer
- Auto-populated To/CC fields
- Screenshot attachments

### Database Search
- Relaxed fuzzy search — drops parameters until results found
- Live search with 350ms debounce
- Searches: name, speciality, suburb, practice, address, AHPRA, email

## Branch Structure

This repo has several branches:
- `master` (option1): Simple API, port 3001
- `option2`: Moderate API with pagination, routing, logging — port 3003
- `option3`: Advanced API (port 3005)
- `option2-login`: Adds login, Deepgram, panel toggles, expanded search
- `option2-deepgram`: Adds live search with debouncing, expanded search fields
- `option2-dictation` (**current**): Adds AI-powered global dictation, sender lookup, setup scripts ← YOU ARE HERE

## Git and Deployment

- Repository hosted on GitHub: `https://github.com/kfchan2873/referralwriter-api`
- `.gitignore` excludes: `node_modules/`, `.next/`, `.env*.local`, `*.db`, `*.sqlite`, `.env`
- The `.next/` build folder is excluded from git — regenerate locally with `npm run build`
- The `backend/.env` file is excluded from git — recreate manually or use setup script
- The `backend/db/app.db` is excluded from git — copy manually between machines via `scp`
- Setup scripts (`setup-linux.sh`, `setup-mac.sh`, `setup-windows.bat`) committed to root
- `frontend/.npmrc` is committed with `legacy-peer-deps=true`
- GitHub authentication requires Personal Access Token (PAT) — not password

---

## Recent Changes (as of 27/3/2026)

### Dictation System — Complete Rebuild
- **Global dictation popup**: Deepgram auto-starts on open, live transcription, edit mode, clear
- **Backend parse route**: `POST /api/ai/parse-dictation` — Claude AI extracts sender/recipient/patient/body fields (fixes CORS issue with direct Anthropic API calls from browser)
- **Sequential dialog flow**: Save & Close → Sender Match → Recipient Search (auto-opens after sender selected)
- **Sender Match dialog**: New `SenderSearchDialog` component, pre-filled from email-based DB lookup
- **Recipient Search**: Updated `RecipientSearchDialog` with `initialValues` prop for dictation pre-fill
- **Email-based sender lookup**: `GET /api/ai/sender-lookup` — matches login email to practitioner record
- **Dictate button**: Renamed from "Global Dictate" to "Dictate"
- **recipientSuburb fix**: Backend prompt updated to correctly distinguish suburb from clinic name

### UI Improvements
- **Reset All button**: Clears all letter fields including sender personal info, signature, date
- **Clear Patient button**: Added to patient section header
- **Patient phone**: Now extracted and populated from dictation

### Setup & Deployment
- **Setup scripts**: `setup-linux.sh`, `setup-mac.sh`, `setup-windows.bat` added to project root
- **Cross-platform note**: Always delete `node_modules` and reinstall when moving between Linux distros
- **GitHub PAT**: Password authentication replaced with Personal Access Token

### Database
- **Peter Solder** added (prac_id: 891, practice_id: 902) — cardiologist, Essendon
- **Email-based login user**: `adelaidetoothremovals@gmail.comaa` / `Andrew2026!` (USR004)
- **7 empty contact_details emails** populated with dummy addresses
- **Database excluded from git**: `app.db` must be copied manually via `scp`

### Previous Changes (as of 1/3/2026)
- Infinite render loop fixed (webpack poll removed)
- Signature UI redesigned
- Setup/start scripts added
- Auth routes added
- AI Polish feature
- Live search with debouncing
- Expanded search fields

## Recent Changes (as of 28/3/2026)

- **Collapsible control panel sections**: All sections (Sender, Presets, Header Style, Date, Recipient, CC2, Patient, Body, Signature, Footer, Screenshots) now collapse/expand via chevron button. All collapsed by default on load.
- **Email panel**: Collapsed by default on app load so letter preview occupies full middle area.
- **Blank letter on Reset All**: "Dear Doctor," and "Yours Sincerely," now only render when letter has content — preview is fully blank after reset.
- **Login button removed**: Redundant Login button removed from User/Sender Information section header.