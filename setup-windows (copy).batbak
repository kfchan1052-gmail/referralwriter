@echo off
setlocal EnableDelayedExpansion

:: ============================================================
:: ReferralWriter AI — Windows Setup Script
:: ============================================================

echo.
echo   +========================================+
echo   ^|     ReferralWriter AI ^— Setup         ^|
echo   ^|             Windows                    ^|
echo   +========================================+
echo.

set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

:: ── 1. Check Node.js ─────────────────────────────────────
echo [1/5] Checking Node.js...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo Node.js not found.
    echo Please install Node.js from https://nodejs.org ^(LTS version^)
    echo After installing, re-run this script.
    pause
    start https://nodejs.org
    exit /b 1
) else (
    for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
    echo Node.js already installed: !NODE_VER!
)

:: ── 2. Install dependencies ───────────────────────────────
echo.
echo [2/5] Installing backend dependencies...
cd "%SCRIPT_DIR%backend"
call npm install
if %errorlevel% neq 0 (
    echo ERROR: Backend npm install failed.
    pause
    exit /b 1
)
echo Backend dependencies installed.

echo Installing frontend dependencies...
cd "%SCRIPT_DIR%frontend"
call npm install --legacy-peer-deps
if %errorlevel% neq 0 (
    echo ERROR: Frontend npm install failed.
    pause
    exit /b 1
)
echo Frontend dependencies installed.
cd /d "%SCRIPT_DIR%"

:: ── 3. Create .env file ───────────────────────────────────
echo.
echo [3/5] Setting up backend .env file...
set "ENV_FILE=%SCRIPT_DIR%backend\.env"

if exist "%ENV_FILE%" (
    echo .env file already exists. Skipping.
    echo ^(Delete it and re-run to recreate^)
) else (
    echo.
    echo Please enter your configuration values ^(press Enter to leave blank^):
    echo.
    set /p ANTHROPIC_KEY="  Anthropic API Key: "
    set /p DEEPGRAM_KEY="  Deepgram API Key: "
    set /p EMAIL_PASS="  Gmail App Password: "
    set /p SESSION_SECRET="  Session Secret (any random string): "

    if "!SESSION_SECRET!"=="" set SESSION_SECRET=referralwriter-secret-key

    (
        echo EMAIL_HOST=smtp.gmail.com
        echo EMAIL_PORT=587
        echo EMAIL_USER=referralwriter1@gmail.com
        echo EMAIL_PASS=!EMAIL_PASS!
        echo EMAIL_FROM=ReferralWriter ^<referralwriter1@gmail.com^>
        echo SESSION_SECRET=!SESSION_SECRET!
        echo ANTHROPIC_API_KEY=!ANTHROPIC_KEY!
        echo DEEPGRAM_API_KEY=!DEEPGRAM_KEY!
    ) > "%ENV_FILE%"

    echo .env file created at backend\.env
)

:: ── 4. Set up database ────────────────────────────────────
echo.
echo [4/5] Setting up database...
set "DB_DIR=%SCRIPT_DIR%backend\db"
set "DB_FILE=%DB_DIR%\app.db"

if not exist "%DB_DIR%" mkdir "%DB_DIR%"

if exist "%DB_FILE%" (
    echo app.db already exists. Skipping.
) else (
    echo.
    echo No app.db found. Options:
    echo   1^) Copy from another machine manually
    echo   2^) Create a fresh empty database
    echo.
    set /p DB_CHOICE="  Choose [1/2]: "

    if "!DB_CHOICE!"=="1" (
        echo.
        echo Please manually copy app.db to:
        echo   %DB_FILE%
        echo.
        echo On the source machine, the file is at:
        echo   ^(source PC^)\Desktop\Projects\clients\dental\writer-v1s\backend\db\app.db
        echo.
        echo You can use WinSCP, a USB drive, or network share to copy it.
        echo Press any key once you have copied the file...
        pause >nul
        if exist "%DB_FILE%" (
            echo Database found. Continuing...
        ) else (
            echo WARNING: app.db still not found. You may need to copy it manually later.
        )
    ) else (
        echo Creating fresh database with schema...
        cd "%SCRIPT_DIR%backend"
        node -e "const Database = require('better-sqlite3'); const db = new Database('./db/app.db'); db.exec('CREATE TABLE IF NOT EXISTS practitioner (prac_id INTEGER PRIMARY KEY AUTOINCREMENT, first_name TEXT, last_name TEXT, salutation TEXT, speciality TEXT, ahpra_no TEXT); CREATE TABLE IF NOT EXISTS practice (practice_id INTEGER PRIMARY KEY AUTOINCREMENT, practice_name TEXT, street_no TEXT, street_name TEXT, street_type TEXT, suburb TEXT, post_code TEXT, phone_no TEXT, practice_email TEXT); CREATE TABLE IF NOT EXISTS contact_details (prac_id INTEGER, practice_id INTEGER, practitioner_email TEXT, practitioner_phone_no TEXT); CREATE TABLE IF NOT EXISTS users (user_id INTEGER PRIMARY KEY AUTOINCREMENT, account_no TEXT, username TEXT UNIQUE, password_hash TEXT, role TEXT DEFAULT Doctor, first_name TEXT, last_name TEXT, salutation TEXT DEFAULT Dr, post_nominals TEXT, speciality TEXT, clinic_name TEXT, address_line1 TEXT, address_line2 TEXT, phone TEXT, email TEXT, provider_number TEXT, ahpra_number TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);'); db.close(); console.log('Fresh database created.');"
        cd /d "%SCRIPT_DIR%"
        echo Fresh database created.
        echo You will need to create a user account via the Admin panel.
    )
)

:: ── 5. Done — offer to start ──────────────────────────────
echo.
echo +========================================+
echo ^|        Setup complete!                 ^|
echo +========================================+
echo.
echo   Frontend: http://localhost:3002
echo   Backend:  http://localhost:3003
echo.
set /p START_NOW="Start the app now? [y/N]: "
if /i "!START_NOW!"=="y" (
    echo Starting ReferralWriter AI...
    start "ReferralWriter Backend" cmd /k "cd /d "%SCRIPT_DIR%backend" && node server.js"
    timeout /t 2 >nul
    start "ReferralWriter Frontend" cmd /k "cd /d "%SCRIPT_DIR%frontend" && npm run dev -- -p 3002"
    echo.
    echo Both servers starting in separate windows.
    echo Open http://localhost:3002 in your browser.
)

echo.
pause
