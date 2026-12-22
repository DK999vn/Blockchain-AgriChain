@echo off
setlocal
cd /d "%~dp0"
echo [SEPOLIA] Checking environment...
where node >nul 2>nul
if errorlevel 1 (
 powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup-node.ps1"
 if errorlevel 1 goto error
)
if exist ".runtime\node.exe" set "PATH=%CD%\.runtime;%PATH%"
if not exist node_modules\hardhat (
 echo [SEPOLIA] Installing missing dependencies...
 if exist package-lock.json (call npm.cmd ci --include=dev --no-fund --no-audit) else (call npm.cmd install --include=dev --no-fund --no-audit)
 if errorlevel 1 goto error
)
node scripts\sepolia.cjs %*
if errorlevel 1 goto error
echo [SEPOLIA] The app keeps running in the background. Use STOP-ALL.cmd to stop it.
pause
exit /b 0
:error
echo [SEPOLIA] Failed. See the first error above and .run\*.log
pause
exit /b 1
