# CLAUDE.md
timestamp: wednesday, 25/2/2026

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ReferralWriter AI is a medical referral letter generator for dental/medical practitioners. It has a **Next.js frontend** and an **Express/SQLite backend** running as separate processes.

## Running the App

Both servers must run simultaneously in separate terminals:

```bash
# Backend (from /backend/)
cd backend && npm run dev        # nodemon with auto-reload, port 3003
cd backend && node server.js     # without auto-reload

# Frontend (from /frontend/)
cd frontend && npm run dev       # Next.js dev server, port 3000
cd frontend && npm run build     # Production build
cd frontend && npm run lint      # ESLint
```

No test suite is configured.

## Architecture

### Backend (`/backend/`)
- **`server.js`**: Express app with 5 route modules mounted at startup. Uses `better-sqlite3` (synchronous SQLite). Serves static files from `public/` (e.g., signature image). Uses `nodemailer` + `dotenv` for email sending.
- **`functions/relaxedRecommendation.js`**: Core search algorithm. Scores SQLite results with CASE WHEN expressions, then iteratively drops search parameters in a fixed `RELAX_ORDER` until results are found.
- **`db/app.db`**: SQLite database with 3 tables:
  - `practitioner` (prac_id, first_name, last_name, salutation, speciality, ahpra_no)
  - `practice` (practice_id, practice_name, street_no, street_name, street_type, suburb, post_code, phone_no, practice_email)
  - `contact_details` (join table: prac_id + practice_id + practitioner_email + practitioner_phone_no)
- **`public/images/signature.jpg`**: Saved signature image served as a static file.
- **`.env`**: Environment variables for email (not committed to git — see Email section below).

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

### Frontend (`/frontend/`)
- **Next.js 13** (App Router), **TypeScript**, **Tailwind CSS**, **shadcn/ui** components
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state — sender, recipient, CC recipient, patient, body, signature, header/footer style. All components read/write via `useLetterData()`.
- **`app/page.tsx`**: Three-panel layout: ControlPanel (510px left) | LetterDraftPanel + EmailLetterPanel (center) | ThumbnailsPanel (180px right)

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Includes hardcoded `SAVED_SENDERS` and `SAVED_RECIPIENTS` presets. Integrates Web Speech API (`webkitSpeechRecognition`, `en-AU` locale) for dictation. Contains signature mode toggle (see Signature section below).
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas elements (A4: 595x842px). Exposes `getPages()` via `forwardRef`/`useImperativeHandle` for PDF export. useEffect dependencies use specific fields (not whole `data` object) to avoid render loops.
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend` with search fields; displays relaxed-search notice when fewer params were used.
- **`components/thumbnails-panel.tsx`**: Uses canvas refs from LetterDraftPanel to render page thumbnails.
- **`components/email-letter-panel.tsx`**: Email composition panel with Send button. Calls `POST /api/email/send` on backend.
- **`components/signature-pad.tsx`**: Freehand signature capture component using HTML Canvas.

### Signature Feature
The signature section in `control-panel.tsx` has two modes toggled by buttons:
- **Saved mode** (default): Displays `signature.jpg` from the backend as a static image preview.
- **Draw mode**: Shows the freehand `SignaturePad` canvas component for drawing a signature.

Switching modes updates `signatureImage` in the letter context accordingly.

### Email Feature
Email is sent from the backend via Gmail SMTP using Nodemailer. Configuration is stored in `backend/.env`:

```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=referralwriter1@gmail.com
EMAIL_PASS=<gmail app password>
EMAIL_FROM=ReferralWriter <referralwriter1@gmail.com>
```

> Warning: `.env` is excluded from git. If setting up on a new machine, recreate it manually.

The CC field in `email-letter-panel.tsx` always includes:
- Sender email (auto-populated from letter context)
- 2nd recipient email (if set)
- `kfchan1052@yahoo.com` (hardcoded admin copy)

> NOTE: For testing, all emails in the SQLite database have been suffixed with `aa` (e.g. `admin@clinic.com.au` becomes `admin@clinic.com.auaa`) to prevent accidental sending to real addresses during development.

### Frontend to Backend Connection
The API URL is hardcoded in `components/recipient-search-dialog.tsx`:
```ts
const API_URL = "http://localhost:3003"
```
The signature image URL is hardcoded in `lib/letter-context.tsx`:
```ts
signatureImage: "http://localhost:3003/public/images/signature.jpg"
```

> Note: The `http://` prefix is required — omitting it will cause the signature image to silently fail to load.

## Branch Structure

This repo has three API complexity options on separate git branches:
- `master` (option1): Simple API, port 3001
- `option2`: Moderate API with pagination, routing, logging — **port 3003**
- `option3`: Advanced API (port 3005)
- `option2-login` (**current**): Based on option2 — adds login page, Deepgram speech API, panel toggles, expanded search fields — **port 3003** - YOU ARE HERE

The backend `server.js` header comment and `backend/CURRENT_OPTION.md` indicate which option is active.

## Git and Deployment

- Repository is hosted on GitHub at: `https://github.com/kfchan2873/referralwriter-api`
- All three branches (`master`, `option2`, `option3`) are pushed to GitHub.
- `.gitignore` excludes: `node_modules/`, `.next/`, `.env*.local`, `*.db`, `*.sqlite`, `.env`
- The `.next/` build folder is excluded from git — regenerate locally with `npm run build`.
- The `backend/.env` file is excluded from git — recreate manually on new machines.

---

## Recent Changes (as of 25/2/2026)

The following features were added after the initial CLAUDE.md was written:

- **Login Page**: A simple login page has been added to the frontend.
- **Speech-to-Text**: Dual API support added — **Deepgram API** alongside the existing **WebKit Web Speech API** (`webkitSpeechRecognition`). Both are available for dictation input.
- **API Comparison/Testing Page**: A dedicated testing page was added to compare the performance of Deepgram vs WebKit speech recognition side by side.
- **Left Side Panel Toggle**: The left (control) panel can now be hidden and shown by the user.
- **Bottom Panel Toggle**: The bottom panel can now be hidden and shown by the user.
- **Expanded Recipient Search Dialog**: Three additional search fields have been added to the pop-up recipient search window (practice address, AHPRA number, email address).
