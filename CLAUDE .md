# CLAUDE.md
timestamp: Thursday, 6/3/2026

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
cd frontend && npm run dev        # Next.js dev server, port 3002 (port baked into package.json)
cd frontend && npm run build      # Production build
cd frontend && npm run lint       # ESLint
```

> Note: Frontend `package.json` has `"dev": "next dev -p 3002"` so port 3002 is automatic — no need to add `-p 3002` manually.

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

### Important: Port conflicts
If backend fails with `EADDRINUSE: address already in use :::3003`, kill existing processes first:
```bash
pkill -f "node server.js"
sleep 1
npm run dev
```

No test suite is configured.

## Architecture

### Backend (`/backend/`)
- **`server.js`**: Express app with route modules mounted at startup. Uses `better-sqlite3` (synchronous SQLite). Serves static files from `public/`. Uses `nodemailer` + `dotenv` for email. Session-based auth with `express-session` + `connect-sqlite3`. Uses `http.createServer` + `ws` WebSocket server for screenshot folder watching.
- **`routes/screenshots.js`**: Screenshot folder watcher using `chokidar`. Watches `/home/kwai/pictures/writer-screenshots` (Linux) for new image files and pushes updates to frontend via WebSocket at `ws://localhost:3003/ws/screenshots`. Also serves screenshot files as base64.
- **`functions/relaxedRecommendation.js`**: Core search algorithm. Scores SQLite results with CASE WHEN expressions, then iteratively drops search parameters in a fixed `RELAX_ORDER` until results are found.
- **`db/app.db`**: SQLite database with tables:
  - `practitioner` (prac_id, first_name, last_name, salutation, speciality, ahpra_no)
  - `practice` (practice_id, practice_name, street_no, street_name, street_type, suburb, post_code, phone_no, practice_email)
  - `contact_details` (join table: prac_id + practice_id + practitioner_email + practitioner_phone_no)
  - `users` (user_id, account_no, username, password_hash, role, first_name, last_name, salutation, post_nominals, speciality, clinic_name, address_line1, address_line2, phone, email, provider_number, ahpra_number)
- **`db/sessions.db`**: SQLite database for session storage.
- **`public/images/signature.jpg`**: Saved signature image served as a static file.
- **`.env`**: Environment variables (not committed to git).

### API Routes (all at `localhost:3003`)
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | Health check |
| GET | `/api/practitioners[/:id]` | List/filter practitioners with pagination |
| GET | `/api/practices[/:id]` | List/filter practices with pagination |
| POST | `/api/search/recommend` | Relaxed scored search |
| GET | `/api/search/quick` | Quick autocomplete search |
| GET | `/api/search/advanced` | Multi-field advanced search |
| GET | `/api/utils/specialities\|suburbs\|postcodes\|stats` | Lookup data |
| POST | `/api/email/send` | Send email via Gmail SMTP with optional screenshot attachments |
| POST | `/api/auth/login` | Login with username/password |
| POST | `/api/auth/logout` | Logout and destroy session |
| GET | `/api/auth/me` | Get current logged-in user |
| GET | `/api/users` | List all users (Admin only) |
| POST | `/api/users` | Create user (Admin only) |
| PUT | `/api/users/:id` | Update user (Admin only) |
| DELETE | `/api/users/:id` | Delete user (Admin only) |
| POST | `/api/ai/polish` | Polish letter body text via Claude AI |
| GET | `/api/screenshots` | List screenshot files from watched folder |
| GET | `/api/screenshots/config` | Get screenshot folder path |
| POST | `/api/screenshots/config` | Update screenshot folder path |
| GET | `/api/screenshots/file/:filename` | Serve screenshot as base64 |
| DELETE | `/api/screenshots/file/:filename` | Delete a screenshot |
| WS | `ws://localhost:3003/ws/screenshots` | WebSocket for real-time screenshot detection |

### Frontend (`/frontend/`)
- **Next.js 13** (App Router), **TypeScript**, **Tailwind CSS**, **shadcn/ui** components
- **`lib/letter-context.tsx`**: Central React Context (`LetterData`) holding all letter state. Uses `useMemo` on context value and `useCallback` on `updateField` to prevent unnecessary re-renders.
- **`app/page.tsx`**: Checks session on load. Shows `LoginPage` if not authenticated, otherwise renders `AppContent` in `LetterProvider`. Manages `selectedScreenshots` state, passes to `EmailLetterPanel` and `onScreenshotSelectionChange` to `ControlPanel`.
- **`app/page.tsx` → `AppContent`**: Three-panel layout: ControlPanel (510px left, collapsible) | LetterDraftPanel + EmailLetterPanel (center, email collapsible) | ThumbnailsPanel (180px right)

