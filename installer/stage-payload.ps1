# stage-payload.ps1 - collects installer/payload/ from repo sources.
# Run before compiling ex3.iss. Safe to re-run (payload/ is fully rebuilt).

$ErrorActionPreference = 'Stop'
$root    = Split-Path $PSScriptRoot -Parent   # repo root
$payload = Join-Path $PSScriptRoot 'payload'

# rebuild from scratch
if (Test-Path $payload) { Remove-Item $payload -Recurse -Force }
New-Item -ItemType Directory -Force `
    "$payload\user-components-x64", "$payload\ex3", "$payload\configuration" |
    Out-Null

# components - UI only; the audio stack (asio+dsd, sacd, dsd_processor)
# is NOT part of the skin and is installed manually if needed.
# Source: live _portable profile if present, else the .fb2k-component
# archives in installer/components/ (fetched via manifest.json on CI).
$compNames = 'foo_ui_columns', 'foo_spider_monkey_panel', 'foo_openhacks_mod'
$portableComps = "$root\_portable\profile\user-components-x64"
foreach ($c in $compNames) {
    $live = "$portableComps\$c"
    if (Test-Path $live) {
        Copy-Item $live "$payload\user-components-x64\" -Recurse
        continue
    }
    $arc = Get-ChildItem "$PSScriptRoot\components\*$c*.fb2k-component" |
        Select-Object -First 1
    if (-not $arc) { throw "no source for $c (no _portable, no archive)" }
    $tmp = Join-Path $env:TEMP "ex3-stage-$c"
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Copy-Item $arc.FullName "$tmp.zip"  # Expand-Archive wants a .zip suffix
    Expand-Archive "$tmp.zip" $tmp
    Remove-Item "$tmp.zip"
    $dst = "$payload\user-components-x64\$c"
    if (Test-Path "$tmp\x64")            { Copy-Item "$tmp\x64" $dst -Recurse }
    elseif (Test-Path "$tmp\$c")         { Copy-Item "$tmp\$c" $dst -Recurse }
    else {
        New-Item -ItemType Directory -Force $dst | Out-Null
        Copy-Item "$tmp\*.dll" $dst
    }
    Remove-Item $tmp -Recurse -Force
    Write-Host "  $c`: staged from archive $($arc.Name)" -ForegroundColor DarkGray
}
$ohDist = "$root\_build\foo_openhacks_mod\dist"
if (Test-Path "$ohDist\foo_openhacks_mod.dll") {
    Copy-Item "$ohDist\foo_openhacks_mod.dll" `
        "$payload\user-components-x64\foo_openhacks_mod\" -Force
    Write-Host "  openhacks: custom build from _build/dist" -ForegroundColor Cyan
}

# skin -> <profile>\ex3\
Copy-Item "$root\skin\*" "$payload\ex3\" -Recurse

# ready CUI layout (+ optional theme)
Copy-Item "$root\config\configuration\foo_ui_columns.dll.cfg" `
    "$payload\configuration\"
if (Test-Path "$root\config\theme.fth") {
    Copy-Item "$root\config\theme.fth" "$payload\"
}

# summary
$dlls = Get-ChildItem "$payload\user-components-x64" -Recurse -Filter *.dll
Write-Host "`npayload staged:" -ForegroundColor Green
Write-Host ("  components: {0} dll ({1})" -f $dlls.Count,
    (($dlls | Measure-Object Length -Sum).Sum / 1MB).ToString('0.0') + ' MB')
Write-Host ("  ex3:        {0} files" -f
    (Get-ChildItem "$payload\ex3" -Recurse -File).Count)
