@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 or 24 from https://nodejs.org/
 pause
 exit /b 1
)
if not exist demo-ui\index.html node scripts\build-demo.mjs
start "" "http://127.0.0.1:3000"
node demo.cjs
pause
