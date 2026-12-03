# Applies config\ (repo) onto a fresh portable install.
# Run on the new machine AFTER unpacking fb2k portable and installing components,
# BEFORE first launch (or with fb2k closed).
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$src  = Join-Path $root 'config'
$dst  = Join-Path $root '_portable\profile'

if (-not (Test-Path $src)) { throw "config\ not found — nothing to apply" }
New-Item -ItemType Directory -Force $dst | Out-Null
Copy-Item (Join-Path $src '*') $dst -Recurse -Force
Write-Host "Config applied to $dst"
Write-Host "Note: media library/playlists are not carried over — re-add your folders in fb2k."
