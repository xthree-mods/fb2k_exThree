# TODO

## Minimum window size (in progress — build on work PC)

Goal: main window must not shrink below ~552x400 (rail 50 + main 500 wide;
main 300 + spectrum + status 45 high). `skin/main.js` already calls
`UIH.MinWindowWidth = 552; UIH.MinWindowHeight = 400` at startup — the stock
mod ignores those props, the patched build enforces them.

### Findings (done)

- `window.MinWidth/MinHeight` in SMP only constrain the panel inside CUI
  splitters — the main window itself is NOT limited (CUI's main window has no
  `WM_GETMINMAXINFO` handler; only splitter windows handle it for divider math).
- `foo_openhacks_mod` subclasses the main window but does not handle
  `WM_GETMINMAXINFO` either — no config-only solution exists.

### Patched mod source (done)

Clone of `simear2004/foo_openhacks_mod` (main-en, v0.1.5.6) lives in
`_build/foo_openhacks_mod/` with these changes:

- `src/hacks_priv.h`, `src/hacks_core_window_hooks.cpp` — recognize the CUI
  main-window class `{E7076D1C-A7BF-4f39-B771-BCBE88F2A2A8}` in addition to
  DUI (replaces the `tools/patch-openhacks-cui.ps1` binary patch).
- `src/hacks_vars.h/.cpp` — new `cfg_int MinWindowWidth/MinWindowHeight`
  (default 0 = no limit, persisted in `foo_openhacks_mod.dll.cfg`).
- `src/hacks_com.h`, `src/hacks_com_impl.h/.cpp` — new COM props
  `MinWindowWidth/MinWindowHeight` (LONG, >=0).
- `src/hacks_core_main_window_proc.cpp` — `WM_GETMINMAXINFO` clamps
  `ptMinTrackSize` after calling the original proc.
- MinHook vendored to `dist/minhook/` (upstream TsudaKageyu/minhook);
  `src/foo_openhacks.vcxproj` compiles its 5 sources with PCH off;
  include path added in `src/props/common.props`.
- `VcpkgEnableManifest` set to false in the project — no vcpkg needed.
- Post-build copies the DLL into `_portable/profile/user-components-<arch>/`
  automatically when that profile exists (Win32→x86 mapping).

NOTE: source was re-created on the work PC from upstream main-en — all
changes above re-applied there. `_build/` stays gitignored (local source
per machine); what travels via the repo is the packaged DLL in `_install/`.

### Toolchain requirements (work PC)

The project was retargeted to `PlatformToolset v145` (installed MSVC is
14.51 — no need for the v143 side-by-side toolset). `pch.h` needs ATL
(`atlbase.h`/`atlwin.h`) — WTL is vendored in `dist/wtl`. In VS Installer
(Modify → C++ workload details) check only:

- **MFC library for C++ x64/x86** — ships the ATL headers/libs (atlmfc)
- **Windows 11 SDK (10.0.26100)** — `WindowsTargetPlatformVersion=10.0`
  picks the newest installed; any 10.x works

The retarget covers every vcxproj in the tree — the vendored fb2k SDK
projects under `dist/sdk/` were on v143/v142 and are now v145 too.
(If the v145 build ever misbehaves, install MSVC v143 build tools and flip
the `PlatformToolset` entries back — `grep -rl PlatformToolset dist src`.)

### Distribution (no rebuild needed elsewhere)

The built x64 DLL is packaged as `_install/foo_openhacks_mod.fb2k-component`
(replaced the stock v0.1.5.6_EN package — do NOT re-add it, it would
overwrite ours). Other machines just run `install-components.ps1`.

`patch-openhacks-cui.ps1` now skips the DLL when it already contains the
CUI class — safe to keep its auto-run at the end of install-components.

Changing the min size needs NO rebuild — `MinWindowWidth/MinWindowHeight`
are runtime COM props fed by `UIH.MinWindowWidth/Height` in `skin/main.js`.
Rebuild only for C++ changes:

   ```bat
   "C:\Program Files\Microsoft Visual Studio\18\Professional\MSBuild\Current\Bin\MSBuild.exe" ^
       _build\foo_openhacks_mod\foo_openhacks.sln -t:foo_openhacks_mod ^
       -p:Configuration=Release -p:Platform=x64
   ```

After rebuilding, refresh the package:
`foo_openhacks_mod.dll` → zip into `_install/foo_openhacks_mod.fb2k-component`.

### Next steps

1. ~~Install toolchain~~ done; ~~build~~ done; ~~package~~ done.
2. Update README/AGENTS (custom openhacks build); commit everything —
   `_build/` tree, `_install` package swap, skin changes.

