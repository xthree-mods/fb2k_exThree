# Links the skin files from the repo into the fb2k profile via hardlinks:
#   skin\*  ->  _portable\profile\ex3\*
# Then point the SMP panel at script file: <profile>\ex3\main.js
# and edit the skin right inside the repo.
# NOTE: a directory junction used to work here, but SMP >= 1.7.26 refuses to
# open files through "untrusted mount points". Hardlinks are plain file
# entries - same content, instant propagation, no reparse point. Requires
# skin\ and the profile to live on the same volume. Re-run after adding
# new files to skin\.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$src  = Join-Path $root 'skin'
$dst  = Join-Path $root '_portable\profile\ex3'

if (Test-Path $dst) {
    $item = Get-Item $dst -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        cmd /c rmdir "$dst"   # removes the link only, never the target
    }
}
New-Item -ItemType Directory -Path $dst -Force | Out-Null
Get-ChildItem $src -File | ForEach-Object {
    $link = Join-Path $dst $_.Name
    if (Test-Path $link) { Remove-Item $link -Force }
    New-Item -ItemType HardLink -Path $link -Target $_.FullName | Out-Null
}
Write-Host "hardlinked: $dst\* -> $src\*"
