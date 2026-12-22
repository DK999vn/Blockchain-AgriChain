@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "%~dp0setup-node.ps1"
if errorlevel 1 goto error
if exist ".runtime\node.exe" set "PATH=%CD%\.runtime;%PATH%"
if exist package-lock.json (
 call npm.cmd ci --include=dev --no-fund --no-audit
) else (
 call npm.cmd install --include=dev --no-fund --no-audit
)
if errorlevel 1 goto error
node scripts/local.cjs --wallet
if errorlevel 1 goto error
exit /b 0
:error
echo Web3 startup failed. See the first error above. CONNECT-WALLET.cmd checks only the wallet.
pause
exit /b 1
