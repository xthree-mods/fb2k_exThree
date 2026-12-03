# build.ps1 - stage payload + compile ex3.iss -> out\ex3-setup.exe
# -Version x.y.z stamps the installer (passed to ISCC as /DAPPVER).
param([string]$Version = '')
$ErrorActionPreference = 'Stop'
& "$PSScriptRoot\stage-payload.ps1"
$iscc = "$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe"
if (-not (Test-Path $iscc)) {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Inno Setup 7\ISCC.exe",
        "$env:ProgramFiles\Inno Setup 7\ISCC.exe",
        "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
    )
    $iscc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $iscc) { throw "ISCC.exe not found - install Inno Setup" }
$argsList = @()
if ($Version) { $argsList += "/DAPPVER=$Version" }
$argsList += "$PSScriptRoot\ex3.iss"
& $iscc @argsList
