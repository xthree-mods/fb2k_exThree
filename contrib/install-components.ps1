# Installs the required UI components into _portable\profile\user-components-<arch>\.
# Missing archives are downloaded first from the URLs in
# installer/components/manifest.json (via installer/fetch-components.ps1) -
# no manual downloading needed.
# Usage: .\install-components.ps1 [-Arch x86|x64|auto]
param(
    [ValidateSet('x86','x64','auto')] [string]$Arch = 'auto',
    [string]$InstallDir = 'installer/components'
)

$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
$root   = Split-Path $PSScriptRoot -Parent
$srcdir = Join-Path $root $InstallDir

# download whatever archives are missing (cui, smp; openhacks_mod is committed)
$fetch = Join-Path $root 'installer\fetch-components.ps1'
if (Test-Path $fetch) {
    Write-Host 'ensuring component archives...' -ForegroundColor Cyan
    & $fetch
}

Add-Type -AssemblyName System.IO.Compression.FileSystem

function Get-PeMachine {
    param([string]$Path)
    $fs = [IO.File]::OpenRead($Path)
    try {
        $br = New-Object IO.BinaryReader $fs
        $fs.Seek(0x3C, 'Begin') | Out-Null
        $pe = $br.ReadInt32()
        $fs.Seek($pe + 4, 'Begin') | Out-Null
        return $br.ReadUInt16()
    } finally { $fs.Close() }
}

if ($Arch -eq 'auto') {
    # detect from the portable exe's PE machine type (x86=0x14C, x64=0x8664)
    $exe = Join-Path $root '_portable\foobar2000.exe'
    $mach = if (Test-Path $exe) { Get-PeMachine $exe } else { 0 }
    $Arch = if ($mach -eq 0x8664) { 'x64' } else { 'x86' }
    Write-Host "arch: auto -> $Arch"
}
$dest = Join-Path $root "_portable/profile/user-components-$Arch"
New-Item -ItemType Directory -Force $dest | Out-Null

function Install-ComponentDir {
    param([string]$srcRoot, [string]$pkgName)
    # prefer a foo_*.dll under an <arch>\ dir (dual-arch packages),
    # else package root, else first dll found recursively (single-dir pkgs)
    $all = @(Get-ChildItem $srcRoot -Recurse -Filter 'foo_*.dll' -File)
    $dll = $all | Where-Object { $_.DirectoryName -match "[\\/]$Arch$" } | Select-Object -First 1
    if (-not $dll) { $dll = $all | Where-Object { $_.DirectoryName -eq $srcRoot } | Select-Object -First 1 }
    if (-not $dll) { $dll = $all | Select-Object -First 1 }
    if (-not $dll) { Write-Warning "  no foo_*.dll in $pkgName - skipping"; return }
    # verify machine type - a wrong-arch DLL will not load at all
    $want = @{ 'x86' = 0x14C; 'x64' = 0x8664 }[$Arch]
    $mach = Get-PeMachine $dll.FullName
    if ($mach -ne $want) {
        Write-Warning "  $pkgName has no $Arch build (dll machine=0x$('{0:X}' -f $mach)) - skipped"
        return
    }
    $name = $dll.BaseName
    $target = Join-Path $dest $name
    New-Item -ItemType Directory -Force $target | Out-Null
    Copy-Item (Join-Path $dll.DirectoryName '*') $target -Recurse -Force
    Write-Host "OK  $name  <-  $pkgName  [$Arch]"
}

Get-ChildItem (Join-Path $srcdir '*') -Include *.fb2k-component,*.zip -File | ForEach-Object {
    $tmp = Join-Path $env:TEMP ("fb2k_" + [guid]::NewGuid())
    [IO.Compression.ZipFile]::ExtractToDirectory($_.FullName, $tmp)
    try {
        # a nested .fb2k-component takes priority
        $inner = Get-ChildItem $tmp -Filter *.fb2k-component -Recurse | Select-Object -First 1
        if ($inner) {
            $tmp2 = Join-Path $env:TEMP ("fb2k_" + [guid]::NewGuid())
            [IO.Compression.ZipFile]::ExtractToDirectory($inner.FullName, $tmp2)
            try { Install-ComponentDir $tmp2 "$($_.Name) -> $($inner.Name)" }
            finally { Remove-Item $tmp2 -Recurse -Force -ErrorAction SilentlyContinue }
        } else {
            Install-ComponentDir $tmp $_.Name
        }
    }
    finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
Write-Host "`nDone. Restart foobar2000."

# OpenHacksMod detects the main window by the DUI class; under Columns UI the
# class patch is required for window drag / border resize. Re-apply on every
# install since the component package ships a pristine DLL.
& (Join-Path $PSScriptRoot 'patch-openhacks-cui.ps1')
