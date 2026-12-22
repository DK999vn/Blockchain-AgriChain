@echo off
setlocal
cd /d "%~dp0"
if exist ".runtime\node.exe" set "PATH=%CD%\.runtime;%PATH%"
where node.exe >nul 2>nul
if not errorlevel 1 (
 node.exe wallet-server.cjs --open
) else (
 powershell.exe -NoProfile -Command "$pkg=Get-AppxPackage -Name OpenAI.CodexPrimaryRuntime* | Sort-Object Version -Descending | Select-Object -First 1; if($pkg){$exe=Join-Path $pkg.InstallLocation 'dependencies\node\bin\node.exe';if(Test-Path -LiteralPath $exe){& $exe wallet-server.cjs --open;exit $LASTEXITCODE}};Write-Host 'Node.js not found. Install Node.js with npm from https://nodejs.org/';exit 1"
)
if errorlevel 1 pause
