@echo off
setlocal
cd /d "%~dp0"
if exist ".runtime\node.exe" set "PATH=%CD%\.runtime;%PATH%"
node scripts\public-up.cjs
pause
