@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul || (
 echo Install Node.js 22 LTS with npm from https://nodejs.org/ and reopen this file.
 pause
 exit /b 1
)
call npm.cmd install --include=dev --no-audit --no-fund
if errorlevel 1 goto fail
call npm.cmd run local
if errorlevel 1 goto fail
exit /b 0
:fail
echo Setup or integration check failed. See the error above.
pause
exit /b 1
