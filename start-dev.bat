@echo off
setlocal
cd /d "%~dp0"
title Srusti TechHack 3.0 - local preview

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22 or newer is required. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist "node_modules\lenis" (
  echo Installing packages ^(first run, or after new packages were added^)...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

if not exist ".env" (
  echo.
  echo No .env file yet. The admin desk needs a passcode for local preview.
  set /p ADMIN_PASS=Choose an admin passcode ^(you will use it at /admin^): 
  > ".env" echo ADMIN_DEMO_PASSCODE=%ADMIN_PASS%
  >> ".env" echo APP_URL=http://localhost:3000
)

echo.
echo Starting the site at http://127.0.0.1:3000 ...
start "" "http://127.0.0.1:3000"
call npm run dev
pause
