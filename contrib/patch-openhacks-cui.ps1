# Patch foo_openhacks_mod for Columns UI.
#
# The component detects the fb2k main window by the *Default UI* window class
# {97E27FAA-C0B3-4b8e-A693-ED7881E99FC1} on WM_CREATE. Under Columns UI the main
# window class is {E7076D1C-A7BF-4f39-B771-BCBE88F2A2A8}, so its window hooks
# (pseudo caption drag, border resize simulation) never attach.
#
# Both strings are 38 chars - we swap them in place inside the DLL. A pristine
# copy is kept as foo_openhacks_mod.dll.orig; re-run after component updates.
# foobar2000 must be closed (the DLL is locked while running).
#
# Usage: powershell contrib/patch-openhacks-cui.ps1 [-Restore]

param([switch]$Restore)

$ErrorActionPreference = 'Stop'
$profileDir = Join-Path $PSScriptRoot '..\_portable\profile'
$dll = Get-ChildItem $profileDir -Recurse -Filter foo_openhacks_mod.dll |
    Select-Object -First 1 -ExpandProperty FullName
if (-not $dll) { Write-Warning 'foo_openhacks_mod.dll not found under _portable\profile — skipping patch'; exit }

$dui = '{97E27FAA-C0B3-4b8e-A693-ED7881E99FC1}'
$cui = '{E7076D1C-A7BF-4f39-B771-BCBE88F2A2A8}'
$enc = [System.Text.Encoding]::Unicode

if ($Restore) {
    Copy-Item "$dll.orig" $dll -Force
    Write-Output "restored: $dll"
    exit
}

$bytes = [System.IO.File]::ReadAllBytes($dll)
$text = $enc.GetString($bytes)

# custom build (from _build/) already knows the CUI class - leave it alone
if ($text.Contains($cui)) { Write-Output 'already CUI-aware (custom build) - skipped'; exit }

$hits = 0; $idx = -1; $pos = 0
while (($pos = $text.IndexOf($dui, $pos)) -ge 0) { $hits++; $idx = $pos; $pos++ }
if ($hits -eq 0) { Write-Output 'already patched (no DUI class string found)'; exit }
if ($hits -ne 1) { throw "expected 1 occurrence of DUI class string, found $hits" }

if (-not (Test-Path "$dll.orig")) { Copy-Item $dll "$dll.orig" }
$cuiBytes = $enc.GetBytes($cui)
[Array]::Copy($cuiBytes, 0, $bytes, $idx * 2, $cuiBytes.Length)
[System.IO.File]::WriteAllBytes($dll, $bytes)
Write-Output "patched: $dll (DUI class -> CUI class, backup at .orig)"
