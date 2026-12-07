# _build — patched foo_openhacks_mod

Local build tree (gitignored — keep a copy on each machine; the shipped
artifact is `_install/foo_openhacks_mod.fb2k-component`).

Source: clone of `simear2004/foo_openhacks_mod`, branch `main-en` (v0.1.5.6),
plus the ex[3] patches below.

## Local changes vs upstream

- `src/hacks_priv.h`, `src/hacks_core_window_hooks.cpp` — recognize the CUI
  main-window class `{E7076D1C-A7BF-4f39-B771-BCBE88F2A2A8}` in addition to
  DUI (replaces the `tools/patch-openhacks-cui.ps1` binary patch).
- `src/hacks_vars.h/.cpp` — `cfg_int MinWindowWidth/MinWindowHeight`
  (default 0 = no limit, persisted in `foo_openhacks_mod.dll.cfg`).
- `src/hacks_com.h`, `src/hacks_com_impl.h/.cpp` — COM props
  `MinWindowWidth/MinWindowHeight` (LONG, >=0), called from `skin/main.js`
  as `UIH.MinWindowWidth = 552; UIH.MinWindowHeight = 400`.
  **Changing the min size needs NO rebuild** — it is a runtime property.
- `src/hacks_core_main_window_proc.cpp` — `WM_GETMINMAXINFO` clamps
  `ptMinTrackSize` after calling the original window proc.
- Borderless-resize fixes (upstream kept `WS_THICKFRAME` stripped, which
  made `DefWindowProc` ignore `SC_SIZE` and left no native resize area —
  resize was dead until the first maximize->restore):
  - `win32_utils.cpp` `ApplyWindowFrameStyle` — NoBorder keeps
    `WS_THICKFRAME` (strips only `WS_CAPTION`); `EnableWindowShadow` moved
    before the `currentStyle == newStyle` early-return.
  - `hacks_core_main_window_proc.cpp` — `WM_NCCALCSIZE` returns
    client = full window rect for NoBorder (hides the frame); `OnNCHitTest`
    zones extended `border` px outside the window rect so the invisible
    DWM margins resize natively.
  - `hacks_core.cpp` `Initialize` — `mSavedWindowState.reset()` for the
    non-fullscreen branch (a stale saved state read as "custom maximized"
    and blocked resize/drag); fallback main-window subclass when the
    `WM_CREATE` hook missed the window (CUI timing).
  - `win32_utils.h/.cpp` — new `IsMaximizedStrict` (`showCmd ==
    SW_SHOWMAXIMIZED`); used in all resize/drag gates instead of the
    geometric work-area check in `IsMaximized` (false-positive on
    borderless windows restored at work-area size). Geometric check kept
    for `WindowState` reporting.
- WindowState restore fix (DPI): `hacks_com_impl.cpp` get/put_WindowState
  now trust `core.IsMaximized()` (which knows `mSavedWindowState`) instead
  of the geometric work-area check alone — exact rect equality breaks under
  DPI rounding at fractional scaling and put_WindowState(0) never reached
  `core.Restore()`, leaving the window stuck maximized. `win32_utils.cpp`
  `IsMaximized` geometric check now uses ±8px tolerance.
- MinHook vendored to `dist/minhook/` (upstream TsudaKageyu/minhook) —
  replaces the vcpkg dependency; `vcpkg.json`/`VcpkgEnableManifest` off.
- `src/props/common.props` — added `dist\minhook\include` to IncludePath.
- All vcxproj files retargeted to `PlatformToolset v145` (upstream: v143/v142).
- Post-build copies the DLL into `_portable/profile/user-components-<arch>/`
  when that profile exists (Win32→x86 mapping).

## Toolchain (VS Installer → Modify → C++ workload)

- MSVC build tools (v145 / 14.51 — installed by default with VS 2026)
- **MFC library for C++ x64/x86** — provides ATL (`atlmfc`; pch.h needs it)
- **Windows 11 SDK (10.0.26100)** — `WindowsTargetPlatformVersion=10.0`
  picks the newest installed; any 10.x works

## Build

```bat
"C:\Program Files\Microsoft Visual Studio\18\Professional\MSBuild\Current\Bin\MSBuild.exe" ^
    _build\foo_openhacks_mod\foo_openhacks.sln -t:foo_openhacks_mod ^
    -p:Configuration=Release -p:Platform=x64
```

Output: `_build\foo_openhacks_mod\bin\x64\Release\foo_openhacks_mod\foo_openhacks_mod.dll`,
auto-deployed into the portable profile by the post-build step.

## Ship

After rebuilding, refresh the install package so other machines get it:

```powershell
# zip the DLL as _install/foo_openhacks_mod.fb2k-component
# layout inside the zip: foo_openhacks_mod/foo_openhacks_mod.dll
```

(`tools\install-components.ps1` extracts it like any other component;
`tools\patch-openhacks-cui.ps1` skips it — the DLL is already CUI-aware.)
