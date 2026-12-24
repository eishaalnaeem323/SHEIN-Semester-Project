@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 24 and reopen this file.
 pause
 exit /b 1
)
if not exist "node_modules\.package-lock.json" (
 echo Installing packages. Internet is needed on the first run.
 call npm ci --ignore-scripts --no-audit --no-fund
 if errorlevel 1 (
  echo Installation failed. Check your internet and retry.
  pause
  exit /b 1
 )
)
node server.js --atlas --manager --open
pause
