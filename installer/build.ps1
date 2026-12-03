# build.ps1 - stage payload + compile ex3.iss -> out\ex3-setup.exe
$ErrorActionPreference = 'Stop'
& "$PSScriptRoot\stage-payload.ps1"
$iscc = "$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe"
if (-not (Test-Path $iscc)) {
    $iscc = "${env:ProgramFiles(x86)}\Inno Setup 7\ISCC.exe"
    if (-not (Test-Path $iscc)) { $iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" }
}
if (-not (Test-Path $iscc)) { throw "ISCC.exe not found - install Inno Setup" }
& $iscc "$PSScriptRoot\ex3.iss"
