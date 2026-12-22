@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul || (
 echo Install Node 24.24 with npm and reopen VERIFY.cmd
 pause
 exit /b 1
)
if exist package-lock.json (
 call npm.cmd ci --include=dev --no-audit --no-fund
) else (
 call npm.cmd install --include=dev --no-audit --no-fund
)
if errorlevel 1 goto failed
node scripts/verify.cjs
if errorlevel 1 goto failed
echo Automated tests completed. See evidence.
pause
exit /b 0
:failed
echo Verification failed. Review the first error above.
pause
exit /b 1
