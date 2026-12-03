# contrib/ — development helpers

PowerShell scripts for working on the ex[3] skin itself. Not needed for
end users — if you just want the skin, use `installer/out/ex3-setup.exe`
(or the manual steps in the root README).

| Script | What it does |
|---|---|
| `install-components.ps1` | Downloads missing component archives (URLs in `installer/components/manifest.json`) and installs the UI components into `_portable\profile\user-components-x64\` |
| `deploy-skin.ps1` | Hardlinks `skin\*` → `_portable\profile\ex3\*` so the live fb2k profile runs the repo files |
| `load-profile.ps1` | Applies the committed `config\` snapshot (ready-made split layout, theme) onto a fresh `_portable` |
| `save-profile.ps1` | Copies whitelisted config files back from `_portable\profile\` into `config\` |
| `patch-openhacks-cui.ps1` | Legacy: binary-patches a *stock* openhacks DLL to see the CUI window class. Not needed with the bundled `foo_openhacks_mod` (already CUI-aware) |

## Dev environment setup

### 1. Portable foobar2000

Download the **x64** installer from https://foobar2000.org/download, run it,
choose **Portable installation**, target `<repo>\_portable\`. Launch it once
and close — this creates `_portable\profile\`.

> `_portable\` is gitignored — your player, library and playlists stay local.

### 2. Components

```powershell
powershell contrib/install-components.ps1
```

Downloads whatever is missing (Columns UI and Spider Monkey Panel come from
their official GitHub release pages — see `installer/components/manifest.json`;
foo_openhacks_mod is committed in-repo) and installs the three UI components
into the portable profile, verifying each DLL is really x64. Audio components
(ASIO/DSD/SACD) are optional for development — install them manually if you
want bit-perfect output while testing; the skin itself doesn't need them.

### 3. Live-link the skin

```powershell
powershell contrib/deploy-skin.ps1
```

Creates hardlinks `_portable\profile\ex3\*` → `skin\*`. From then on you edit
`skin\main.js` in the repo and the running fb2k sees the same bytes —
right-click any SMP panel → **Reload** to apply changes. No copying.

Caveats:

- Hardlinks require `skin\` and the profile on the **same volume** (they are,
  inside the repo).
- Re-run the script after **adding new files** to `skin\`.
- Editors that save via write-temp+rename **sever the link** — if Reload
  stops showing your changes, check `ls -la skin/main.js` (link count should
  be 2) and re-run the script.
- Do **not** use a directory junction instead: SMP ≥ 1.7.26 refuses to open
  scripts through "untrusted mount points".

### 4. Ready-made layout

```powershell
powershell contrib/load-profile.ps1
```

Applies the committed `config\` snapshot: the three-panel split layout
(rail | main | spectrum | status), theme, Columns UI tree configuration.
Run with fb2k closed, before first launch of a fresh install.

The SMP panels are configured to load scripts from **inside the profile**
(`profile\ex3\panel_rail.js` etc. — SMP serializes these as
`locationType: 2`, profile-relative and portable). Never pick the repo copy
in the SMP file picker — it would serialize an absolute machine-specific
path.

### 5. Iterate

- Edit `skin/main.js` → right-click panel → **Reload**
- Verify syntax before testing: `node --check skin/main.js`
- Console for errors: View → Console in fb2k

### 6. Saving config changes back

If you changed preferences worth committing (layout, theme):

1. Close fb2k completely (config is written on exit)
2. `powershell contrib/save-profile.ps1`
3. Commit `config\`

Never edit `configuration/*.dll.cfg` by hand — they are binary cfg streams
with an integrity hash; any byte edit corrupts them.

## Working on the installer

`installer/build.ps1` stages the payload and compiles
`installer/out/ex3-setup.exe` via Inno Setup 7 — architecture notes and the
Inno 7 gotchas are in `AGENTS.md` (section "Installer"). The CI release
pipeline lives in `.github/workflows/release.yml`: tag `v*` → GitHub Release
with the built installer.

## Working on foo_openhacks_mod

The custom component build lives in `_build/` (gitignored — clone of
simear2004/foo_openhacks_mod plus local patches, see `_build/README.md`
when present). The prebuilt binary ships in
`installer/components/foo_openhacks_mod.fb2k-component`.
