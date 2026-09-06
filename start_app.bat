@echo off
TITLE Cost Tracker App
echo =====================================================
echo    Starting Cost Tracker Application
echo =====================================================

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo Error: Node.js is not installed. Please install Node.js from https://nodejs.org/
    pause
    exit /b
)

REM Check if node_modules exists, if not install dependencies
if not exist "node_modules\" (
    echo [1/3] Installing dependencies...
    call npm install
) else (
    echo [1/3] Dependencies already installed.
)


REM Start the server in development mode
start "" "http://localhost:5174"
call npm run dev

pause
