@echo off
setlocal
cd /d "%~dp0"
if exist ".runtime\node.exe" set "PATH=%CD%\.runtime;%PATH%"
where node.exe >nul 2>nul
if errorlevel 1 (
 echo Node.js not found. Install Node.js 22.13 or newer from https://nodejs.org/
 pause
 exit /b 1
)
node.exe wallet-server.cjs --open
if errorlevel 1 pause
