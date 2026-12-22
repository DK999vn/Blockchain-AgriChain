$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$target=Join-Path $PSScriptRoot '.runtime'
$binary=Join-Path $target 'node.exe'
if ((Test-Path $binary) -and (Test-Path (Join-Path $target 'npm.cmd'))) {exit 0}
if (Get-Command npm.cmd -ErrorAction SilentlyContinue) {
  $major = [int](& node.exe -p 'process.versions.node.split(".")[0]')
  if ($major -eq 24) {exit 0}
}
if (Test-Path $target) {throw 'Existing .runtime is incomplete. Move it aside before retrying.'}
$arch=if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') {'arm64'} else {'x64'}
$base='https://nodejs.org/dist/latest-v24.x'
Write-Host 'Downloading portable Node 24 + npm from nodejs.org into this project only...'
$manifest=(Invoke-WebRequest -UseBasicParsing -Uri "$base/SHASUMS256.txt").Content
if($manifest -is [byte[]]){$manifest=[Text.Encoding]::UTF8.GetString($manifest)}
$entry=[regex]::Match($manifest,"(?m)^([a-f0-9]{64})\s+(node-v24\.\d+\.\d+-win-$arch\.zip)\s*$")
if(!$entry.Success){throw 'No matching official Node archive.'}
$zip=$entry.Groups[2].Value
$staging=Join-Path $PSScriptRoot ('.install-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $staging | Out-Null
$file=Join-Path $staging $zip
Invoke-WebRequest -UseBasicParsing -Uri "$base/$zip" -OutFile $file
if((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $entry.Groups[1].Value){throw 'Node checksum mismatch.'}
Expand-Archive -LiteralPath $file -DestinationPath $staging
$source=Join-Path $staging ([IO.Path]::GetFileNameWithoutExtension($zip))
$signature=Get-AuthenticodeSignature -LiteralPath (Join-Path $source 'node.exe')
if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'OpenJS Foundation|Node.js Foundation'){throw 'Node publisher verification failed.'}
Move-Item -LiteralPath $source -Destination $target
Remove-Item -LiteralPath $file
Remove-Item -LiteralPath $staging
