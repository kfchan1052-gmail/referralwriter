@echo off
REM ReferralWriter AI - Setup Script (Windows)
REM Run this once after cloning/downloading from GitHub
REM Double-click to run, or open Command Prompt and run: setup-windows.bat

echo.
echo ========================================
echo  ReferralWriter AI Setup (Windows)
echo ========================================
echo.

REM Check for Node.js
node --version >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js not found.
    echo Please install it from https://nodejs.org
    echo Then re-run this script.
    pause
    exit /b 1
) ELSE (
    FOR /F "tokens=*" %%i IN ('node --version') DO echo [OK] Node.js %%i found
)

REM Check for npm
npm --version >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm not found. Please reinstall Node.js from https://nodejs.org
    pause
    exit /b 1
) ELSE (
    FOR /F "tokens=*" %%i IN ('npm --version') DO echo [OK] npm %%i found
)

echo.
echo [INFO] Windows uses native file watching - no extra configuration needed.
echo.

REM Install backend dependencies
echo Installing backend dependencies...
cd backend
call npm install
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Backend npm install failed
    pause
    exit /b 1
)
cd ..

REM Install frontend dependencies
echo.
echo Installing frontend dependencies...
cd frontend
call npm install --legacy-peer-deps
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Frontend npm install failed
    pause
    exit /b 1
)
cd ..

echo.
echo ========================================
echo  Setup complete!
echo  To start the app, run: start-windows.bat
echo ========================================
echo.
pause
