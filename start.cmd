@echo off
setlocal
cd /d "%~dp0"
if exist ".tools\node-dir.txt" (
  set /p COOKLY_NODE_DIR=<".tools\node-dir.txt"
)
if defined COOKLY_NODE_DIR set "PATH=%CD%\.tools\%COOKLY_NODE_DIR%;%PATH%"
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Install Node.js LTS from https://nodejs.org and reopen this folder.
  pause
  exit /b 1
)
if not exist "node_modules\vite\bin\vite.js" (
  call npm.cmd install --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Cookly: http://127.0.0.1:5173
echo Press Ctrl+C to stop the local server.
call npm.cmd run dev
pause
