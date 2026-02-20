# CLAUDE.md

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
- **`server.js`**: Express app with 4 route modules mounted at startup. Uses `better-sqlite3` (synchronous SQLite). Serves static files from `public/` (e.g., signature image).
- **`functions/relaxedRecommendation.js`**: Core search algorithm. Scores SQLite results with CASE WHEN expressions, then iteratively drops search parameters in a fixed `RELAX_ORDER` until results are found.
- **`db/app.db`**: SQLite database with 3 tables:
  - `practitioner` (prac_id, first_name, last_name, salutation, speciality, ahpra_no)
  - `practice` (practice_id, practice_name, street_no, street_name, street_type, suburb, post_code, phone_no, practice_email)
  - `contact_details` (join table: prac_id + practice_id + practitioner_email + practitioner_phone_no)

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

### Frontend (`/frontend/`)
- **Next.js 13** (App Router), **TypeScript**, **Tailwind CSS**, **shadcn/ui** components
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state — sender, recipient, CC recipient, patient, body, signature, header/footer style. All components read/write via `useLetterData()`.
- **`app/page.tsx`**: Three-panel layout: ControlPanel (510px left) | LetterDraftPanel + EmailLetterPanel (center) | ThumbnailsPanel (180px right)

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Includes hardcoded `SAVED_SENDERS` and `SAVED_RECIPIENTS` presets. Integrates Web Speech API (`webkitSpeechRecognition`, `en-AU` locale) for dictation.
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas elements (A4: 595×842px). Exposes `getPages()` via `forwardRef`/`useImperativeHandle` for PDF export.
- **`components/recipient-search-dialog.tsx`**: Calls `POST /api/search/recommend` with search fields; displays relaxed-search notice when fewer params were used.
- **`components/thumbnails-panel.tsx`**: Uses canvas refs from LetterDraftPanel to render page thumbnails.
- **`components/email-letter-panel.tsx`**: Email composition panel below the letter preview.
- **`components/signature-pad.tsx`**: Signature capture/display component.

### Frontend → Backend Connection
The API URL is hardcoded in `components/recipient-search-dialog.tsx`:
```ts
const API_URL = "http://localhost:3003"
```
The signature image URL is hardcoded in `lib/letter-context.tsx`:
```ts
signatureImage: "localhost:3003/public/images/signature.jpg"
```

## Branch Structure

This repo has three API complexity options on separate git branches:
- `master` (option1): Simple API, port 3001
- `option2` (current): Moderate API with pagination, routing, logging — **port 3003**
- `option3`: Advanced API (port 3005)

The backend `server.js` header comment and `backend/CURRENT_OPTION.md` indicate which option is active.
