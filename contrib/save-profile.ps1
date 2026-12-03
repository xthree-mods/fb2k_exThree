# Copies whitelisted config files from _portable\profile\ into config\ (repo).
# Run after changing preferences you want replicated on other machines.
# Excludes: library, playlists, playback state — machine-specific.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$src  = Join-Path $root '_portable\profile'
$dst  = Join-Path $root 'config'

$items = @(
    'config.sqlite',
    'theme.fth',
    'LargeFieldsConfig-v2.txt',
    'version.txt',
    'configuration'
)

New-Item -ItemType Directory -Force $dst | Out-Null
foreach ($i in $items) {
    $p = Join-Path $src $i
    if (Test-Path $p) {
        $t = Join-Path $dst $i
        if ((Get-Item $p) -is [IO.DirectoryInfo]) {
            # refresh directory contents wholesale — plain Copy-Item would nest src inside dst
            Remove-Item $t -Recurse -Force -ErrorAction SilentlyContinue
            New-Item -ItemType Directory -Force $t | Out-Null
            Copy-Item (Join-Path $p '*') $t -Recurse -Force
        } else {
            Copy-Item $p $t -Force
        }
        Write-Host "saved: $i"
    }
}
Write-Host "`nDone. Review with 'git status', then commit."
