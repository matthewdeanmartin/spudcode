@echo off
setlocal
cd /d "%~dp0"
set "NODE=node"
if exist "portable.json" if exist "node.exe" set "NODE=.\node.exe"
"%NODE%" -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||major===22&&minor>=13?0:1)" 2>nul
if errorlevel 1 (
  echo Install Node.js 22.13 or newer with npm from https://nodejs.org/ and try again.
  pause
  exit /b 1
)
if exist "portable.json" (
  "%NODE%" scripts\portable.cjs
) else (
  "%NODE%" scripts\start.cjs
)
if errorlevel 1 pause
