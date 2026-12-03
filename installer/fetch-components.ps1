# fetch-components.ps1 — downloads missing component archives into installer/components/
# per manifest.json (url+file). Skips files already present (e.g. the committed openhacks_mod
# or anything already fetched). CI runs this before stage-payload.ps1.
$ErrorActionPreference = 'Stop'
# github.com requires TLS 1.2+; Windows PowerShell 5.1 defaults to TLS 1.0
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
$mf = Get-Content "$PSScriptRoot\components\manifest.json" -Raw | ConvertFrom-Json
foreach ($c in $mf.components) {
    $dst = Join-Path "$PSScriptRoot\components" $c.file
    if (Test-Path $dst) {
        Write-Host "  $($c.name): present ($($c.file))" -ForegroundColor DarkGray
        continue
    }
    if ($c.url -notmatch '^https?://') { throw "$($c.name): no archive and no downloadable url — $($c.url)" }
    Write-Host "  $($c.name): downloading $($c.url)" -ForegroundColor Cyan
    Invoke-WebRequest $c.url -OutFile $dst -UseBasicParsing
}
Write-Host "components ready" -ForegroundColor Green
