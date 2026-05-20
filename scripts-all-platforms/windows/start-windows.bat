@echo off
REM ReferralWriter AI - Start Script (Windows)
REM Starts both backend and frontend servers
REM Double-click to run, or open Command Prompt and run: start-windows.bat

echo.
echo ========================================
echo  Starting ReferralWriter AI (Windows)
echo ========================================
echo.

REM Kill any existing Node processes on ports 3002 and 3003
echo Cleaning up old processes...
FOR /F "tokens=5" %%a IN ('netstat -aon ^| findstr ":3003"') DO (
    taskkill /F /PID %%a >nul 2>&1
)
FOR /F "tokens=5" %%a IN ('netstat -aon ^| findstr ":3002"') DO (
    taskkill /F /PID %%a >nul 2>&1
)
timeout /t 1 /nobreak >nul

REM Get script directory
SET DIR=%~dp0

REM Start backend in a new window
echo Starting backend on port 3003...
start "ReferralWriter Backend" cmd /k "cd /d %DIR%backend && node server.js"
timeout /t 2 /nobreak >nul

REM Check backend health
curl -s http://localhost:3003/api/health >nul 2>&1
IF %ERRORLEVEL% EQU 0 (
    echo [OK] Backend running
) ELSE (
    echo [WARNING] Backend may still be starting...
)

REM Start frontend in a new window
echo Starting frontend on port 3002...
start "ReferralWriter Frontend" cmd /k "cd /d %DIR%frontend && npm run dev -- -p 3002"

echo.
echo ========================================
echo  ReferralWriter AI is starting!
echo  Frontend: http://localhost:3002
echo  Backend:  http://localhost:3003
echo.
echo  Two new windows have opened for the servers.
echo  Close those windows to stop the servers.
echo ========================================
echo.

REM Open browser after a short delay
timeout /t 5 /nobreak >nul
start http://localhost:3002

pause