### Key Frontend Components
- **`components/control-panel.tsx`**: All form inputs. Deepgram + WebKit speech for dictation. Signature mode toggle. AI Polish button. Screenshot section at bottom. Accepts `onScreenshotSelectionChange` prop and `handleScreenshotSelectionChange` handler.
- **`components/screenshot-panel.tsx`**: Screenshot repository. WebSocket connection to backend folder watcher. Status dot (green/yellow/red). Thumbnail list with checkboxes. Manual Upload fallback. Full-size preview modal. Passes selection up via `onSelectionChange` prop.
- **`components/letter-draft-panel.tsx`**: Renders letter as HTML Canvas (A4: 595x842px). Exposes `getPages()` via ref. Uses specific useEffect dependencies to avoid render loops. `sigImageSrcRef` guard prevents signature reload loop.
- **`components/recipient-search-dialog.tsx`**: Live search with debouncing. Expanded fields: practice address, AHPRA number, email.
- **`components/thumbnails-panel.tsx`**: Renders page thumbnails from canvas refs. 500ms debounced useEffect. `isMounted` ref skips initial render.
- **`components/email-letter-panel.tsx`**: Accepts `screenshotAttachments` prop. Shows selected screenshots as highlighted attachments. Sends as base64 via email.
- **`components/signature-pad.tsx`**: Freehand signature using HTML Canvas.
- **`components/login-page.tsx`**: Login form → `POST /api/auth/login`.
- **`components/admin-panel.tsx`**: User management (Admin only).

### Screenshot Feature
Screenshots panel in `control-panel.tsx` (bottom section):
- **Auto-detection**: Backend watches `/home/kwai/pictures/writer-screenshots` via `chokidar`. New images appear automatically via WebSocket.
- **Manual upload**: Upload button fallback (works on all platforms including Windows).
- **Selection**: Checkbox per screenshot → passed up to `page.tsx` → `EmailLetterPanel`.
- **Email attachment**: Selected screenshots sent as base64 with email.
- **Preview**: Click thumbnail for full-size modal.
- **Delete**: Removes from list and optionally from disk.

### Screenshot Folder Paths (per platform)
- **Linux**: `/home/kwai/pictures/writer-screenshots`
- **Mac**: `~/Desktop`
- **Windows**: `~/pictures/writer-screenshots`
- Override via `SCREENSHOT_FOLDER` in `.env`

### Required backend packages for screenshot feature
```bash
cd backend && npm install chokidar ws
```

### Signature Feature
Two modes in `control-panel.tsx`:
- **Use Saved**: Displays `signature.jpg` from backend.
- **Draw**: Freehand `SignaturePad` canvas.

Buttons: **Use Saved** | **Draw** (above field), **Clear Signature** (below field).

### Render Loop Fix
> **IMPORTANT**: Root cause was `poll: 1000` in `next.config.mjs` webpack config. Removed. Additional fixes: `useMemo` on context value and computed names, `sigImageSrcRef` guard, `isMounted` ref in thumbnails panel.

### Email Feature
Gmail SMTP via Nodemailer. `backend/.env`:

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

CC always includes: sender email, 2nd recipient email, `kfchan1052@yahoo.com`.

> NOTE: Test emails suffixed with `aa` to prevent accidental sending to real addresses.

### Authentication
- Session-based via `express-session` + SQLite store
- Sessions in `backend/db/sessions.db`, duration 8 hours
- `page.tsx` calls `GET /api/auth/me` on load
- Admin role → Users button in header

### Frontend to Backend Connection
All API calls hardcoded to `http://localhost:3003`.
Signature image: `http://localhost:3003/public/images/signature.jpg` (http:// prefix required).

## Branch Structure

- `master` (option1): Simple API, port 3001
- `option2`: Moderate API with pagination, routing, logging — port 3003
- `option3`: Advanced API, port 3005
- `option2-login`: Adds login, Deepgram, panel toggles, expanded search
- `option2-deepgram`: Adds live search debouncing, address/AHPRA/email search fields
- `screenshot`: Adds screenshot panel, folder watcher, WebSocket, email attachments
- `option2-dictation` (**current**): Based on screenshot — global dictation feature ← YOU ARE HERE

## Git and Deployment

- Repository: `https://github.com/kfchan2873/referralwriter-api`
- `.gitignore` excludes: `node_modules/`, `.next/`, `.env*.local`, `*.db`, `*.sqlite`, `.env`
- `setup.sh` / `start.sh` for Linux/Mac, `setup-windows.bat` / `start-windows.bat` for Windows
- `frontend/.npmrc` with `legacy-peer-deps=true`

---

## Recent Changes (as of 6/3/2026)

- **Screenshot feature**: New Screenshots section in control panel. `chokidar` folder watcher + WebSocket auto-detects new screenshots. Manual upload fallback. Thumbnail list with checkboxes, preview modal, delete.
- **Screenshot email attachments**: Selected screenshots sent as base64 with email. Highlighted in attachment list.
- **`server.js` refactored**: `app.listen()` replaced with `http.createServer()` + `WebSocketServer`. `/api/screenshots` routes added.
- **Thumbnails panel fixed**: useEffect for thumbnail updates was commented out — restored with 500ms debounce.
- **Frontend port**: `package.json` `dev` script updated to `next dev -p 3002`.
- **Platform scripts**: Mac and Windows setup/start scripts added.
- **Screenshot folder**: Linux path set to `/home/kwai/pictures/writer-screenshots`.
- **Branch `option2-dictation` created**: Next development branch for global dictation feature.
