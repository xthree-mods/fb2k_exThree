'use strict';
// ex[3] — SMP skin (Spider Monkey Panel 1.6.x), flat Metro style.
// Layout follows xthree.wms: vertical nav-rail on the left, separate views.
// Icons are Segoe MDL2 Assets font glyphs — no image assets needed.
// LEGACY shared implementation — included by panel_{rail,main,status}.js
// which are the actual per-panel entry points (var EX3_PART set there).

// ---------- helpers ----------
function RGB(r, g, b) { return (0xFF << 24) | (r << 16) | (g << 8) | b; }
function RGBA(r, g, b, a) { return ((a & 0xFF) << 24) | (r << 16) | (g << 8) | b; }
const DT_LEFT = 0, DT_CENTER = 1, DT_RIGHT = 2, DT_VCENTER = 4,
      DT_SINGLELINE = 0x20, DT_NOCLIP = 0x100, DT_NOPREFIX = 0x800,
      DT_END_ELLIPSIS = 0x8000, DT_WORDBREAK = 0x10;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ---------- theme ----------
const ACCENTS = [0x004B8B, 0x0072C6, 0x009EDF, 0x6800B3, 0x8D37AF,
                 0x8D0017, 0xA40000, 0xAC193D, 0xD24726, 0x6CA200, 0x008A17];
const ACCENT_AUTO = ACCENTS.length; // auto mode: dominant colour of the shown art
const accentIdx = ACCENT_AUTO; // auto is the only mode — no option needed
let accentDyn = 0; // RGB extracted from current art (0 = none)
const accent = () => 0xFF000000 | (accentDyn || 0xFFFFFF); // static fallback: white
// fg colour that stays readable on top of the given fill (light fills -> dark fg)
function contrastOn(col) {
    const c = col & 0xFFFFFF;
    return (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) > 140
        ? RGB(24, 24, 24) : C.fg;
}

const C = {
    bg:        RGB(25, 25, 25),
    strip:     RGB(32, 32, 32),
    rail:      RGB(28, 28, 28),
    side:      RGB(34, 34, 34),
    fg:        RGB(240, 240, 240),
    dim:       RGB(150, 150, 150),
    track:     RGB(60, 60, 60),
    rowAlt:    RGB(30, 30, 30),
    rowHover:  RGB(46, 46, 46),
    rowPlay:   RGB(40, 40, 40),
    rowSel:    RGB(34, 34, 34)
};
// Font detection — first available candidate wins (Linux/Wine fallbacks).
function pickFontName(cands) {
    for (const n of cands) {
        try { if (utils.CheckFont(n)) return n; } catch (e) {}
    }
    return null;
}
// ---------- DPI scaling ----------
// SMP panels render in physical pixels: at 150% display scaling everything
// else in the system grows while fixed px sizes stay small. Scale fonts and
// layout metrics by window.DPI/96. Fonts are baked at panel init — moving
// the window across mixed-DPI monitors needs a panel Reload.
const DPI = (function () { try { return window.DPI || 96; } catch (e) { return 96; } })();
const SC = DPI / 96;
function sc(x) { return Math.round(x * SC); }

const UI_FONT = pickFontName(['Segoe UI', 'DejaVu Sans', 'Tahoma']) || 'Arial';
const UI_FONT_B = pickFontName(['Segoe UI Semibold', 'DejaVu Sans', 'Tahoma']) || 'Arial';
const F = {
    ui:    gdi.Font(UI_FONT, sc(12)),
    eq:    gdi.Font(UI_FONT, sc(11)),
    eqB:   gdi.Font(UI_FONT, sc(12), 1),
    small: gdi.Font(UI_FONT, sc(10)),
    big:   gdi.Font(UI_FONT, sc(20)),
    logo:  gdi.Font(UI_FONT_B, sc(64)),
    mid:   gdi.Font(UI_FONT, sc(18)),
    title: gdi.Font(UI_FONT_B, sc(12))
};

// ---------- localization ----------
// skin/strings.json is merged over the inline English table; missing keys fall
// back to English. Language comes from profile\ex3_lang.txt — the installer
// writes the OS UI language there; unknown/missing -> 'en'.
let lang = 'en';
const STR = {
    en: {
        'tip.btnOptions': 'Preferences', 'tip.btnPlaylist': 'Playlist', 'tip.btnEq': 'Equalizer',
        'tip.btnRadio': 'Internet Radio',
        'tip.btnPlay': 'Play', 'tip.btnPause': 'Pause', 'tip.btnStop': 'Stop',
        'tip.btnNext': 'Next', 'tip.btnPrev': 'Previous',
        'tip.btnMute': 'Mute', 'tip.btnMute_down': 'Unmute',
        'tip.btnBack': 'Back', 'tip.btnMin': 'Minimize', 'tip.btnMax': 'Maximize',
        'tip.btnRestore': 'Restore', 'tip.btnClose': 'Close',
        'radio.tagsLoading': 'loading...', 'radio.tagsError': "can't load tags - click to retry",
        'radio.find': 'Search', 'radio.findHint': 'type to search',
        'menu.prefs': 'Preferences', 'menu.console': 'Console', 'menu.ontop': 'Always on top',
        'eq.db': 'dB', 'eq.hz': 'Hz'
    }
};
try {
    const ext = JSON.parse(utils.ReadTextFile(fb.ProfilePath + 'ex3\\strings.json', 65001));
    for (const l in ext) STR[l] = Object.assign(STR[l] || {}, ext[l]);
} catch (e) {}
try {
    const lf = utils.ReadTextFile(fb.ProfilePath + 'ex3_lang.txt', 65001).trim().toLowerCase();
    if (STR[lf]) lang = lf;
} catch (e) {}
function L(k) { const t = STR[lang]; return (t && t[k]) || STR.en[k] || k; }

// ---------- openhacks ----------
let UIH = null;
try {
    if (utils.CheckComponent('foo_openhacks_mod')) UIH = new ActiveXObject('OpenHacksMod');
    else if (utils.CheckComponent('foo_openhacks')) UIH = new ActiveXObject('OpenHacks');
    else UIH = new ActiveXObject('UIHacks');
} catch (e) { UIH = null; }
function winState(s) { if (UIH) UIH.WindowState = s; }
// skin-side truth — DLL rect heuristics are unreliable. Seeded from the DLL
// once at startup (fb2k may start maximized from persistent state); after
// that only the skin's own toggle moves it
let winMaxed = false;
try { winMaxed = !!(UIH && UIH.WindowState === 2); } catch (e) {}
function isMaximized() {
    return winMaxed;
}
function winMin() {
    if (!UIH) return;
    try { UIH.OhMinimize(); return; } catch (e) {}
    try { UIH.WindowState = 1; } catch (e) {}
}
function winMaxToggle() {
    if (!UIH) return;
    winMaxed = !winMaxed;
    try { UIH.WindowState = winMaxed ? 2 : 0; } catch (e) {}
    window.Repaint();
}
function appClose() {
    if (UIH) { try { UIH.OhClose(); return; } catch (e) {} }
    try { fb.Exit(); return; } catch (e) {}
    fb.RunMainMenuCommand('File/Exit');
}

// ---------- icons (font glyphs, no image assets) ----------
// On Wine/Linux drop segmdl2.ttf into drive_c/windows/Fonts of the prefix;
// 'ex3 Icons' is reserved for a bundled open-licensed subset font with the
// same codepoints. No icon font found => vector fallback (drawIconVec).
const ICON_FONT = pickFontName(['Segoe Fluent Icons', 'Segoe MDL2 Assets', 'ex3 Icons']);
const ICON_GLYPH = {
    btnPlay: 0xE768, btnPause: 0xE769, btnStop: 0xE71A,
    btnPrev: 0xE96D, btnNext: 0xE96E,
    btnMute: 0xE767, btnMute_down: 0xE74F,
    btnPlaylist: 0xE8FD, btnEq: 0xE9E9, btnOptions: 0xE713, btnRadio: 0xEC05,
    btnBack: 0xE72B, btnMin: 0xE921, btnMax: 0xE922, btnRestore: 0xE923,
    btnClose: 0xE8BB,
    heart: 0xEB52, heartO: 0xEB51, search: 0xE721
};
const ICON_ROT = { btnEq: 90 };
const FICON = ICON_FONT ? {
    rail: gdi.Font(ICON_FONT, sc(16)),
    play: gdi.Font(ICON_FONT, sc(22)),
    small: gdi.Font(ICON_FONT, sc(13)),
    tb: gdi.Font(ICON_FONT, sc(11)),
    back: gdi.Font(ICON_FONT, sc(11))
} : null;
const iconCache = {};
function drawIconVec(gr, id, x, y, w, h, col) {
    const cx = x + w / 2, cy = y + h / 2, s = Math.min(w, h);
    const lw = Math.max(1.5, s * 0.09);
    const poly = pts => gr.FillPolygon(col, 1, pts);
    const speaker = () => {
        gr.FillSolidRect(cx - s * 0.34, cy - s * 0.12, s * 0.14, s * 0.24, col);
        poly([cx - s * 0.2, cy - s * 0.12, cx - s * 0.2, cy + s * 0.12,
              cx + s * 0.02, cy + s * 0.28, cx + s * 0.02, cy - s * 0.28]);
    };
    switch (id) {
        case 'btnPlay':
            poly([cx - s * 0.22, cy - s * 0.3, cx - s * 0.22, cy + s * 0.3, cx + s * 0.3, cy]); break;
        case 'btnPause':
            gr.FillSolidRect(cx - s * 0.24, cy - s * 0.28, s * 0.15, s * 0.56, col);
            gr.FillSolidRect(cx + s * 0.09, cy - s * 0.28, s * 0.15, s * 0.56, col); break;
        case 'btnStop':
            gr.FillSolidRect(cx - s * 0.26, cy - s * 0.26, s * 0.52, s * 0.52, col); break;
        case 'btnNext':
            gr.DrawLine(cx - s * 0.3, cy - s * 0.12, cx, cy + s * 0.18, lw, col);
            gr.DrawLine(cx + s * 0.3, cy - s * 0.12, cx, cy + s * 0.18, lw, col); break;
        case 'btnPrev':
            gr.DrawLine(cx - s * 0.3, cy + s * 0.12, cx, cy - s * 0.18, lw, col);
            gr.DrawLine(cx + s * 0.3, cy + s * 0.12, cx, cy - s * 0.18, lw, col); break;
        case 'btnMute':
            speaker();
            gr.DrawLine(cx + s * 0.14, cy - s * 0.14, cx + s * 0.14, cy + s * 0.14, lw, col);
            gr.DrawLine(cx + s * 0.26, cy - s * 0.2, cx + s * 0.26, cy + s * 0.2, lw, col); break;
        case 'btnMute_down':
            speaker();
            gr.DrawLine(cx + s * 0.14, cy - s * 0.16, cx + s * 0.34, cy + s * 0.16, lw, col);
            gr.DrawLine(cx + s * 0.14, cy + s * 0.16, cx + s * 0.34, cy - s * 0.16, lw, col); break;
        case 'btnPlaylist':
            for (let i = 0; i < 3; i++) {
                const ry = cy - s * 0.28 + i * s * 0.28;
                gr.FillSolidRect(cx - s * 0.32, ry, s * 0.1, s * 0.1, col);
                gr.FillSolidRect(cx - s * 0.14, ry + s * 0.01, s * 0.46, s * 0.08, col);
            }
            break;
        case 'btnEq':
            for (let i = 0; i < 3; i++) {
                const ex = cx - s * 0.28 + i * s * 0.28;
                gr.DrawLine(ex, cy - s * 0.3, ex, cy + s * 0.3, Math.max(1, lw - 0.5), col);
                gr.FillSolidRect(ex - s * 0.07, cy + [-0.15, 0.1, -0.05][i] * s, s * 0.14, s * 0.1, col);
            }
            break;
        case 'btnRadio':
            // broadcast tower: mast, tip dot, radiating ticks (NetworkTower)
            gr.DrawLine(cx - s * 0.16, cy + s * 0.34, cx, cy - s * 0.1, lw, col);
            gr.DrawLine(cx + s * 0.16, cy + s * 0.34, cx, cy - s * 0.1, lw, col);
            gr.FillEllipse(cx - s * 0.05, cy - s * 0.2, s * 0.1, s * 0.1, col);
            gr.DrawLine(cx - s * 0.12, cy - s * 0.26, cx - s * 0.3, cy - s * 0.34, lw, col);
            gr.DrawLine(cx + s * 0.12, cy - s * 0.26, cx + s * 0.3, cy - s * 0.34, lw, col);
            gr.DrawLine(cx - s * 0.16, cy - s * 0.14, cx - s * 0.32, cy - s * 0.14, lw, col);
            gr.DrawLine(cx + s * 0.16, cy - s * 0.14, cx + s * 0.32, cy - s * 0.14, lw, col);
            break;
        case 'btnOptions': {
            const r1 = s * 0.22, r2 = s * 0.36;
            gr.DrawEllipse(cx - r1, cy - r1, r1 * 2, r1 * 2, lw, col);
            for (let a = 0; a < 8; a++) {
                const t = a * Math.PI / 4;
                gr.DrawLine(cx + Math.cos(t) * (r1 + 2), cy + Math.sin(t) * (r1 + 2),
                    cx + Math.cos(t) * r2, cy + Math.sin(t) * r2, lw, col);
            }
            break;
        }
        case 'btnBack':
            poly([cx - s * 0.28, cy, cx + s * 0.08, cy - s * 0.28, cx + s * 0.08, cy - s * 0.12,
                  cx + s * 0.3, cy - s * 0.12, cx + s * 0.3, cy + s * 0.12, cx + s * 0.08,
                  cy + s * 0.12, cx + s * 0.08, cy + s * 0.28]);
            break;
        case 'btnMin':
            gr.FillSolidRect(cx - s * 0.28, cy + s * 0.24, s * 0.56, Math.max(1.5, s * 0.09), col);
            break;
        case 'btnMax':
            gr.DrawRect(cx - s * 0.24, cy - s * 0.24, s * 0.48, s * 0.48, lw, col);
            break;
        case 'btnRestore':
            gr.DrawRect(cx - s * 0.2, cy - s * 0.12, s * 0.4, s * 0.36, lw, col);
            gr.FillSolidRect(cx - s * 0.26, cy - s * 0.26, s * 0.4, s * 0.1, C.bg);
            gr.DrawRect(cx - s * 0.26, cy - s * 0.26, s * 0.4, s * 0.36, lw, col);
            break;
        case 'btnClose':
            gr.DrawLine(cx - s * 0.24, cy - s * 0.24, cx + s * 0.24, cy + s * 0.24, lw, col);
            gr.DrawLine(cx + s * 0.24, cy - s * 0.24, cx - s * 0.24, cy + s * 0.24, lw, col);
            break;
        case 'chev':
            gr.DrawLine(cx - s * 0.24, cy - s * 0.12, cx, cy + s * 0.14, lw, col);
            gr.DrawLine(cx + s * 0.24, cy - s * 0.12, cx, cy + s * 0.14, lw, col);
            break;
        case 'search': {
            const r = s * 0.24;
            gr.DrawEllipse(cx - s * 0.1 - r, cy - s * 0.1 - r, r * 2, r * 2, lw, col);
            gr.DrawLine(cx + s * 0.06, cy + s * 0.06, cx + s * 0.3, cy + s * 0.3, lw, col);
            break;
        }
    }
}
function drawIcon(gr, id, x, y, w, h, col, font) {
    const code = ICON_GLYPH[id];
    if (!ICON_FONT || code === undefined) { drawIconVec(gr, id, x, y, w, h, col); return; }
    const angle = ICON_ROT[id] || 0;
    if (!angle) {
        gr.GdiDrawText(String.fromCharCode(code), font || FICON.rail, col, x, y, w, h,
            DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        return;
    }
    const s = Math.max(w, h), key = [id, col, s].join('|');
    let im = iconCache[key];
    if (!im) {
        im = gdi.CreateImage(s, s);
        const g = im.GetGraphics();
        g.GdiDrawText(String.fromCharCode(code), font || FICON.rail, col, 0, 0, s, s,
            DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        im.ReleaseGraphics(g);
        iconCache[key] = im;
    }
    if (gr.SetInterpolationMode) gr.SetInterpolationMode(5); // nearest-neighbour: crisp 90° rotation
    gr.DrawImage(im, x + (w - s) / 2, y + (h - s) / 2, s, s, 0, 0, s, s, angle);
    if (gr.SetInterpolationMode) gr.SetInterpolationMode(7);
}
function drawHeart(gr, x, y, s, col, filled) {
    if (ICON_FONT) {
        drawIcon(gr, filled ? 'heart' : 'heartO', x - sc(2), y - sc(2), s + sc(4), s + sc(4), col, FICON.small);
        return;
    }
    if (filled) {
        gr.FillEllipse(x, y, s / 2, s / 2, col);
        gr.FillEllipse(x + s / 2, y, s / 2, s / 2, col);
        gr.FillPolygon(col, 1, [x, y + s / 4, x + s / 2, y + s, x + s, y + s / 4]);
    } else {
        gr.DrawEllipse(x, y, s / 2, s / 2, 1.5, col);
        gr.DrawEllipse(x + s / 2, y, s / 2, s / 2, 1.5, col);
        gr.DrawLine(x, y + s / 4, x + s / 2, y + s, 1.5, col);
        gr.DrawLine(x + s / 2, y + s, x + s, y + s / 4, 1.5, col);
    }
}

// ---------- views ----------
const TITLE_H = sc(1), RAIL_W = sc(50), STATUS_H = sc(20), SEEK_H = STATUS_H + sc(5), ROW_H = sc(24), SIDE_W = sc(180);
const TITLEBAR_H = sc(22), TB_BTN_W = sc(34); // custom chrome shown when frameStyle > 0
const CLOSE_HOVER = RGB(0xE8, 0x11, 0x23); // windows close-button red
const TB_BTNS = { btnMin: 1, btnMax: 1, btnClose: 1 };
const VIEWS = ['home', 'playlist', 'radio', 'eq'];
let view = window.GetProperty('ex3.view', 'home');
if (VIEWS.indexOf(view) < 0) view = 'home';

// ---------- panel parts (split layout) ----------
// One script can run as a single panel ('full') or be split across three SMP
// panels in Columns UI. Each part has its own stub file — the SMP panel script
// is just an include of it:
//   include(fb.ProfilePath + "ex3\\panel_rail.js")    — nav/transport/volume column
//   include(fb.ProfilePath + "ex3\\panel_main.js")    — views
//   include(fb.ProfilePath + "ex3\\panel_status.js")  — seekbar + status row
// The stub sets EX3_PART before including this file.
const PART = typeof EX3_PART === 'string' ? EX3_PART : 'full';
const HAS_RAIL = PART === 'full' || PART === 'rail';
const HAS_MAIN = PART === 'full' || PART === 'main';
const HAS_STATUS = PART === 'full' || PART === 'status';
const SEEK_X0 = PART === 'full' ? RAIL_W : 0; // rail column lives in its own panel

// required for playlist drag-n-drop (drop target + fb.DoDragDrop)
try { window.DefineScript('ex[3]', { features: { drag_n_drop: true } }); } catch (e) {}

// minimum window size is enforced by the patched foo_openhacks_mod
// (WM_GETMINMAXINFO clamp via UIH.MinWindowWidth/Height set below).
// Do NOT set window.MinWidth/MinHeight/MaxWidth here — panel-level limits
// make CUI splitters fight the window clamp and break resizing.

// cross-panel sync: rail owns view switches; options broadcasts look/feel
function notify(name, info) {
    if (PART !== 'full') { try { window.NotifyOthers(name, info); } catch (e) {} }
}
function on_notify_data(name, info) {
    if (name === 'ex3.view' && HAS_MAIN && VIEWS.indexOf(info) >= 0) {
        swapSearchQ(view, info);
        view = info;
        window.SetProperty('ex3.view', view);
        if (view === 'home') { requestArt(); hiUpdate(); }
        if (view === 'eq') eqSyncFromDsp();
        if (view === 'radio' && !dirGenre && !dirList.length)
            dirFetch(null); // refetch even if a previous 'loading' state got stuck
        window.Repaint();
    } else if (name === 'ex3.accentDyn') {
        accentDyn = info | 0;
        window.Repaint();
    }
}

// ---------- OpenHacksMod: window frame ----------
const frameStyle = 2; // borderless, always — no option
function applyFrame() {
    if (!UIH) return;
    try { UIH.WindowFrameStyle = frameStyle; } catch (e) {}
    // borderless (2) has no WS_THICKFRAME — Win10 shadow adds invisible
    // DWM resize margins so edges stay draggable
    try { UIH.EnableWin10Shadow = (frameStyle === 2); } catch (e) {}
}
function applyCaption() {
    // no-caption drag zone = the custom titlebar strip at the top,
    // minus the right-side min/max/close buttons; dbl-click on it maximizes
    if (!UIH || !frameStyle) return;
    try {
            // Top+Height (Bottom disabled): the mod sizes the zone from the top
        // edge -> no dependency on panel height, which can be ~0 at init and
        // would otherwise stretch the drag rect over the whole window
        const set = (k, v) => { try { UIH[k] = v; } catch (e) {} };
        set('PseudoCaptionLeft', RAIL_W);      set('PseudoCaptionLeftEnabled', true);
        set('PseudoCaptionRight', 3 * TB_BTN_W); set('PseudoCaptionRightEnabled', true);
        set('PseudoCaptionTop', 0);            set('PseudoCaptionTopEnabled', true);
        set('PseudoCaptionBottomEnabled', false);
        set('PseudoCaptionHeight', TITLEBAR_H);
    } catch (e) {}
}
if (HAS_RAIL && frameStyle) { applyFrame(); applyCaption(); }
// %-seek as registered menu commands — bindable in Preferences > Keyboard
// Shortcuts (native seek commands are fixed-time only). Registered once, in
// the rail panel: command identity = panel name + id, duplicates would collide.
const SEEK_CMDS = { 1: -0.05, 2: 0.05, 3: -0.10, 4: 0.10 }; // id -> % of duration
if (HAS_RAIL) {
    fb.RegisterMainMenuCommand(1, 'Seek back 5%');
    fb.RegisterMainMenuCommand(2, 'Seek ahead 5%');
    fb.RegisterMainMenuCommand(3, 'Seek back 10%');
    fb.RegisterMainMenuCommand(4, 'Seek ahead 10%');
}
function on_main_menu_dynamic(id) {
    const dur = fb.PlaybackLength, pct = SEEK_CMDS[id];
    if (!dur || pct === undefined) return;
    fb.PlaybackTime = Math.max(0, Math.min(dur - 0.05, fb.PlaybackTime + dur * pct));
}
// minimum window size — needs the custom-built openhacks_mod (see TODO.md);
// the stock mod has no such props and just throws, which we ignore
try { if (UIH) { UIH.MinWindowWidth = sc(552); UIH.MinWindowHeight = sc(400); } } catch (e) {}
// fb2k doesn't persist AlwaysOnTop across restarts — keep our own flag;
// apply it delayed: fb2k resets TOPMOST while restoring window state
// after panels are already loaded
if (window.GetProperty('ex3.ontop', 0)) {
    try { fb.AlwaysOnTop = true; } catch (e) {}
    if (typeof setTimeout === 'function')
        setTimeout(() => { try { fb.AlwaysOnTop = true; } catch (e) {} }, 1500);
}

// ---------- buttons ----------
const buttons = [];
let hoverBtn = null;
const g_tip = window.Tooltip || fb.Tooltip;
if (g_tip && g_tip.SetFont) { try { g_tip.SetFont(UI_FONT, sc(11)); } catch (e) {} }
function tipForBtn(b) {
    if (!b) return '';
    let id = b.id;
    if (id === 'btnPlay' && fb.IsPlaying && !fb.IsPaused) id = 'btnPause';
    if (id === 'btnMute' && fb.Volume <= -100) id = 'btnMute_down';
    if (id === 'btnMax' && isMaximized()) id = 'btnRestore';
    return L('tip.' + id);
}
function addBtn(id, x, y, w, h, onClick, imgId) {
    buttons.push({ id, x, y, w, h, onClick, imgId: imgId || id });
}
function btnAt(x, y) {
    for (const b of buttons)
        if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
    return null;
}

function layout() {
    buttons.length = 0;
    const w = window.Width, h = window.Height;
    if (HAS_RAIL) {
        addBtn('btnBack',     0, 0, RAIL_W, TITLEBAR_H, () => switchView('home'));
        // rail nav (top) — works as toggle: click again -> home
        addBtn('btnOptions',  0, TITLEBAR_H + sc(2),  RAIL_W, sc(30), () => fb.ShowPreferences());
        addBtn('btnPlaylist', 0, TITLEBAR_H + sc(33), RAIL_W, sc(30), () => toggleView('playlist'));
        addBtn('btnRadio',    0, TITLEBAR_H + sc(64), RAIL_W, sc(30), () => toggleView('radio'));
        addBtn('btnEq',       0, TITLEBAR_H + sc(95), RAIL_W, sc(30), () => toggleView('eq'));
        // rail bottom stack (top->bottom): mute, prev(^), stop(□), next(⌄), play
        addBtn('btnPlay', 0, h - sc(34), RAIL_W, sc(34), () => fb.PlayOrPause());
        addBtn('btnNext', 0, h - sc(62), RAIL_W, sc(22), () => plStep(1));
        addBtn('btnStop', 0, h - sc(94), RAIL_W, sc(26), () => fb.Stop());
        addBtn('btnPrev', 0, h - sc(120), RAIL_W, sc(22), () => plStep(-1));
        addBtn('btnMute', 0, h - sc(160), RAIL_W, sc(30), () => fb.VolumeMute());
    }
    if (HAS_MAIN && frameStyle) {
        // custom titlebar, right-aligned: min / max(restore) / close
        addBtn('btnClose', w - TB_BTN_W,     0, TB_BTN_W, TITLEBAR_H, () => appClose());
        addBtn('btnMax',   w - TB_BTN_W * 2, 0, TB_BTN_W, TITLEBAR_H, () => winMaxToggle());
        addBtn('btnMin',   w - TB_BTN_W * 3, 0, TB_BTN_W, TITLEBAR_H, () => winMin());
    }
}

// each view keeps its own search text — swap the buffer on view change
const savedSearchQ = { radio: '', playlist: '' };
function swapSearchQ(from, to) {
    if (savedSearchQ[from] !== undefined) savedSearchQ[from] = rdQuery;
    if (savedSearchQ[to] !== undefined) {
        rdQuery = savedSearchQ[to];
        rdCaret = 0; rdAnchor = -1; fldDrag = null; pnFocus = false;
    }
}
function switchView(v) {
    pnFocus = false; // drop a pending playlist-name edit when leaving the view
    swapSearchQ(view, v);
    view = v;
    window.SetProperty('ex3.view', v);
    if (HAS_RAIL) notify('ex3.view', v); // rail tells the main panel what to show
    if (v === 'home' && HAS_MAIN) { requestArt(); hiUpdate(); }
    if (v === 'eq' && HAS_MAIN) eqSyncFromDsp();
    if (v === 'radio' && HAS_MAIN && !dirGenre && !dirList.length)
        dirFetch(null); // opening radio: load top stations if the list is empty
    window.Repaint();
}
function toggleView(v) { switchView(view === v ? 'home' : v); }

const BTN_VIEW = { btnPlaylist: 'playlist', btnRadio: 'radio', btnEq: 'eq' };

// ---------- playlist cache ----------
let plCache = [];
let plScroll = 0, plMouseY = -1;
let plDrag = -1, plDragIns = -1, plDragPt = null; // drag-to-reorder: row / insert pos / press point
let plDropHandled = false; // internal drop already moved the items — DoDragDrop must not also 'move out'
let artPos = null, artDrag = null, artRect = null, mX = -1, mY = -1; // home art layout {x,y,s} | active drag | drawn rect | last mouse
try { artPos = JSON.parse(window.GetProperty('ex3.artpos', 'null')); } catch (e) {}
let dropPlayIdx = -1; // play first dropped item after an external drop while stopped
let plScrollDrag = false;        // scrollbar thumb drag
let bioBar = null, bioScrollDrag = false; // bio scrollbar rect / thumb drag
// home sidebar text selection: every drawn text line registers into selLines;
// selA/selF are {li, ci} points (anchor/focus) in document order
let selLines = [], selA = null, selF = null, selDrag = false;
function selRangeFor(li) {
    if (!selA || !selF) return null;
    let a = selA, f = selF;
    if (a.li > f.li || (a.li === f.li && a.ci > f.ci)) { const t = a; a = f; f = t; }
    if (li < a.li || li > f.li) return null;
    const len = selLines[li].text.length;
    const from = li === a.li ? a.ci : 0, to = li === f.li ? f.ci : len;
    return from === to ? null : [from, to];
}
function sideSelPos(x, y) {
    for (let li = 0; li < selLines.length; li++) {
        const l = selLines[li];
        if (y >= l.y && y < l.y + l.h) {
            if (x >= l.x + l.w) return { li, ci: l.text.length };
            let w = 0;
            for (let i = 0; i < l.text.length; i++) {
                const cw = measureText(l.text[i], l.font);
                if (x < l.x + w + cw / 2) return { li, ci: i };
                w += cw;
            }
            return { li, ci: l.text.length };
        }
    }
    return null;
}
function sideSelLineAt(x, y) {
    for (const l of selLines)
        if (y >= l.y && y < l.y + l.h && x >= l.x && x < l.x + l.w) return true;
    return false;
}
function selText() {
    if (!selA || !selF) return '';
    let a = selA, f = selF;
    if (a.li > f.li || (a.li === f.li && a.ci > f.ci)) { const t = a; a = f; f = t; }
    const out = [];
    for (let li = a.li; li <= f.li && li < selLines.length; li++) {
        const t = selLines[li].text;
        out.push(t.slice(li === a.li ? a.ci : 0, li === f.li ? f.ci : t.length));
    }
    return out.join('\n');
}
function clipboardText() { // htmlfile clipboardData — usually survives IE removal
    try { return new ActiveXObject('htmlfile').parentWindow.clipboardData.getData('text') || ''; }
    catch (e) { return ''; }
}
function copyToClipboard(s) {
    if (!s) return false;
    try {
        new ActiveXObject('htmlfile').parentWindow.clipboardData.setData('text', s);
        return true;
    } catch (e) {}
    try { // fallback: powershell reads the UTF-8 temp file back
        const tmp = fb.ProfilePath + 'ex3_clip.tmp';
        utils.WriteTextFile(tmp, s, true);
        new ActiveXObject('WScript.Shell').Run(
            'powershell -NoProfile -Command "Set-Clipboard -Value (Get-Content -Raw -Encoding UTF8 -LiteralPath \'' +
            tmp.replace(/'/g, "''") + '\')"', 0, true);
        return true;
    } catch (e) {}
    return false;
}
function drawSelText(gr, text, font, color, x, y, w, h, flags) {
    const li = selLines.length;
    selLines.push({ x, y, w, h, text, font });
    const r = selRangeFor(li);
    if (!r) {
        gr.GdiDrawText(text, font, color, x, y, w, h, flags);
        return;
    }
    const base = flags & ~(DT_END_ELLIPSIS | DT_RIGHT | DT_CENTER);
    const w0 = gr.CalcTextWidth(text.slice(0, r[0]), font);
    const w1 = Math.min(gr.CalcTextWidth(text.slice(0, r[1]), font), w);
    gr.FillSolidRect(x + w0, y + sc(1), Math.max(0, w1 - w0), h - sc(2), accent());
    if (r[0] > 0)
        gr.GdiDrawText(text.slice(0, r[0]), font, color, x, y, w0 + sc(2), h, base);
    gr.GdiDrawText(text.slice(r[0], r[1]), font, contrastOn(accent()),
        x + w0, y, Math.max(0, w - w0), h, base | DT_END_ELLIPSIS);
    if (r[1] < text.length && w1 < w)
        gr.GdiDrawText(text.slice(r[1]), font, color, x + w1, y, w - w1, h, flags);
}
const tfTitle = fb.TitleFormat('[%tracknumber%. ][%artist% - ]%title%');
const tfDur = fb.TitleFormat('%length%');

let plStats = { n: 0, size: '', dur: '' };
let plHasStream = false;
function rebuildPlaylist() {
    plCache = [];
    plHasStream = false;
    const items = plman.GetPlaylistItems(plman.ActivePlaylist);
    for (let i = 0; i < items.Count; i++) {
        const h = items[i];
        const isStream = /^https?:/i.test(h.RawPath);
        if (isStream) plHasStream = true;
        plCache.push({ t: tfTitle.EvalWithMetadb(h), d: isStream ? '' : tfDur.EvalWithMetadb(h) });
    }
    plStats = {
        n: items.Count,
        size: items.Count ? utils.FormatFileSize(items.CalcTotalSize()) : '',
        dur: items.Count ? utils.FormatDuration(items.CalcTotalDuration()) : ''
    };
    plScroll = clamp(plScroll, 0, Math.max(0, plCache.length - 1));
}
// playlist source: 'pl' = a playlist from the dropdown, 'lib' = media library.
// plView = filtered real indices when the search query narrows the playlist
let plSrc = 'pl', plView = null, plViewKey = '';
function updatePlView() {
    const key = rdQuery + '|' + plman.ActivePlaylist + '|' + plCache.length;
    if (key === plViewKey) return;
    plViewKey = key;
    if (!rdQuery) { plView = null; return; }
    const q = rdQuery.toLowerCase();
    plView = [];
    for (let i = 0; i < plCache.length; i++)
        if (plCache[i].t.toLowerCase().indexOf(q) >= 0) plView.push(i);
}
function plTotal() { updatePlView(); return plView ? plView.length : plCache.length; }
function plReal(disp) { return plView ? plView[disp] : disp; }
function setPlSrc(src, plIdx) {
    pnFocus = false;
    plSrc = src; plScroll = 0;
    rdQuery = ''; rdCaret = 0; rdAnchor = -1;
    if (src === 'lib') { libMode = true; libSel = -1; libList = []; }
    else {
        libMode = false;
        if (plIdx !== undefined && plIdx !== plman.ActivePlaylist)
            plman.ActivePlaylist = plIdx; // on_playlist_switch -> rebuildPlaylist
        plViewKey = '';
    }
    window.Repaint();
}
function isProtectedPl(idx) { // Default is the system sink — not deletable
    return idx >= 0 && plman.GetPlaylistName(idx).trim().toLowerCase() === 'default';
}
// sidebar text fields: search (rd* globals via proxy) + playlist-name editor
const fSearch = {
    get q() { return rdQuery; }, set q(v) { rdQuery = v; },
    get caret() { return rdCaret; }, set caret(v) { rdCaret = v; },
    get anchor() { return rdAnchor; }, set anchor(v) { rdAnchor = v; }
};
const fName = { q: '', caret: 0, anchor: -1 };
let pnFocus = false, pnIdx = -1, fldDrag = null, fldDragAnchor = 0, fldDragX = 0;
function fld() { return (view === 'playlist' && pnFocus) ? fName : fSearch; }
function pnBegin() {
    if (plSrc !== 'pl' || plman.ActivePlaylist < 0) return;
    pnFocus = true; pnIdx = plman.ActivePlaylist;
    fName.q = plman.GetPlaylistName(pnIdx);
    fName.caret = fName.q.length; fName.anchor = -1;
}
function pnCommit() { // apply rename on Enter/blur — to the playlist being edited
    if (!pnFocus) return;
    pnFocus = false;
    const name = fName.q.trim();
    if (pnIdx >= 0 && pnIdx < plman.PlaylistCount && name &&
        name !== plman.GetPlaylistName(pnIdx))
        plman.RenamePlaylist(pnIdx, name);
}
function plSrcMenu(x, y) { // dropdown: Library | playlists | + New
    const m = window.CreatePopupMenu();
    m.AppendMenuItem(0, 1, 'Library');
    for (let i = 0; i < plman.PlaylistCount; i++)
        m.AppendMenuItem(0, 100 + i, plman.GetPlaylistName(i));
    m.AppendMenuSeparator();
    m.AppendMenuItem(0, 2, '+ New playlist');
    const rec = plman.PlaylistRecycler;
    for (let i = 0; i < rec.Count; i++)
        m.AppendMenuItem(0, 200 + i, 'restore: ' + rec.GetName(i));
    const chk = plSrc === 'lib' ? 1
        : (plman.ActivePlaylist >= 0 && plman.ActivePlaylist < plman.PlaylistCount)
            ? 100 + plman.ActivePlaylist : 0;
    if (chk) m.CheckMenuItem(chk, true); // active may be -1 right after Delete
    const id = m.TrackPopupMenu(x, y);
    if (id === 1) setPlSrc('lib');
    else if (id === 2) {
        plman.CreatePlaylist(plman.PlaylistCount, 'New playlist');
        setPlSrc('pl', plman.PlaylistCount - 1);
    } else if (id >= 200) {
        plman.PlaylistRecycler.Restore(id - 200);
        setPlSrc('pl', plman.PlaylistCount - 1);
    } else if (id >= 100) setPlSrc('pl', id - 100);
}
// library search — same input field as net radio, results render in the
// playlist list; enter or the magnifier runs the query
let libMode = false, libList = [], libSel = -1;
const tfLibRow = fb.TitleFormat('%artist% - %title%');
function libSearch() {
    libSel = -1; plScroll = 0; libList = [];
    const esc = rdQuery.replace(/"/g, ' ').trim();
    if (esc) {
        try {
            const q = '(title HAS "' + esc + '") OR (artist HAS "' + esc +
                      '") OR (album HAS "' + esc + '")';
            const res = fb.GetQueryItems(fb.GetLibraryItems(), q);
            const n = Math.min(res.Count, 500);
            for (let i = 0; i < n; i++)
                libList.push({ h: res[i], t: tfLibRow.EvalWithMetadb(res[i]) });
        } catch (e) {}
    }
    libMode = !!esc;
    window.Repaint();
}
function libPlay(i) {
    const p = plman.ActivePlaylist, l = new FbMetadbHandleList();
    l.Add(libList[i].h);
    const idx = plman.PlaylistItemCount(p);
    plman.InsertPlaylistItems(p, idx, l, true);
    plman.ExecutePlaylistDefaultAction(p, idx);
}
function plStep(d) {
    const p = plman.ActivePlaylist;
    const n = plman.PlaylistItemCount(p);
    if (!n) return;
    const loc = plman.GetPlayingItemLocation();
    const cur = (loc.IsValid && loc.PlaylistIndex === p) ? loc.PlaylistItemIndex : -1;
    let idx;
    if (d > 0 && (plman.PlaybackOrder === 4 || plman.PlaybackOrder === 3)) {
        // shuffle/random: pick random track != current
        do { idx = Math.floor(Math.random() * n); } while (n > 1 && idx === cur);
    } else if (cur >= 0) idx = cur + d;
    else idx = d > 0 ? 0 : n - 1;
    plman.ExecutePlaylistDefaultAction(p, ((idx % n) + n) % n);
}
function playlistMoveTo(ins) {
    const p = plman.ActivePlaylist;
    const sel = plman.GetPlaylistSelectedItems(p);
    const n = plman.PlaylistItemCount(p);
    if (!sel.Count || !n) return;
    ins = clamp(ins, 0, n);
    let below = 0;
    for (let i = 0; i < ins; i++)
        if (plman.IsPlaylistItemSelected(p, i)) below++;
    plman.UndoBackup(p);
    plman.RemovePlaylistSelection(p);
    plman.InsertPlaylistItems(p, ins - below, sel, true);
}
function playingIndex() {
    const loc = plman.GetPlayingItemLocation();
    return (loc.IsValid && loc.PlaylistIndex === plman.ActivePlaylist) ? loc.PlaylistItemIndex : -1;
}

// ---------- album art ----------
let artImg = null, artHandle = null;
function requestArt() {
    const h = fb.GetNowPlaying();
    artHandle = h;
    artImg = null;
    if (h) {
        utils.GetAlbumArtAsync(window.ID, h, 0, true, false, false);
        // fb2k's "Artist" artwork type — file patterns live in the user's
        // Preferences → Display → Album art (artist.*, fanart.*, whatever)
        utils.GetAlbumArtAsync(window.ID, h, 4, false, false, false);
    }
}
function on_get_album_art_done(metadb, art_id, image, image_path) {
    if (!metadb || !artHandle || metadb.RawPath !== artHandle.RawPath) return;
    if (art_id === 0) artImg = image;
    else if (art_id === 4 && image) hiArtImg = image; // local file wins over net
    updateAccentDyn();
    window.Repaint();
}

// ---------- dynamic accent (dominant colour of the shown art) ----------
function accentFromImage(img) {
    try {
        const scheme = JSON.parse(img.GetColourSchemeJSON(8)); // [{col, freq}]
        let best = 0, bestScore = -1;
        for (const e of scheme) {
            const c = e.col & 0xFFFFFF;
            const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
            const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255;
            const l = (mx + mn) / 2, s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
            const score = e.freq * (0.2 + s) * (l < 0.15 ? 0.25 : l > 0.85 ? 0.4 : 1);
            if (score > bestScore) { bestScore = score; best = c; }
        }
        // lift too-dark accents — they are invisible on the dark theme
        let r = (best >> 16) & 255, g = (best >> 8) & 255, b = best & 255;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum > 0 && lum < 0.3) {
            const t = Math.min(0.6, (0.32 - lum) / (1 - lum));
            r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t;
            best = (r | 0) << 16 | (g | 0) << 8 | (b | 0);
        }
        return best;
    } catch (e) { return 0; }
}
function updateAccentDyn() {
    const img = artImg || hiCaaImg || hiArtImg || radioArtImg || hiBgImg;
    const col = img ? accentFromImage(img) : 0;
    if (col === accentDyn) return;
    accentDyn = col;
    notify('ex3.accentDyn', col);
    window.Repaint();
}

// ---------- home: artist info (wikipedia / musicbrainz / fanart.tv / coverartarchive) ----------
const FANART_KEY = '53c75291d77bef9cc7806e11edd6259d';
const HOME_SIDE_W = sc(180), HOME_ART_MAX = HOME_SIDE_W, BIO_TTL = 30 * 864e5; // bio cache = 30 days

let hiArtist = '', hiTitle = '', hiAlbum = '', hiYear = '', hiGenre = '';
let hiInfo = null, hiState = '';         // '', 'loading', 'ok', 'miss'
let hiSeq = 0;                           // async chain generation guard
let hiBgImg = null, hiArtImg = null, hiCaaImg = null;
let hiBioLines = null, hiBioW = 0, hiBioMax = 0, bioScroll = 0;
let idleLogoImg = null, idleLogoTried = false;      // skin/ex3.png - art placeholder
function idleLogo() {
    if (!idleLogoTried) {
        idleLogoTried = true;
        try { idleLogoImg = gdi.Image(fb.ProfilePath + 'ex3\\ex3.png'); } catch (e) {}
    }
    return idleLogoImg;
}

const HI_IMG_DIR = fb.ProfilePath + 'cache\\img\\';
const HI_CACHE_DIR = fb.ProfilePath + 'cache\\meta\\';
let hiCacheDirOk = false;
function hiEnsureCacheDir() {
    if (hiCacheDirOk) return true;
    try {
        const fso = new ActiveXObject('Scripting.FileSystemObject');
        if (!fso.FolderExists(fb.ProfilePath + 'cache')) fso.CreateFolder(fb.ProfilePath + 'cache');
        if (!fso.FolderExists(HI_CACHE_DIR)) fso.CreateFolder(HI_CACHE_DIR);
        if (!fso.FolderExists(HI_IMG_DIR)) fso.CreateFolder(HI_IMG_DIR);
        hiCacheDirOk = true;
        return true;
    } catch (e) { return false; }
}
// url-keyed image cache: same artist/track art never re-downloads
function imgCachePath(url, tag) {
    let h = 0;
    for (let i = 0; i < url.length; i++) h = (h * 31 + url.charCodeAt(i)) & 0x7fffffff;
    const ext = (/\.([a-z]{3,4})(?:[?#]|$)/i.exec(url) || [0, 'jpg'])[1].toLowerCase();
    return HI_IMG_DIR + tag + '_' + h.toString(36) + '.' + ext;
}
const IMG_CACHE_MAX = 500 * 1024 * 1024; // ~500MB, LRU-pruned by DateLastModified
function imgCachePrune() {
    try {
        const fso = new ActiveXObject('Scripting.FileSystemObject');
        if (!fso.FolderExists(HI_IMG_DIR)) return;
        const files = [];
        let total = 0;
        for (let e = new Enumerator(fso.GetFolder(HI_IMG_DIR).Files); !e.atEnd(); e.moveNext()) {
            const f = e.item();
            files.push({ p: f.Path, d: f.DateLastModified, sz: f.Size });
            total += f.Size;
        }
        if (total <= IMG_CACHE_MAX) return;
        files.sort((a, b) => a.d - b.d);
        let dropped = 0, freed = 0;
        for (const f of files) {
            if (total <= IMG_CACHE_MAX) break;
            try { fso.DeleteFile(f.p, true); total -= f.sz; freed += f.sz; dropped++; } catch (x) {}
        }
        nlog('img', 'cache pruned ' + dropped + ' files, freed ' + Math.round(freed / 1048576) + 'MB');
    } catch (e) {}
}
function hiSafeName(s) { return s.replace(/[\\\/:*?"<>|]/g, '_').slice(0, 80); }
function hiCacheFile(name) { return HI_CACHE_DIR + hiSafeName(name) + '.json'; }

// Local bg convention: fanart.* in the playing track's folder (fb2k has no
// "fanart" artwork type, unlike front/artist which it looks up itself)
function hiTrackDir() {
    try { return fb.TitleFormat('$directory_path(%path%)').Eval(); } catch (e) { return ''; }
}
function hiLocalImg(dir, bases) {
    if (!dir) return null;
    for (const b of bases) for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
        const f = dir + '\\' + b + ext;
        try { if (utils.FileExists(f)) return gdi.Image(f); } catch (e) {}
    }
    return null;
}


function hiMeta(handle) {
    const h = handle || (fb.IsPlaying || fb.IsPaused ? fb.GetNowPlaying() : null);
    // now-playing -> bare Eval(): for streams it returns the LIVE ICY
    // StreamTitle ("Artist - Title"), while EvalWithMetadb only sees the
    // static tags (title = station name). Mid-transition staleness is
    // already handled by skipping on_playback_stop(reason 2).
    const np = h && fb.IsPlaying && fb.GetNowPlaying() &&
        h.Compare(fb.GetNowPlaying());
    const ev = p => ((h && !np) ? fb.TitleFormat(p).EvalWithMetadb(h)
        : fb.TitleFormat(p).Eval()).trim();
    const a = ev('%artist%'), t = ev('%title%');
    let al = ev('%album%');
    if (al === '?') al = ''; // fb2k's missing-tag marker
    const y = (/^\d{4}/.exec(ev('%date%')) || [''])[0];
    let g = ev('%genre%');
    if (g === '?') g = '';
    return { a: a === '?' ? '' : a, t, al, y, g };
}

// called on new track + ICY stream metadata updates
function hiUpdate(handle) {
    const m = hiMeta(handle);
    if (!m.a && m.t.indexOf(' - ') > 0) m.a = m.t.split(' - ')[0].trim(); // unparseable ICY tags
    nlog('hi', 'update a="' + m.a + '" t="' + m.t + '" al="' + m.al + '" (prev a="' + hiArtist + '")');
    if (m.a === hiArtist && m.t === hiTitle && m.al === hiAlbum && m.y === hiYear && m.g === hiGenre) {
        nlog('hi', 'early-return: meta unchanged'); return;
    }
    const artistChanged = m.a !== hiArtist, albumChanged = m.al !== hiAlbum,
        trackChanged = m.t !== hiTitle;
    hiArtist = m.a; hiTitle = m.t; hiAlbum = m.al; hiYear = m.y; hiGenre = m.g;
    if (artistChanged) {
        hiInfo = null; hiState = ''; hiBioLines = null; bioScroll = 0;
        selA = selF = null;
        hiBgImg = hiArtImg = null;
        if (hiArtist) { hiState = 'loading'; hiFetch(hiArtist); }
    }
    // no album tag (radio) -> cover belongs to the track, drop it on change
    if (albumChanged || (!m.al && trackChanged)) hiCaaImg = null;
    // each slot fills independently, every track. Cover (artImg) and artist
    // photo (hiArtImg) come from fb2k's built-in artwork lookup — its file
    // patterns are user-configurable in Preferences → Display → Album art.
    // fb2k has no "fanart" type, so the bg keeps our fanart.* convention
    // plus network sources; an empty slot just retries on the next track.
    if (!hiBgImg) hiBgImg = hiLocalImg(hiTrackDir(), ['fanart']);
    if (!artImg && !hiCaaImg) {
        if (hiAlbum) { hiFetchCaa(); hiFetchDeezerAlbum(m.a, m.al); }
        else if (m.a && m.t) hiFetchDeezerTrack(m.a, m.t);
    }
    updateAccentDyn();
    window.Repaint();
}


// flaky sources (fanart.tv esp.) get 3 attempts, ~1.5s/3s apart —
// previously the only "retry" was pressing stop-play
const CAN_RETRY = typeof setTimeout === 'function';
let tmpImgN = 0; // unique temp-file suffix per download (GDI locks the file it loaded)

// ---- API response cache: url -> {t, j}. Persisted to cache\meta\_api.json,
// 7d TTL, LRU cap 600. Repeat artist/track hits = zero API calls.
let apiCache = null, apiSaveTimer = null;
const API_TTL = 7 * 86400e3, API_MAX = 600;
const API_CACHE_FILE = fb.ProfilePath + 'cache\\meta\\_api.json';
function apiCacheLoad() {
    if (apiCache) return;
    apiCache = {};
    try { if (utils.FileExists(API_CACHE_FILE)) {
        const j = JSON.parse(utils.ReadTextFile(API_CACHE_FILE, 65001));
        if (j && typeof j === 'object') apiCache = j;
    } } catch (e) { apiCache = {}; }
}
function apiCacheSave() {
    if (!hiEnsureCacheDir()) return;
    const keys = Object.keys(apiCache);
    if (keys.length > API_MAX) {
        keys.sort((a, b) => apiCache[a].t - apiCache[b].t)
            .slice(0, keys.length - API_MAX).forEach(k => delete apiCache[k]);
    }
    try { utils.WriteTextFile(API_CACHE_FILE, JSON.stringify(apiCache), false); } catch (e) {}
}
function apiCacheStore(url, j) {
    apiCache[url] = { t: Date.now(), j };
    if (CAN_RETRY) { // debounce writes — saves once after a burst
        if (apiSaveTimer) clearTimeout(apiSaveTimer);
        apiSaveTimer = setTimeout(apiCacheSave, 2000);
    }
}
// ---- DEBUG: log all network traffic to fb2k Console (View -> Console) ----
function netUrl(u) { return String(u).replace(/api_key=[^&]+/ig, 'api_key=***'); }
function nlog(tag, msg) { try { console.log('[' + tag + '] ' + msg); } catch (e) {} }
// musicbrainz rate limit (~1 req/s): serialize mb requests through a
// spacing queue - the skin otherwise fires artist+releasegroup+url-rels
// in parallel per track and everything gets 503-throttled. Retries
// re-enter the queue, so bursts can never overlap. Other hosts pass through.
const mbQ = [];
let mbGate = null;
function httpGetJson(url, cb, attempt, validFn) {
    if (url.indexOf('musicbrainz.org') < 0) return httpGetJsonRaw(url, cb, attempt, validFn);
    mbQ.push([url, cb, attempt, validFn]);
    mbPump();
}
function httpGetJsonThrottled(url, cb, attempt, validFn) { httpGetJson(url, cb, attempt, validFn); }
function mbPump() {
    if (mbGate || !mbQ.length) return;
    if (typeof setTimeout !== 'function') { // no timers - fire directly
        const it = mbQ.shift();
        httpGetJsonRaw(it[0], it[1], it[2], it[3]);
        return;
    }
    const it = mbQ.shift();
    httpGetJsonRaw(it[0], it[1], it[2], it[3]);
    mbGate = setTimeout(() => { mbGate = null; mbPump(); }, 1100);
}
function httpGetJsonRaw(url, cb, attempt, validFn) {
    attempt = attempt || 1;
    if (attempt === 1) {
        apiCacheLoad();
        const hit = apiCache[url];
        if (hit && validFn && !validFn(hit.j)) delete apiCache[url]; // legacy poisoned entry
        else if (hit && Date.now() - hit.t < API_TTL) {
            nlog('json', 'cache HIT ' + netUrl(url)); cb(hit.j); return;
        }
        else if (hit) delete apiCache[url];
    }
    try {
        const xhr = new ActiveXObject('Microsoft.XMLHTTP');
        xhr.open('GET', url, true);
        try { xhr.setRequestHeader('User-Agent', 'ex3-fb2k-skin/1.0 (https://github.com/xthree-mods/fb2k_exThree)'); } catch (e) {}
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            let j = null;
            try { if (xhr.status === 200) j = JSON.parse(xhr.responseText); } catch (e) {}
            nlog('json', 'status=' + xhr.status + ' json=' + (j !== null) + ' try=' + attempt + ' ' + netUrl(url));
            if (j !== null && (!validFn || validFn(j))) apiCacheStore(url, j);
            if (j === null && attempt < 4 && CAN_RETRY) {
                nlog('json', 'retry in ' + 2000 * attempt + 'ms ' + netUrl(url));
                setTimeout(() => httpGetJsonThrottled(url, cb, attempt + 1, validFn), 2000 * attempt);
                return;
            }
            cb(j);
        };
        nlog('json', 'GET try=' + attempt + ' ' + netUrl(url));
        xhr.send();
    } catch (e) {
        nlog('json', 'THROW ' + e.message + ' ' + netUrl(url));
        if (attempt < 4 && CAN_RETRY) setTimeout(() => httpGetJsonThrottled(url, cb, attempt + 1, validFn), 2000 * attempt);
        else cb(null);
    }
}

// image url -> temp file -> GdiBitmap (same path as the radio logo)
function dlImage(url, tag, cb, attempt) {
    attempt = attempt || 1;
    const retry = () => {
        if (attempt < 4 && CAN_RETRY) {
            nlog('img', 'retry in ' + 2000 * attempt + 'ms [' + tag + '] ' + netUrl(url));
            setTimeout(() => dlImage(url, tag, cb, attempt + 1), 2000 * attempt);
        } else { nlog('img', 'GAVE UP [' + tag + '] ' + netUrl(url)); cb(null); }
    };
    const cf = imgCachePath(url, tag);
    try {
        if (hiEnsureCacheDir() && utils.FileExists(cf)) {
            const img = gdi.Image(cf);
            if (img) {
                // LRU touch: rewrite mtime so hot entries survive pruning
                try { const t = new ActiveXObject('ADODB.Stream');
                    t.Open(); t.Type = 1; t.LoadFromFile(cf); t.SaveToFile(cf, 2); t.Close(); } catch (e) {}
                nlog('img', 'cache HIT [' + tag + '] ' + img.Width + 'x' + img.Height + ' ' + netUrl(url));
                cb(img); window.Repaint(); return;
            }
            try { new ActiveXObject('Scripting.FileSystemObject').DeleteFile(cf, true); } catch (e) {} // corrupt entry
        }
    } catch (e) {}
    try {
        const xhr = new ActiveXObject('Microsoft.XMLHTTP');
        xhr.open('GET', url, true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            let img = null, err = '';
            try {
                if (xhr.status === 200) {
                    const stm = new ActiveXObject('ADODB.Stream');
                    stm.Open(); stm.Type = 1;
                    stm.Write(xhr.responseBody);
                    const f = fb.ProfilePath + 'ex3_img_' + tag + '_' + (tmpImgN++);
                    stm.SaveToFile(f, 2);
                    stm.Close();
                    img = gdi.Image(f);
                    if (img && hiEnsureCacheDir())
                        try { new ActiveXObject('Scripting.FileSystemObject').CopyFile(f, cf, true); } catch (e) {}
                }
            } catch (e) { err = e.message; }
            nlog('img', 'status=' + xhr.status + ' img=' + (img ? img.Width + 'x' + img.Height : 'null')
                + (err ? ' err=' + err : '') + ' try=' + attempt + ' [' + tag + '] ' + netUrl(url));
            if (img) { cb(img); window.Repaint(); } else retry();
        };
        nlog('img', 'GET try=' + attempt + ' [' + tag + '] ' + netUrl(url));
        xhr.send();
    } catch (e) { nlog('img', 'THROW ' + e.message + ' ' + netUrl(url)); retry(); }
}

// ---------- artist/title normalization (research: docs/artist-bio-research.md) ----------
// Real-world tags are dirty: multi-artist strings, snake_case, bracket junk.
// Display keeps the raw string; lookups use the normalized form.
function normArtist(raw) {
    let s = (raw || '').replace(/\s+/g, ' ').trim();
    if (!s) return { primary: '', full: '', skip: true };
    if (/^(various artists?|v\.?\s?a\.?|soundtrack|ost)$/i.test(s))
        return { primary: s, full: s, skip: true };
    // snake_case: underscores and no spaces -> Artist_Name becomes Artist Name
    if (s.indexOf('_') >= 0 && s.indexOf(' ') < 0) s = s.replace(/_+/g, ' ').trim();
    // strip ONE trailing bracket group: "Name (Remastered)" -> "Name"
    const stripped = s.replace(/\s*[\(\[][^\)\]]*[\)\]]\s*$/, '').trim();
    if (stripped) s = stripped;
    // multi-artist split — keep the PRIMARY; duos that are one entity
    // (Simon & Garfunkel) recover via the full-string retry on miss.
    // Slash splits when space-touched on either side — AC/DC must survive
    const parts = s.split(/\s+(?:feat\.?|ft\.?|featuring|vs\.?|x|with)\s+|\s*[&,;|]\s*|\s*\/\s+|\s+\/\s*/i);
    const primary = (parts[0] || '').trim();
    return { primary: primary || s, full: s, skip: false };
}
function normTitle(raw) {
    // strip bracketed suffixes for lookups: (Remix), [Radio Edit], (feat. X)...
    let t = (raw || '').replace(/\s*[\(\[][^\)\]]*[\)\]]/g, '').replace(/\s+/g, ' ').trim();
    return t || (raw || '').trim();
}

// ---------- MusicBrainz serial queue — hard 1 req/s policy ----------
const mbQueue = [];
let mbBusy = false;
function mbGet(url, cb, validFn) {
    mbQueue.push([url, cb, validFn]);
    if (!mbBusy) mbNext();
}
function mbNext() {
    const it = mbQueue.shift();
    if (!it) { mbBusy = false; return; }
    mbBusy = true;
    httpGetJson(it[0], function (j) {
        it[1](j);
        if (CAN_RETRY) setTimeout(mbNext, 1100); else mbNext();
    }, 1, it[2]);
}
function mbPick(artists, name) {
    // exact (sort-)name match beats everything; otherwise trust the search
    // score, with a small bonus for Group/Person over other entity types
    if (!artists || !artists.length) return null;
    const norm = function (x) { return (x || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
    const want = norm(name);
    let best = null, bestScore = -1;
    for (let i = 0; i < artists.length; i++) {
        const a = artists[i];
        const exact = norm(a.name) === want || norm(a['sort-name']) === want;
        const sc = (a.score || 0) + (exact ? 100 : 0) +
            (a.type === 'Group' || a.type === 'Person' ? 5 : 0);
        if (sc > bestScore) { bestScore = sc; best = a; }
    }
    return best && bestScore >= 70 ? best : null;
}

function hiFetch(nameRaw) {
    const seq = ++hiSeq;
    const nm = normArtist(nameRaw);
    if (nm.skip) {
        hiStore({ name: nameRaw, bio: '', mbid: '', tags: [], similar: [], img: '', fanart: '', miss: true },
            nameRaw, 'skip', seq);
        return;
    }
    hiFetchChain(nm.primary, nm.full !== nm.primary ? nm.full : '', seq);
}
function hiFetchChain(name, altName, seq) {
    // bio cache keyed by the normalized name; positive 30d, negative (miss) 1d.
    // No version field — wipe the cache dir manually when the format changes
    try {
        const cf = hiCacheFile(name);
        if (utils.FileExists(cf)) {
            const j = JSON.parse(utils.ReadTextFile(cf, 65001));
            if (j && j.cv === 1) {
                const ttl = j.bio ? BIO_TTL : 864e5;
                if (Date.now() - (j.ts || 0) < ttl) { hiApply(j, seq); return; }
            }
        }
    } catch (e) {}
    const info = { name: name, bio: '', mbid: '', tags: [], similar: [], img: '', fanart: '' };
    const finish = function () {
        // retry once with the full multi-artist string when the primary
        // missed completely — some duos are a single entity (Simon & Garfunkel)
        if (!info.bio && !info.mbid && altName) {
            nlog('hi', 'primary missed, retry full: "' + altName + '"');
            hiFetchChain(altName, '', seq); return;
        }
        hiStore(info, name, (info.bio || info.mbid) ? 'mb+wiki' : 'none', seq);
    };
    // Stage 1+2: MusicBrainz search -> pick -> url-rels lookup
    mbGet('https://musicbrainz.org/ws/2/artist/?fmt=json&limit=5&query=artist%3A%22' +
        encodeURIComponent(name.replace(/"/g, '')) + '%22', function (j) {
        const a = mbPick(j && j.artists, name);
        if (a && a.id) {
            info.mbid = a.id;
            nlog('hi', 'mbid=' + a.id + ' (' + (a.name || '') + ')');
        }
        if (!info.mbid) { hiFetchWikiRels(name, info, null, finish); return; }
        mbGet('https://musicbrainz.org/ws/2/artist/' + info.mbid +
            '?inc=url-rels&fmt=json', function (j2) {
            let qid = '', wikiUrl = '';
            const rels = j2 && j2.relations;
            if (rels) for (let i = 0; i < rels.length; i++) {
                const r = rels[i], res = (r.url && r.url.resource) || '';
                const mq = /wikidata\.org\/wiki\/(Q\d+)/.exec(res);
                if (r.type === 'wikidata' && mq) qid = mq[1];
                else if (r.type === 'wikipedia' && !wikiUrl &&
                    /\/\/(\w+)\.wikipedia\.org\/wiki\/[^?#]+/.test(res)) wikiUrl = res;
            }
            hiFetchWikiRels(name, info, { qid: qid, wikiUrl: wikiUrl }, finish);
        }, function (j2) { return !!(j2 && j2.id); });
    }, function (j) { return !!(j && j.artists && j.artists.length); });
}
// Stage 3: curated links first (wikidata sitelinks = correct localization),
// search-based wiki resolution only as the last resort
function hiFetchWikiRels(name, info, rels, done) {
    const finish = function () { if (!info.bio) hiFetchWikiSearch(name, info, done); else done(); };
    if (!rels) { finish(); return; }
    if (rels.qid) {
        const wl = lang === 'en' ? 'enwiki' : lang + 'wiki%7Cenwiki';
        httpGetJson('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json' +
            '&props=sitelinks&ids=' + rels.qid + '&sitefilter=' + wl, function (j) {
            const ent = j && j.entities && j.entities[rels.qid];
            const sl = (ent && ent.sitelinks) || {};
            const hit = sl[lang + 'wiki'] || sl.enwiki;
            if (hit && hit.title) {
                const host = (sl[lang + 'wiki'] ? lang : 'en') + '.wikipedia.org';
                hiWikiExtract(host, hit.title, info, finish);
            } else finish();
        }, 1, function (j) { return !!(j && j.entities); });
        return;
    }
    if (rels.wikiUrl) {
        const m = /\/\/(\w+)\.wikipedia\.org\/wiki\/([^?#]+)/.exec(rels.wikiUrl);
        if (m) { hiWikiExtract(m[1] + '.wikipedia.org', decodeURIComponent(m[2]).replace(/_/g, ' '), info, finish); return; }
    }
    finish();
}
function hiWikiExtract(host, title, info, done) {
    // exact-title fetch — zero ambiguity, no search lottery
    httpGetJson('https://' + host + '/w/api.php?action=query&format=json' +
        '&prop=extracts%7Cpageprops&exintro=1&explaintext=1&redirects=1' +
        '&titles=' + encodeURIComponent(title), function (j) {
        const pages = j && j.query && j.query.pages;
        if (pages) for (const k in pages) {
            const pg = pages[k];
            if (pg.pageprops && pg.pageprops.disambiguation !== undefined) {
                nlog('hi', 'wiki REJECT disambiguation "' + title + '"'); continue;
            }
            const ex = pg.extract;
            if (ex) { info.bio = ex.replace(/\n{3,}/g, '\n\n').trim(); break; }
        }
        nlog('hi', 'wiki extract [' + host + '] ' + (info.bio ? info.bio.length + 'ch' : 'EMPTY') + ' "' + title + '"');
        done();
    }, 1, function (j) { return !!(j && j.query && j.query.pages); });
}
function hiFetchWikiSearch(name, info, done) {
    // last resort: full-text search lottery. Top-3 candidates ranked by search
    // index: pick the first MUSICAL one (wikidata description) so a band
    // sharing its name with a swimsuit/city/film still resolves correctly;
    // an undescribed article is only trusted at rank 1
    httpGetJson('https://' + lang + '.wikipedia.org/w/api.php?action=query&format=json' +
        '&prop=extracts%7Cdescription%7Cpageprops&exintro=1&explaintext=1&redirects=1' +
        '&generator=search&gsrlimit=3&gsrsearch=' + encodeURIComponent(name + ' musician OR band'), function (j2) {
        const pages = j2 && j2.query && j2.query.pages;
        if ((!pages || !Object.keys(pages).length) && lang !== 'en') {
            hiFetchWikiSearchEn(name, info, done); return;
        }
        if (!hiWikiPickSearch(pages, info, name) && lang !== 'en') hiFetchWikiSearchEn(name, info, done);
        else done();
    }, 1, function (j2) { return !!(j2 && j2.query && j2.query.pages); });
}
function hiFetchWikiSearchEn(name, info, done) {
    httpGetJson('https://en.wikipedia.org/w/api.php?action=query&format=json' +
        '&prop=extracts%7Cdescription%7Cpageprops&exintro=1&explaintext=1&redirects=1' +
        '&generator=search&gsrlimit=3&gsrsearch=' + encodeURIComponent(name + ' musician OR band'), function (j2) {
        hiWikiPickSearch(j2 && j2.query && j2.query.pages, info, name);
        done();
    }, 1, function (j2) { return !!(j2 && j2.query && j2.query.pages); });
}
function hiWikiTitleMatch(artistName, pageTitle) {
    // the page must actually be ABOUT the artist: full-text search loves
    // returning random musical articles that merely mention the query words
    // (Indigo -> Sting). Compare alnum-folded, diacriticless, qualifierless
    // forms; exact equality only - containment would mis-resolve distinct
    // acts like Indigo vs Indigo Girls
    function fold(x) {
        return (x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/\s*\(.*$/, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    }
    return fold(artistName) !== '' && fold(artistName) === fold(pageTitle);
}
function hiWikiPickSearch(pages, info, name) {
    // strict when the artist is already MB-resolved: a correct entity without
    // a wiki sitelink means there IS no article - only accept clearly-musical
    // pages. Undescribed rank-1 trust is only for totally unresolved names
    const strict = !!info.mbid;
    const list = pages ? Object.keys(pages).map(function (k) { return pages[k]; }) : [];
    list.sort(function (a, b) { return (a.index || 99) - (b.index || 99); });
    const MUSICAL = /band|musician|singer|rapper|\bdj\b|group|duo|orchestr|composer|vocalist|guitarist|drummer|rock|pop|jazz|metal|punk|hip hop|soul|blues|folk|country|techno|electronic|музык|группа|исполнитель|певец|певица|рок|рэп|диджей/;
    for (let i = 0; i < list.length; i++) {
        const pg = list[i];
        if (!pg.extract) continue;
        if (pg.pageprops && pg.pageprops.disambiguation !== undefined) continue;
        if (!hiWikiTitleMatch(name, pg.title || '')) {
            nlog('hi', 'wiki REJECT title-mismatch "' + pg.title + '" != "' + name + '"'); continue;
        }
        const desc = (pg.description || '').toLowerCase();
        if (MUSICAL.test(desc) || (!strict && !desc && pg === list[0])) {
            info.bio = pg.extract.replace(/\n{3,}/g, '\n\n').trim();
            return true;
        }
    }
    return false;
}
function hiStore(info, name, src, seq) {
    info.src = src; info.ts = Date.now(); info.cv = 1;
    if (!info.bio && !info.mbid) info.miss = true; // negative marker — 1d TTL on read
    if ((info.bio || info.miss) && hiEnsureCacheDir())
        try { utils.WriteTextFile(hiCacheFile(name), JSON.stringify(info), false); } catch (e) {}
    hiApply(info, seq);
}
function hiApply(info, seq) {
    if (seq !== hiSeq) { nlog('hi', 'apply DROPPED stale seq=' + seq + ' != ' + hiSeq); return; }
    hiInfo = info;
    hiState = (info.bio || info.mbid || info.img || info.fanart) ? 'ok' : 'miss';
    nlog('hi', 'apply src=' + (info.src || 'cache') + ' state=' + hiState + ' mbid=' + (info.mbid || '-') +
        ' bio=' + (info.bio || '').length + 'ch fanart=' + (info.fanart ? 'y' : 'n') + ' img=' + (info.img ? 'y' : 'n'));
    hiBioLines = null; bioScroll = 0; selA = selF = null;
    if (info.mbid) hiFetchFanart(info.mbid);
    const ar = hiArtist;
    // image slots are guarded by identity, not hiSeq: a downloaded image
    // stays valid while the artist is unchanged, even if a retry bumped seq
    if (info.fanart && !hiBgImg) dlImage(info.fanart, 'bg',
        img => {
            if (ar !== hiArtist || !img || hiBgImg) {
                nlog('hi', 'bg cb REJECT ar="' + ar + '" now="' + hiArtist + '" img=' + !!img + ' taken=' + !!hiBgImg); return;
            }
            hiBgImg = img; updateAccentDyn();
            nlog('hi', 'bg ASSIGNED ' + img.Width + 'x' + img.Height); window.Repaint();
        });
    if (info.img && !hiArtImg) dlImage(info.img, 'art',
        img => {
            if (ar !== hiArtist || !img || hiArtImg) {
                nlog('hi', 'art cb REJECT ar="' + ar + '" now="' + hiArtist + '" img=' + !!img + ' taken=' + !!hiArtImg); return;
            }
            hiArtImg = img; updateAccentDyn();
            nlog('hi', 'art ASSIGNED ' + img.Width + 'x' + img.Height); window.Repaint();
        });
    if (!hiBgImg) hiFetchDeezer(ar);
    window.Repaint();
}
// deezer serves a grey-silhouette stock image when an artist/album has no
// picture - recognizable by the empty hash in the cdn url (double slash)
function deezerNoPic(u) {
    return /images\/[a-z]+\/\//.test(u) ||
        u.indexOf('d41d8cd98f00b204e9800998ecf8427e') >= 0 || // md5('') = the stock silhouette itself
        u.indexOf('0a2eef8eb72c2284114e95614aadbb8a') >= 0;   // no-photo artist hash, 302s to it
}
function hiFetchDeezer(nameRaw) {
    // Deezer artist photo — free, no key, reliable CDN (fanart.tv is flaky)
    const name = normArtist(nameRaw).primary || nameRaw;
    httpGetJson('https://api.deezer.com/search/artist?q=' + encodeURIComponent(name), j => {
        const a = j && j.data && j.data[0];
        const pic = a && (a.picture_xl || a.picture_big || a.picture_medium || a.picture);
        if (pic && !deezerNoPic(pic)) dlImage(pic, 'bg',
            img => {
            if (name !== hiArtist || !img || hiBgImg) {
                nlog('hi', 'bg cb REJECT name="' + name + '" now="' + hiArtist + '" img=' + !!img + ' taken=' + !!hiBgImg); return;
            }
            hiBgImg = img; updateAccentDyn();
            nlog('hi', 'bg ASSIGNED deezer ' + img.Width + 'x' + img.Height); window.Repaint();
        });
    }, 1, j => !!(j && j.data && j.data.length));
}
function hiFetchFanart(mbid) {
    const ar = hiArtist;
    httpGetJson('https://webservice.fanart.tv/v3/music/' + encodeURIComponent(mbid) +
        '?api_key=' + FANART_KEY, j => {
            if (ar !== hiArtist || !j) return;
            const pick = k => (j[k] && j[k].length ? j[k][0].url : '');
            const bg = pick('artistbackground') || pick('artistthumb') || pick('musicbanner');
            const art = pick('hdmusiclogo') || pick('musiclogo') || pick('artistthumb');
            if (bg && !hiBgImg) dlImage(bg, 'bg',
                img => {
            if (ar !== hiArtist || !img || hiBgImg) {
                nlog('hi', 'bg cb REJECT ar="' + ar + '" now="' + hiArtist + '" img=' + !!img + ' taken=' + !!hiBgImg); return;
            }
            hiBgImg = img; updateAccentDyn();
            nlog('hi', 'bg ASSIGNED ' + img.Width + 'x' + img.Height); window.Repaint();
        });
            if (art && !hiArtImg) dlImage(art, 'art',
                img => {
            if (ar !== hiArtist || !img || hiArtImg) {
                nlog('hi', 'art cb REJECT ar="' + ar + '" now="' + hiArtist + '" img=' + !!img + ' taken=' + !!hiArtImg); return;
            }
            hiArtImg = img; updateAccentDyn();
            nlog('hi', 'art ASSIGNED ' + img.Width + 'x' + img.Height); window.Repaint();
        });
        }, 1, j => !!(j && !j.error &&
            (j.artistbackground || j.artistthumb || j.musicbanner || j.hdmusiclogo || j.musiclogo)));
}
function hiFetchDeezerTrack(arRaw, tiRaw) {
    // streams carry no album tag — search Deezer for the TRACK, its hit
    // carries album.cover_*. Strip a leading "Artist - " from ICY title.
    const ar = normArtist(arRaw).primary || arRaw, ti = normTitle(tiRaw);
    const q = ti.toLowerCase().indexOf(ar.toLowerCase() + ' - ') === 0 ? ti.slice(ar.length + 3) : ti;
    if (!q) return;
    httpGetJson('https://api.deezer.com/search/track?q=' + encodeURIComponent(ar + ' ' + q), j => {
        const list = j && j.data || [];
        let pic = '';
        for (const t of list) {
            const c = t.album && (t.album.cover_xl || t.album.cover_big);
            if (c) { pic = c; break; }
        }
        if (pic && !deezerNoPic(pic)) dlImage(pic, 'caa',
            img => {
                if (ar !== hiArtist || !img || hiCaaImg) {
                    nlog('hi', 'caa(track) cb REJECT ar="' + ar + '" now="' + hiArtist + '" img=' + !!img + ' taken=' + !!hiCaaImg); return;
                }
                hiCaaImg = img; updateAccentDyn();
                nlog('hi', 'caa ASSIGNED deezer-track ' + img.Width + 'x' + img.Height); window.Repaint();
            });
    }, 1, j => !!(j && j.data && j.data.length));
}
function hiFetchDeezerAlbum(arRaw, alRaw) {
    // Deezer album cover — free, no key; races coverartarchive, first wins
    const ar = normArtist(arRaw).primary || arRaw, al = normTitle(alRaw);
    httpGetJson('https://api.deezer.com/search/album?q=' + encodeURIComponent(ar + ' ' + al), j => {
        const list = j && j.data || [];
        let pic = '';
        for (const a of list) { if (a.cover_xl || a.cover_big) { pic = a.cover_xl || a.cover_big; break; } }
        if (pic && !deezerNoPic(pic)) dlImage(pic, 'caa',
            img => {
                if (ar !== hiArtist || al !== hiAlbum || !img || hiCaaImg) {
                    nlog('hi', 'caa cb REJECT ar="' + ar + '/' + al + '" now="' + hiArtist + '/' + hiAlbum + '" img=' + !!img + ' taken=' + !!hiCaaImg); return;
                }
                hiCaaImg = img; updateAccentDyn();
                nlog('hi', 'caa ASSIGNED ' + img.Width + 'x' + img.Height); window.Repaint();
            });
    }, 1, j => !!(j && j.data && j.data.length));
}
function hiFetchCaa() {
    const al = hiAlbum, ar = hiArtist;
    if (!al || !ar) return;
    mbGet('https://musicbrainz.org/ws/2/release-group/?fmt=json&query=' +
        encodeURIComponent('releasegroup:"' + normTitle(al) + '" AND artist:"' + (normArtist(ar).primary || ar) + '"'),
        j => {
            const id = j && j['release-groups'] && j['release-groups'][0] && j['release-groups'][0].id;
            if (!id || ar !== hiArtist || al !== hiAlbum) return;
            dlImage('https://coverartarchive.org/release-group/' + id + '/front-500', 'caa',
                img => {
                if (ar !== hiArtist || al !== hiAlbum || !img || hiCaaImg) {
                    nlog('hi', 'caa cb REJECT ar="' + ar + '/' + al + '" now="' + hiArtist + '/' + hiAlbum + '" img=' + !!img + ' taken=' + !!hiCaaImg); return;
                }
                hiCaaImg = img; updateAccentDyn();
                nlog('hi', 'caa ASSIGNED ' + img.Width + 'x' + img.Height); window.Repaint();
            });
        }, j => !!(j && j['release-groups'] && j['release-groups'].length));
}

// ---------- volume (vertical) ----------
let volDrag = false;
function volRect() {
    const h = window.Height;
    return { x: sc(18), y: h - sc(234), w: sc(14), h: sc(66) };
}
// linear-in-dB taper: every pixel step is the same attenuation, like a
// console fader. 50% = -20dB, travel floor = -40dB, lowest 4% = real mute
const VOL_FLOOR_DB = -40;
function volPosFromDb(db) {
    if (db <= VOL_FLOOR_DB) return 0;
    return 1 + db / -VOL_FLOOR_DB;
}
function volFromY(y) {
    const s = volRect();
    const p = clamp((s.y + s.h - y) / s.h, 0, 1);
    if (p <= 0.04) return -100;
    return VOL_FLOOR_DB * (1 - p);
}

// ---------- options ----------

// ---------- paint ----------
function drawImgBtn(gr, b) {
    const active = BTN_VIEW[b.id] === view;
    if (active) gr.FillSolidRect(b.x, b.y + sc(2), sc(3), b.h - sc(4), accent());
    // hover: accent tile (red for close) + glyph on top
    const hov = b === hoverBtn ? (b.id === 'btnClose' ? CLOSE_HOVER : accent()) : 0;
    if (hov) gr.FillSolidRect(b.x, b.y, b.w, b.h, hov);
    let id = b.imgId;
    if (b.id === 'btnPlay' && fb.IsPlaying && !fb.IsPaused) id = 'btnPause';
    if (b.id === 'btnMute' && fb.Volume <= -100) id = 'btnMute_down';
    if (b.id === 'btnMax' && isMaximized()) id = 'btnRestore';
    const idy = b.id === 'btnMin' ? sc(3) : 0; // min glyph sits low, like real chrome
    drawIcon(gr, id, b.x, b.y + idy, b.w, b.h - idy,
        hov ? contrastOn(hov) : (b.id === 'btnBack' && view === 'home') ? C.track : C.fg,
        (id === 'btnPlay' || id === 'btnPause') ? FICON.play
            : b.id === 'btnBack' ? FICON.back
            : TB_BTNS[b.id] ? FICON.tb : null);
}

function contentRect() {
    const tb = frameStyle ? TITLEBAR_H : 0;
    if (PART === 'main')
        return { x: 0, y: tb, w: window.Width, h: window.Height - tb };
    return { x: RAIL_W + 1, y: TITLE_H + tb, w: window.Width - RAIL_W - 1, h: window.Height - TITLE_H - tb - SEEK_H - 1 };
}

function on_paint(gr) {
    gr.SetTextRenderingHint(5);
    gr.SetInterpolationMode(7);
    const w = window.Width, h = window.Height;

    gr.FillSolidRect(0, 0, w, h, PART === 'rail' ? C.rail : C.bg);
    if (PART === 'full') gr.FillSolidRect(0, TITLE_H, RAIL_W, h - TITLE_H, C.rail);

    if (HAS_MAIN && frameStyle) {
        // custom titlebar: top strip + separator (buttons drawn below)
        const x0 = PART === 'full' ? RAIL_W + 1 : 0;
        gr.FillSolidRect(x0, 0, w - x0, TITLEBAR_H - sc(1), C.bg);
        gr.FillSolidRect(x0, TITLEBAR_H - sc(1), w - x0, sc(1), C.track);
    }

    for (const b of buttons) drawImgBtn(gr, b);

    if (HAS_RAIL) {
        // volume slider (vertical, in rail above mute)
        const vs = volRect();
        gr.FillSolidRect(vs.x + sc(5), vs.y, sc(4), vs.h, C.track);
        const vp = volPosFromDb(fb.Volume);
        const fy = vs.y + vs.h * (1 - vp);
        gr.FillSolidRect(vs.x + sc(5), fy, sc(4), vs.y + vs.h - fy, accent());
    }

    if (HAS_MAIN) {
        const c = contentRect();
        if (view === 'playlist') drawPlaylist(gr, c);
        else if (view === 'radio') drawRadioView(gr, c);
        else if (view === 'eq') drawEq(gr, c);
        else drawHome(gr, c);
    }

    if (HAS_STATUS) {
        // seekbar: flush against main view, same thickness as volume track (4px)
        const sy = h - SEEK_H;
        const len = fb.PlaybackLength;
        const frac = seekDrag && seekPos >= 0
            ? clamp((seekPos - SEEK_X0) / (w - SEEK_X0), 0, 1)
            : (len > 0 ? clamp(fb.PlaybackTime / len, 0, 1) : 0);
        gr.FillSolidRect(SEEK_X0, sy, w - SEEK_X0, sc(4), C.track);
        if (len > 0) gr.FillSolidRect(SEEK_X0, sy, Math.round((w - SEEK_X0) * frac), sc(4), accent());
        // status: elapsed | title (marquee on overflow) | remaining | bitrate chip
        const ry = h - STATUS_H;
        const t1 = fb.TitleFormat('%playback_time%').Eval();
        let ti = fb.IsPlaying || fb.IsPaused
            ? fb.TitleFormat('[%artist% - ]%title%').Eval() : 'stopped';
        const t2 = len > 0 ? fb.TitleFormat('%playback_time_remaining%').Eval() : '';
        const br = fb.TitleFormat('%bitrate% kbps').Eval();
        gr.GdiDrawText(t1, F.ui, C.dim, SEEK_X0 + sc(8), ry + sc(1), sc(40), sc(16), DT_LEFT | DT_SINGLELINE);
        const colX = SEEK_X0 + sc(52), colW = w - SEEK_X0 - sc(170);
        const tw = ti ? gr.CalcTextWidth(ti, F.ui, true) : 0;
        if (tw > colW) {
            const s = ti + '   |   ';
            const fit = Math.floor(colW / (tw / ti.length));
            ti = (s + s + s).substr(marqOff % s.length, fit + 2);
        }
        gr.GdiDrawText(ti, F.ui, C.dim, colX, ry + sc(1), colW, sc(16), DT_LEFT | DT_SINGLELINE);
        gr.GdiDrawText(t2, F.ui, C.dim, w - sc(112), ry + sc(1), sc(38), sc(16), DT_RIGHT | DT_SINGLELINE);
        gr.FillSolidRect(w - sc(68), ry + sc(1), sc(66), STATUS_H - sc(2), C.strip);
        gr.GdiDrawText(br, F.ui, C.fg, w - sc(68), ry + sc(1), sc(66), sc(16), DT_CENTER | DT_SINGLELINE);
    }
}
let marqOff = 0;
if (HAS_STATUS)
    window.SetInterval(() => {
        marqOff++;
        window.RepaintRect(SEEK_X0, window.Height - SEEK_H, window.Width - SEEK_X0, SEEK_H);
    }, 160);
// home-sidebar artist marquee (main panel ticks; status' marqOff is separate)
let sideMarqOff = 0, sideMarqLabel = '';
if (HAS_MAIN)
    window.SetInterval(() => {
        if (view === 'home' && (fb.IsPlaying || fb.IsPaused)) {
            sideMarqOff++;
            const c = contentRect();
            window.RepaintRect(c.x, c.y, HOME_SIDE_W, 150);
        } else if (view === 'home' && !fb.IsPlaying && !fb.IsPaused) {
            const now = Date.now();
            let dirty = false;
            if (aboutPending && now - aboutSince >= 3000) {
                aboutPending = false; dirty = true;
            }
            if (now - aboutTipAt >= ABOUT_ROT_MS) {
                aboutTipAt = now;
                aboutPhrase = (aboutPhrase + 1) % ABOUT_PHRASES.length;
                dirty = true;
            }
            if (dirty) {
                const c = contentRect();
                window.RepaintRect(c.x, c.y, HOME_SIDE_W, c.h);
            }
        }
    }, 160);

// ---------- home about block (sidebar while playback is stopped) ----------
const ABOUT_PHRASES = [ // usage tips, rotated on each stop: {title, desc}
    { t: 'Album art', d: 'Drag the artwork on Home to pan it; the corner handle resizes. Double-click resets.' },
    { t: 'Artist info', d: 'While playing, this sidebar shows the artist bio, album and genre tags (last.fm).' },
    { t: 'Internet Radio', d: 'search stations, browse genres, mark favorites — right in the playlist area.' },
    { t: 'Seek by %', d: 'Seek back/ahead 5% and 10% are bindable commands in Preferences > Keyboard Shortcuts.' },
    { t: 'EQ presets', d: 'Save your curve to slots 1-7 on the Save tab, recall from Load; 7 Fixed factory presets.' },
    { t: 'EQ animation', d: 'Switching presets animates bands to their new positions; Spline mode drags neighbors along.' },
    { t: 'Languages', d: 'UI language follows the OS — the installer writes it to the profile; unsupported languages fall back to English.' },
    { t: 'Playlist', d: 'Click the playlist name to rename; the chevron switches Library/Playlists; middle-click a track for queue and sort.' },
];
const ABOUT_NOTES = [ // rotates with the tip timer — the case for the API fund
    'Enjoying automated metadata & clean UI? Support our API pool to keep global fetching running.',
    'Keep metadata fast. Contributions help cover monthly API service keys (TheAudioDB / Last.fm).',
];
const ABOUT_STAR = 'Give us a star on GitHub';
const GITHUB_URL = 'https://github.com/xthree-mods/fb2k_exThree';
const SUPPORT_URL = 'https://ko-fi.com/xthree'; // donation page, opened in the default browser
function openUrl(url) { // shell-open in the default browser; failure is non-fatal
    try { new ActiveXObject('WScript.Shell').Run(url, 0, false); }
    catch (e) { nlog('openUrl', 'failed to open ' + url + ': ' + e.message); }
}
const ABOUT_ROT_MS = 8000; // tip rotation period while stopped
let aboutWasStopped = false, aboutPhrase = 0, aboutBtnRect = null, aboutBtnHover = false;
let aboutStarRect = null, aboutStarHover = false;
let aboutSince = 0, aboutPending = false; // support block fades in 3s after stop
let aboutTipAt = 0; // last tip rotation

function drawHome(gr, c) {
    const sw = HOME_SIDE_W, mx = c.x + sw, mw = c.w - sw;
    const np = fb.GetNowPlaying();
    const playing = fb.IsPlaying || fb.IsPaused;
    const radioOn = np && radioArtImg &&
        (np.RawPath === radioPlayingUrl || np.RawPath.indexOf(radioPlayingUrl) === 0);
    gr.FillSolidRect(mx, c.y, mw, c.h, RGB(0, 0, 0));
    // center art: embedded cover -> coverartarchive -> artist image -> station
    // logo -> bundled ex3 logo (also serves as the stopped-state art).
    // stopped: skip the chain — stale covers of the last track must not linger
    const art = (playing
        ? artImg || hiCaaImg || hiArtImg || (radioOn ? radioArtImg : null)
        : null) || idleLogo();
    // background: artist fanart (cover-fit), dimmed so the foreground art reads;
    // falls back to the cover itself when the flaky fanart CDNs give nothing —
    // but not to the logo: same picture stretched + centered reads as a bug
    const bg = hiBgImg || (radioOn ? radioArtImg : null) ||
        (art === idleLogo() ? null : art);
    if (bg && playing) {
        const ar = bg.Width / bg.Height;
        let dw = mw, dh = Math.round(mw / ar);
        if (dh < c.h) { dh = c.h; dw = Math.round(c.h * ar); }
        // cover-fit overflows the content rect by design — clip the drawn
        // slice so it can't bleed over the titlebar or the sidebar
        const dx = mx + (mw - dw) / 2, dy = c.y + (c.h - dh) / 2;
        const ix0 = Math.max(dx, mx), iy0 = Math.max(dy, c.y);
        const ix1 = Math.min(dx + dw, mx + mw), iy1 = Math.min(dy + dh, c.y + c.h);
        if (ix1 > ix0 && iy1 > iy0)
            gr.DrawImage(bg, ix0, iy0, ix1 - ix0, iy1 - iy0,
                (ix0 - dx) * bg.Width / dw, (iy0 - dy) * bg.Height / dh,
                (ix1 - ix0) * bg.Width / dw, (iy1 - iy0) * bg.Height / dh);
        gr.FillSolidRect(mx, c.y, mw, c.h, RGBA(0, 0, 0, 170));
    }
    if (art) {
        const ar = art.Width / art.Height;
        // default: centered at HOME_ART_MAX; user layout stored in artPos
        const s = artPos ? clamp(artPos.s, sc(60), Math.min(mw, c.h))
            : Math.max(sc(40), Math.min(Math.min(mw, c.h) * 0.9, HOME_ART_MAX));
        let dw = s, dh = Math.round(s / ar);
        if (dh > s) { dh = s; dw = Math.round(s * ar); }
        const ax = artPos ? clamp(artPos.x, mx, mx + mw - dw) : mx + (mw - dw) / 2;
        const ay = artPos ? clamp(artPos.y, c.y, c.y + c.h - dh) : c.y + (c.h - dh) / 2;
        artRect = { x: ax, y: ay, w: dw, h: dh };
        gr.DrawImage(art, ax, ay, dw, dh, 0, 0, art.Width, art.Height);
    } else {
        artRect = null;
        if (!(bg && playing)) {
            gr.GdiDrawText('ex[3]', F.logo, C.track,
                mx, c.y + c.h / 2 - sc(48), mw, sc(96), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }
    }
    drawHomeSide(gr, c);
}

function drawHomeSide(gr, c) {
    gr.FillSolidRect(c.x, c.y, HOME_SIDE_W, c.h, C.side);
    selLines = [];
    const w = HOME_SIDE_W - sc(20);
    let ty = c.y + sc(4);
    if (!fb.IsPlaying && !fb.IsPaused) { drawHomeAbout(gr, c, w); return; }
    aboutWasStopped = false; aboutBtnRect = aboutStarRect = null;
    const label = hiArtist || 'ex[3]';
    const lf = gr.CalcTextWidth(label, F.big, true) <= w + sc(4) ? F.big
        : (gr.CalcTextWidth(label, F.mid, true) <= w + sc(4) ? F.mid : F.ui);
    // name too long even small -> marquee (a wrapped name reads weird)
    if (lf === F.ui && gr.CalcTextWidth(label, F.ui, true) > w + sc(4)) {
        if (sideMarqLabel !== label) { sideMarqLabel = label; sideMarqOff = 0; }
        const s = label + '   |   ';
        const fit = Math.max(4, Math.floor((w + sc(4)) /
            (gr.CalcTextWidth(s, F.ui, true) / s.length)));
        gr.GdiDrawText((s + s + s).substr(sideMarqOff % s.length, fit + 2),
            F.ui, C.fg, c.x + sc(10), ty, w + sc(4), sc(30),
            DT_LEFT | DT_VCENTER | DT_SINGLELINE);
    } else {
        drawSelText(gr, label, lf, C.fg, c.x + sc(10), ty, w + sc(4), sc(30),
            DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
    }
    ty += sc(36);
    // title / album / tags: measured heights, blocks just push down
    const lineH = sc(17);
    const block = (text, color, maxLines) => {
        if (!text) return;
        const lines = wrapText(gr, text, F.ui, w - sc(6));
        const n = Math.min(lines.length, maxLines);
        for (let i = 0; i < n; i++)
            drawSelText(gr, lines[i] + (i === n - 1 && lines.length > n ? ' \u2026' : ''),
                F.ui, color, c.x + sc(10), ty + i * lineH, w - sc(6), lineH,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
        ty += n * lineH + sc(4);
    };
    block(hiTitle, C.fg, 4);
    // album: single line, marquee on overflow - unbreakable one-word titles
    // (Decksandrumsandrockandroll) just ellipsis-crop when wrapped
    const albText = hiAlbum + (hiYear ? ' (' + hiYear + ')' : '');
    if (albText) {
        if (gr.CalcTextWidth(albText, F.ui, true) > w - sc(6)) {
            const s = albText + '   |   ';
            const fit = Math.max(4, Math.floor((w - sc(6)) /
                (gr.CalcTextWidth(s, F.ui, true) / s.length)));
            gr.GdiDrawText((s + s + s).substr(sideMarqOff % s.length, fit + 2),
                F.ui, C.dim, c.x + sc(10), ty, w - sc(6), lineH,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        } else {
            drawSelText(gr, albText, F.ui, C.dim, c.x + sc(10), ty, w - sc(6), lineH,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
        }
        ty += lineH + sc(4);
    }
    const tags = hiInfo && hiInfo.tags && hiInfo.tags.length
        ? hiInfo.tags.slice(0, 6).join(' \u00b7 ') : hiGenre;
    block(tags, accent(), 5);
    const bio = hiInfo && hiInfo.bio ? hiInfo.bio
        : hiState === 'loading' ? 'loading\u2026'
        : (hiArtist && (hiState === 'ok' || hiState === 'miss') ? 'no bio found\nhelp us improve artist info search' : '');
    if (!hiBioLines) { hiBioW = w; hiBioLines = wrapText(gr, bio, F.ui, w - sc(6)); }
    const rows = Math.max(0, Math.floor((c.y + c.h - ty) / lineH));
    hiBioMax = Math.max(0, hiBioLines.length - rows);
    bioScroll = clamp(bioScroll, 0, hiBioMax);
    for (let i = 0; i < rows && bioScroll + i < hiBioLines.length; i++)
        drawSelText(gr, hiBioLines[bioScroll + i], F.ui, C.dim,
            c.x + sc(10), ty + i * lineH, w - sc(6), lineH, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
    bioBar = hiBioLines.length > rows ? { x: c.x + HOME_SIDE_W - sc(4), y: ty, h: c.y + c.h - ty, rows } : null;
    if (bioBar)
        drawScrollBar(gr, bioBar.x, bioBar.y, bioBar.h, hiBioLines.length, rows, bioScroll);
    if (bio.indexOf('no bio found') === 0) {
        // dead space where the bio would be -> support button
        const btnH = sc(26), bx = c.x + sc(10), by = c.y + c.h - sc(8) - btnH;
        aboutBtnRect = drawCtaBtn(gr, bx, by, w, btnH, '\u2615 Support API Fund', aboutBtnHover);
    }
}

// support/star button painter shared by the stopped-state about block
// and the no-bio-found placeholder in the artist sidebar
function drawCtaBtn(gr, bx, y, w, btnH, label, hov) {
    gr.FillSolidRect(bx, y, w, btnH, hov ? accent() : C.track);
    if (!hov) gr.DrawRect(bx, y, w - sc(1), btnH - sc(1), sc(1), accent());
    gr.GdiDrawText(label, F.ui, hov ? contrastOn(accent()) : C.fg,
        bx, y, w, btnH, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    return { x: bx, y, w, h: btnH };
}

// stopped-state sidebar: rotating tribute phrase + support CTA (replaces artist info)
function drawHomeAbout(gr, c, w) {
    if (!aboutWasStopped) {
        aboutWasStopped = true;
        aboutPhrase = Math.floor(Math.random() * ABOUT_PHRASES.length);
        aboutSince = aboutTipAt = Date.now(); aboutPending = true;
    }
    const tip = ABOUT_PHRASES[aboutPhrase];
    drawSelText(gr, 'ex[3]', F.big, C.fg, c.x + sc(10), c.y + sc(4), w + sc(4), sc(30),
        DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
    wrapText(gr, tip.t + ' — ' + tip.d, F.ui, w).slice(0, 6)
        .forEach((t, i) => drawSelText(gr, t, F.ui, C.dim,
            c.x + sc(10), c.y + sc(40) + i * sc(17), w, sc(17), DT_LEFT | DT_VCENTER | DT_SINGLELINE));
    if (Date.now() - aboutSince < 3000) {
        aboutBtnRect = aboutStarRect = null; return;
    }
    const btnH = sc(26), btnGap = sc(6), bx = c.x + sc(10);
    const by = c.y + c.h - sc(8) - btnH;
    const sy = by - sc(44) - btnGap - btnH;
    wrapText(gr, ABOUT_NOTES[aboutPhrase % ABOUT_NOTES.length], F.ui, w).slice(0, 2)
        .forEach((t, i) => drawSelText(gr, t, F.ui, C.dim,
            c.x + sc(10), by - sc(44) + i * sc(17), w, sc(17), DT_LEFT | DT_VCENTER | DT_SINGLELINE));
    const drawCta = (y, label, hov) => drawCtaBtn(gr, bx, y, w, btnH, label, hov);
    aboutStarRect = drawCta(sy, ABOUT_STAR, aboutStarHover);
    aboutBtnRect = drawCta(by, '☕ Support API Fund', aboutBtnHover);
}

function wrapText(gr, text, font, w) {
    const lines = [];
    for (const para of (text || '').split(/\r?\n/)) {
        let line = '';
        for (const word of para.split(' ')) {
            const t = line ? line + ' ' + word : word;
            if (line && gr.CalcTextWidth(t, font) > w) { lines.push(line); line = word; }
            else line = t;
        }
        lines.push(line);
    }
    return lines;
}

function drawRadioView(gr, c) {
    drawSidebar(gr, c, 'Internet Radio', [
        { input: true, fn: () => { if (rdQuery) { rdGo('search'); dirFetch(null, rdQuery); } } },
        { t: 'Top Stations', fn: () => { rdGo(null); dirFetch(null); } },
        { t: 'Genres', fn: () => { rdGo('genres'); dirFetchGenres(); } },
        { t: 'Favorites', fn: () => rdGo('fav') },
        { t: 'Open URL', fn: () => fb.RunMainMenuCommand('File/Add location...') }
    ]);
    drawRadio(gr, c);
}
function drawPlaylist(gr, c) {
    drawSidebar(gr, c, plSrc === 'lib' ? 'Library' : 'Playlist', [
            { pname: true },
            { btns: [
                { t: 'Load', fn: () => fb.RunMainMenuCommand('File/Load playlist...'), dis: () => plSrc === 'lib' },
                { t: 'Save', fn: () => fb.SavePlaylist(), dis: () => plSrc === 'lib' },
                { t: 'Remove', fn: () => {
                    const idx = plman.ActivePlaylist;
                    if (idx < 0 || plman.PlaylistCount <= 1 || isProtectedPl(idx)) return;
                    plman.RemovePlaylist(idx);
                    const n = plman.PlaylistCount; // advance to the next item
                    if (n > 0) plman.ActivePlaylist = idx < n ? idx : n - 1;
                }, dis: () => plSrc === 'lib' || isProtectedPl(plman.ActivePlaylist) }
            ] },
            { input: true, fn: () => { if (plSrc === 'lib' && rdQuery) libSearch(); } },
            { t: plSrc === 'lib' ? 'Library folders...' : 'Add media', fn: () =>
                plSrc === 'lib' // library = watched folders; open its pref page
                    ? (fb.RunMainMenuCommand('Library/Configure') || fb.ShowPreferences())
                    : fb.AddFiles() },
            { t: 'Remove selected', fn: () => {
                const p = plman.ActivePlaylist;
                if (p < 0 || !plman.GetPlaylistSelectedItems(p).Count) return;
                const loc = plman.GetPlayingItemLocation();
                if (loc.IsValid && loc.PlaylistIndex === p &&
                    plman.IsPlaylistItemSelected(p, loc.PlaylistItemIndex))
                    fb.Stop();
                plman.RemovePlaylistSelection(p);
            }, dis: () => plSrc === 'lib' || plman.ActivePlaylist < 0 ||
                !plman.GetPlaylistSelectedItems(plman.ActivePlaylist).Count },
            { t: plSrc === 'lib' ? 'Rescan' : 'Clear all', fn: () => {
                if (plSrc === 'lib') {
                    fb.RunMainMenuCommand('Library/Rescan');
                    return;
                }
                const p = plman.ActivePlaylist;
                if (p < 0) return;
                const loc = plman.GetPlayingItemLocation();
                if (loc.IsValid && loc.PlaylistIndex === p) fb.Stop();
                plman.ClearPlaylist(p);
            } },
            { t: 'Repeat', segs: [
                { t: 'All', v: 1 },
                { t: 'One', v: 2 },
                { t: 'Shuffle', v: 4 }
            ] }
        ]);
    const lx = c.x + SIDE_W, lw = c.w - SIDE_W;
    if (!libMode) updatePlView();
    // bottom status bar: N items (size) + total time — list height reduced by bar
    const stY = c.y + c.h - sc(20);
    gr.FillSolidRect(lx, stY, lw, sc(1), C.track);
    if (libMode) {
        gr.GdiDrawText(libList.length + ' items' + (libList.length === 500 ? '+' : ''),
            F.ui, C.dim, lx + sc(12), stY, lw / 2, sc(20), DT_LEFT | DT_VCENTER | DT_SINGLELINE);
    } else if (!plHasStream) { // counts/totals are meaningless for stream playlists
        gr.GdiDrawText((plView ? plView.length + '/' : '') + plStats.n + ' items' +
            (plStats.size ? '  (' + plStats.size + ')' : ''),
            F.ui, C.dim, lx + sc(12), stY, lw / 2, sc(20), DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        if (plStats.n)
            gr.GdiDrawText('total: ' + plStats.dur, F.ui, C.dim,
                lx + lw / 2, stY, lw / 2 - sc(12), sc(20), DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    }
    const rows = Math.max(1, Math.floor((c.h - sc(20)) / ROW_H));
    if (libMode) {
        plScroll = clamp(plScroll, 0, Math.max(0, libList.length - rows));
        for (let i = 0; i < rows; i++) {
            const idx = plScroll + i;
            if (idx >= libList.length) break;
            const rowY = c.y + i * ROW_H;
            let bg = (idx % 2) ? C.rowAlt : C.bg;
            const hover = plMouseY >= rowY && plMouseY < rowY + ROW_H;
            if (idx === libSel) bg = C.rowSel;
            if (hover) bg = C.rowHover;
            gr.FillSolidRect(lx, rowY, lw, ROW_H, bg);
            if (idx === libSel) gr.FillSolidRect(lx, rowY, sc(3), ROW_H, accent());
            gr.GdiDrawText(libList[idx].t, F.ui, idx === libSel ? C.fg : C.dim,
                lx + sc(12), rowY, lw - sc(24), ROW_H,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
        }
        if (!libList.length)
            gr.GdiDrawText(rdQuery ? 'nothing found in the library' : 'type to search the library',
                F.ui, C.dim,
                lx, c.y, lw, c.h - sc(20), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        if (libList.length > rows)
            drawScrollBar(gr, lx + lw - sc(4), c.y, c.h - sc(20), libList.length, rows, plScroll);
        return;
    }
    plScroll = clamp(plScroll, 0, Math.max(0, plTotal() - rows));
    const playing = playingIndex();

    for (let i = 0; i < rows; i++) {
        const disp = plScroll + i;
        if (disp >= plTotal()) break;
        const idx = plReal(disp);
        const rowY = c.y + i * ROW_H;
        let bg = (idx % 2) ? C.rowAlt : C.bg;
        const hover = plMouseY >= rowY && plMouseY < rowY + ROW_H;
        const sel = plman.IsPlaylistItemSelected(plman.ActivePlaylist, idx);
        if (sel) bg = C.rowSel;
        if (idx === playing) bg = C.rowPlay;
        if (hover) bg = C.rowHover;
        gr.FillSolidRect(lx, rowY, lw, ROW_H, bg);
        if (sel) gr.FillSolidRect(lx, rowY, sc(3), ROW_H, accent());
        if (idx === playing) gr.FillSolidRect(lx, rowY, sc(3), ROW_H, accent());
        gr.GdiDrawText(plCache[idx].t, F.ui, (idx === playing || sel) ? C.fg : C.dim,
            lx + sc(12), rowY, lw - sc(80), ROW_H, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
        gr.GdiDrawText(plCache[idx].d, F.ui, C.dim,
            lx + lw - sc(70), rowY, sc(60), ROW_H, DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    }
    if (!plCache.length)
        gr.GdiDrawText('playlist is empty - drag files here or use "Add files"',
            F.ui, C.dim, lx, c.y, lw, c.h, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    if (plDragIns >= 0) {
        const ly = c.y + (plDragIns - plScroll) * ROW_H;
        if (ly >= c.y && ly <= c.y + c.h)
            gr.FillSolidRect(lx, ly - 1, lw, sc(2), accent());
    }
    if (plTotal() > rows) // scrollbar, right edge
        drawScrollBar(gr, lx + lw - sc(4), c.y, c.h - sc(20), plTotal(), rows, plScroll);
}
function drawScrollBar(gr, x, y, h, total, rows, scroll) {
    const th = Math.max(sc(16), Math.round(h * rows / total));
    const ty = y + Math.round((h - th) * scroll / (total - rows));
    gr.FillSolidRect(x, y, sc(4), h, C.track);
    gr.FillSolidRect(x, ty, sc(4), th, accent());
}

let sideBtns = [];
function drawCheck(gr, x, y, on) {
    if (on) {
        gr.FillSolidRect(x, y, sc(16), sc(16), accent());
        const w = contrastOn(accent());
        const u = v => Math.round(v * SC);
        gr.DrawLine(x + u(3), y + u(8), x + u(6), y + u(12), sc(2), w);
        gr.DrawLine(x + u(6), y + u(12), x + u(13), y + u(3), sc(2), w);
    } else gr.DrawRect(x, y, sc(16) - 1, sc(16) - 1, 1, C.dim);
}
function drawSidebar(gr, c, label, items) {
    gr.FillSolidRect(c.x, c.y, SIDE_W, c.h, C.side);
    const lf = gr.CalcTextWidth(label, F.big, true) <= SIDE_W - 16 ? F.big
        : (gr.CalcTextWidth(label, F.mid, true) <= SIDE_W - 16 ? F.mid : F.ui);
    gr.GdiDrawText(label, lf, C.fg, c.x + sc(10), c.y + sc(4), SIDE_W - sc(16), sc(30),
        DT_LEFT | DT_VCENTER | DT_SINGLELINE);
    sideBtns = [];
    let oy = c.y + sc(50);
    items.forEach((it, i) => {
        const h = sc(30);
        sideBtns.push({ t: it.t, fn: it.fn, check: it.check, segs: it.segs, btns: it.btns, input: it.input, pname: it.pname, f: it.f, dis: it.dis, y: oy, h, i });
        oy += h + sc(1);
    });
    for (const s of sideBtns) {
        const hov = sideHover === s;
        const sDis = s.dis && s.dis();
        if (hov && !s.segs && !sDis) gr.FillSolidRect(c.x, s.y, SIDE_W, s.h, C.rowHover);
        if (s.btns) { // text buttons in one row, like other sidebar items
            const bw = (SIDE_W - sc(20) - sc(8)) / s.btns.length;
            s.btnXs = []; s.btnWs = [];
            s.btns.forEach((g, gi) => {
                const bx = c.x + sc(10) + gi * (bw + sc(4));
                const hov2 = mX >= bx && mX < bx + bw && mY >= s.y && mY < s.y + sc(30);
                const dis = g.dis && g.dis();
                gr.GdiDrawText(g.t, F.ui, dis ? C.track : (hov2 ? C.fg : C.dim),
                    bx, s.y, bw, sc(30), DT_CENTER | DT_VCENTER | DT_SINGLELINE);
                s.btnXs.push(bx); s.btnWs.push(bw);
            });
        }
        if (!s.input && !s.btns && !s.pname)
            gr.GdiDrawText(s.t, s.f || F.ui, sDis ? C.track : (hov ? C.fg : C.dim), c.x + sc(10), s.y,
                SIDE_W - (s.check !== undefined ? sc(46) : sc(16)), sc(30),
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
        if (s.check !== undefined) drawCheck(gr, c.x + SIDE_W - sc(28), s.y + sc(7), !!s.check());
        if (s.segs) { // segments share the label row, packed by text width
            let lx = c.x + sc(10) + gr.CalcTextWidth(s.t, s.f || F.ui, true) + sc(6);
            s.segXs = []; s.segWs = [];
            s.segs.forEach(g => {
                const gw = gr.CalcTextWidth(g.t, F.ui, true) + sc(12);
                const on = plman.PlaybackOrder === g.v;
                gr.GdiDrawText(g.t, F.ui, on ? accent() : C.dim, lx, s.y + sc(5), gw - sc(3), sc(20),
                    DT_CENTER | DT_VCENTER | DT_SINGLELINE);
                if (on) gr.FillSolidRect(lx + sc(2), s.y + sc(26), gw - sc(7), sc(2), accent());
                s.segXs.push(lx); s.segWs.push(gw);
                lx += gw;
            });
            s.segY = s.y; s.segH = sc(30);
        }
        if (s.input) {
            const bx = c.x, by = s.y + sc(3), bw = SIDE_W, bh = sc(24);
            s.fieldX = bx + sc(6);
            gr.FillRoundRect(bx, by, bw, bh, sc(2), sc(2), C.bg);
            const tx = s.fieldX, tw_ = bw - sc(28);
            drawFieldText(gr, fSearch, rdQuery, tx, by, tw_, bh,
                view !== 'playlist' || !pnFocus, L('radio.find'));
            s.iconX = bx + bw - sc(19);
            drawIcon(gr, 'search', s.iconX, by + sc(4), sc(16), sc(16), rdQuery ? accent() : C.dim, FICON.small);
        }
        if (s.pname) { // editable playlist name; chevron opens the source menu
            const bx = c.x, by = s.y + sc(3), bw = SIDE_W, bh = sc(24);
            s.fieldX = bx + sc(6);
            gr.FillRoundRect(bx, by, bw, bh, sc(2), sc(2), C.bg);
            const nm = plSrc === 'lib' ? 'Library'
                : plman.ActivePlaylist >= 0 ? plman.GetPlaylistName(plman.ActivePlaylist) : '?';
            drawFieldText(gr, fName, pnFocus ? fName.q : nm, s.fieldX, by, bw - sc(30), bh, pnFocus);
            s.iconX = bx + bw - sc(19);
            drawIcon(gr, 'chev', s.iconX, by + sc(4), sc(16), sc(16),
                sideHover === s ? accent() : C.dim, FICON.small);
        }
    }
}
let sideHover = null;

// ---------- net radio: radio-browser.info directory (free community DB) ----------
const DIR_MIN_BR = 128;         // only stations >= this reported bitrate (kbps)
let rdScroll = 0, rdHits = [], rdScrollDrag = false, rdSel = -1;
const rdScrollMap = {};        // per-view scroll memory
function rdGo(g) {
    rdScrollMap[dirGenre === null ? 'top' : dirGenre] = rdScroll;
    dirGenre = g;
    rdSel = -1;
    rdScroll = rdScrollMap[g === null ? 'top' : g] || 0;
    window.Repaint();
}
let dirGenres = null, dirGenresState = ''; // fetched tag list: '', 'loading', 'ok', 'error'
function dirFetchGenres() {
    if (dirGenres || dirGenresState === 'loading') return;
    dirGenresState = 'loading';
    const url = 'https://de1.api.radio-browser.info/json/tags?order=stationcount' +
        '&reverse=true&limit=300&hidebroken=true';
    try {
        const xhr = new ActiveXObject('Microsoft.XMLHTTP');
        xhr.open('GET', url, true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            nlog('tags', 'status=' + xhr.status + ' ' + netUrl(url));
            try {
                const arr = JSON.parse(xhr.responseText);
                dirGenres = (Array.isArray(arr) ? arr : [])
                    .map(t => (t.name || '').trim())
                    .filter(n => n && n.length <= 30)
                    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
                dirGenresState = 'ok';
            } catch (e) { dirGenresState = 'error'; nlog('tags', 'parse THROW ' + e.message); }
            window.Repaint();
        };
        nlog('tags', 'GET ' + netUrl(url));
        xhr.send();
    } catch (e) { dirGenresState = 'error'; nlog('tags', 'THROW ' + e.message); }
}
let dirGenre = null;            // null = top; 'genres' = tag list; tag = stations; 'fav'; 'search'
let rdQuery = '';               // typed name-search query (on_char)
let rdCaret = 0;                // caret position (focus end of a selection)
let rdAnchor = -1;              // selection anchor; -1 or == rdCaret = no selection
let _mtImg = null, _mtGr = null;
function measureText(s, font) {
    if (!_mtImg) { _mtImg = gdi.CreateImage(4, 4); _mtGr = _mtImg.GetGraphics(); }
    return Math.ceil(_mtGr.CalcTextWidth(s, font || F.small));
}
function fldSelRange(f) {
    if (f.anchor < 0 || f.anchor === f.caret) return null;
    return [Math.min(f.anchor, f.caret), Math.max(f.anchor, f.caret)];
}
function fldCaretAtX(f, x, tx) {
    let w = 0;
    for (let i = 0; i < f.q.length; i++) {
        const cw = measureText(f.q[i]);
        if (x < tx + w + cw / 2) return i;
        w += cw;
    }
    return f.q.length;
}
function fldDelSel(f) {
    const r = fldSelRange(f);
    if (!r) return false;
    f.q = f.q.slice(0, r[0]) + f.q.slice(r[1]);
    f.caret = r[0]; f.anchor = -1;
    return true;
}
function fldDel(f, back) {
    if (fldDelSel(f)) return;
    if (back && f.caret > 0) {
        f.q = f.q.slice(0, f.caret - 1) + f.q.slice(f.caret);
        f.caret--;
    } else if (!back && f.caret < f.q.length)
        f.q = f.q.slice(0, f.caret) + f.q.slice(f.caret + 1);
}
function fldIns(f, str) {
    fldDelSel(f);
    f.q = f.q.slice(0, f.caret) + str + f.q.slice(f.caret);
    f.caret += str.length;
}
// shared field body: text with selection highlight + caret (search + pname)
function drawFieldText(gr, f, q, tx, by, tw_, bh, editing, placeholder) {
    const r = editing ? fldSelRange(f) : null;
    if (r) {
        const w0 = gr.CalcTextWidth(f.q.slice(0, r[0]), F.small);
        const w1 = Math.min(gr.CalcTextWidth(f.q.slice(0, r[1]), F.small), tw_);
        gr.FillSolidRect(tx + w0, by + sc(4), w1 - w0, bh - sc(8), accent());
        if (r[0])
            gr.GdiDrawText(f.q.slice(0, r[0]), F.small, C.fg, tx, by, w0 + sc(2), bh,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        gr.GdiDrawText(f.q.slice(r[0], r[1]), F.small, contrastOn(accent()),
            tx + w0, by, tw_ - w0, bh, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        if (r[1] < f.q.length && w1 < tw_)
            gr.GdiDrawText(f.q.slice(r[1]), F.small, C.fg, tx + w1, by, tw_ - w1, bh,
                DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
    } else
        gr.GdiDrawText(q || placeholder || '', F.small, q ? C.fg : C.dim,
            tx, by, tw_, bh, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
    if (editing && f.q) {
        const tw = Math.min(gr.CalcTextWidth(f.q.slice(0, f.caret), F.small), tw_ - sc(4));
        gr.FillSolidRect(tx + tw + 1, by + sc(5), 1, bh - sc(10), accent());
    }
}
let dirList = [], dirState = ''; // '', 'loading', 'ok', 'error'
function dirFetch(tag, name) {
    dirState = 'loading'; dirList = []; window.Repaint();
    let url = 'https://de1.api.radio-browser.info/json/stations/search?order=votes&reverse=true' +
        '&limit=60&hidebroken=true&bitrateMin=' + DIR_MIN_BR;
    if (tag) url += '&tag=' + encodeURIComponent(tag);
    else if (name) url += '&name=' + encodeURIComponent(name);
    try {
        const xhr = new ActiveXObject('Microsoft.XMLHTTP');
        xhr.open('GET', url, true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            nlog('dir', 'status=' + xhr.status + ' ' + netUrl(url));
            try {
                const arr = JSON.parse(xhr.responseText);
                dirList = (Array.isArray(arr) ? arr : [])
                    .filter(s => s.url_resolved)
                    .map(s => ({ n: (s.name || '').trim() || '?',
                                u: s.url_resolved,
                                b: s.bitrate ? s.bitrate + ' kbps' : '',
                                c: (s.countrycode || '').toUpperCase(),
                                i: s.favicon || '' }));
                dirState = 'ok';
            } catch (e) { dirState = 'error'; nlog('dir', 'parse THROW ' + e.message); }
            nlog('dir', 'state=' + dirState + ' n=' + dirList.length);
            window.Repaint();
        };
        nlog('dir', 'GET ' + netUrl(url));
        xhr.send();
    } catch (e) { dirState = 'error'; nlog('dir', 'THROW ' + e.message); window.Repaint(); }
}

// radio station logo → temp file → GdiBitmap, shown in Home while that stream plays
let radioArtImg = null, radioLogoUrl = '', radioPlayingUrl = '';
function fetchLogo(url) {
    if (!url || url === radioLogoUrl) { if (!url) radioArtImg = null; return; }
    radioLogoUrl = url;
    try {
        const xhr = new ActiveXObject('Microsoft.XMLHTTP');
        xhr.open('GET', url, true);
        xhr.onreadystatechange = function () {
            if (xhr.readyState !== 4) return;
            nlog('logo', 'status=' + xhr.status + ' ' + netUrl(url));
            try {
                const stm = new ActiveXObject('ADODB.Stream');
                stm.Open(); stm.Type = 1; // binary
                stm.Write(xhr.responseBody);
                const f = fb.ProfilePath + 'ex3_img_logo_' + (tmpImgN++);
                stm.SaveToFile(f, 2); // overwrite
                stm.Close();
                radioArtImg = gdi.Image(f);
            updateAccentDyn();
            } catch (e) { radioArtImg = null; nlog('logo', 'img THROW ' + e.message); }
            window.Repaint();
        };
        nlog('logo', 'GET ' + netUrl(url));
        xhr.send();
    } catch (e) { radioArtImg = null; nlog('logo', 'THROW ' + e.message); }
}
// ---------- favorites (persisted in profile, not in skin dir) ----------
let favList = null;
function favLoad() {
    if (favList) return;
    favList = [];
    try {
        const f = fb.ProfilePath + 'ex3_favorites.txt';
        if (utils.FileExists(f))
            for (const ln of utils.ReadTextFile(f).split(/\r?\n/)) {
                const s = ln.trim(); if (!s) continue;
                const p = s.split('|');
                if (p.length >= 2)
                    favList.push({ n: p[0], u: p[1], b: p[2] || '', i: p[3] || '' });
            }
    } catch (e) {}
}
function favSave() {
    try {
        utils.WriteTextFile(fb.ProfilePath + 'ex3_favorites.txt',
            favList.map(s => [s.n, s.u, s.b, s.i].join('|')).join('\r\n'));
    } catch (e) {}
}
function isFav(u) { favLoad(); return favList.some(s => s.u === u); }
function favToggle(s) {
    favLoad();
    const i = favList.findIndex(t => t.u === s.u);
    if (i >= 0) favList.splice(i, 1); else favList.push(s);
    favSave(); window.Repaint();
}
let pendingPlay = -1; // playlist awaiting a resolved station URL — play first item on arrival
function playStation(s) {
    const p = plman.ActivePlaylist;
    plman.ClearPlaylist(p);
    pendingPlay = p;
    radioPlayingUrl = s.u;
    fetchLogo(s.i);
    plman.AddLocations(p, [s.u], true); // async: item(s) land later, on_playlist_items_added fires
}

function drawRadio(gr, c) {
    const lx = c.x + SIDE_W, lw = c.w - SIDE_W;
    const rows = Math.max(1, Math.floor(c.h / ROW_H));
    const np = fb.GetNowPlaying();
    const npPath = np ? np.RawPath : '';
    rdHits = [];
    let y = c.y;
    if (dirGenre === 'genres') {
        const gl = dirGenres || [];
        if (!dirGenres) {
            if (dirGenresState === 'error') {
                rdHits.push({ y0: y, y1: y + ROW_H, kind: 'genreretry' });
                gr.GdiDrawText(L('radio.tagsError'), F.ui, accent(), lx + sc(12), y, lw - sc(24), ROW_H,
                    DT_LEFT | DT_VCENTER | DT_SINGLELINE);
            } else {
                gr.GdiDrawText(L('radio.tagsLoading'), F.ui, C.dim, lx + sc(12), y, lw, ROW_H,
                    DT_LEFT | DT_VCENTER | DT_SINGLELINE);
            }
            return;
        }
        rdScroll = clamp(rdScroll, 0, Math.max(0, gl.length - rows));
        for (let i = rdScroll; i < gl.length && i < rdScroll + rows; i++) {
            const ry = y; y += ROW_H;
            rdHits.push({ y0: ry, y1: ry + ROW_H, i, kind: 'genre' });
            const hov = plMouseY >= ry && plMouseY < ry + ROW_H;
            if (hov) gr.FillSolidRect(lx, ry, lw, ROW_H, C.rowHover);
            gr.GdiDrawText(gl[i], F.ui, hov ? C.fg : C.dim,
                lx + sc(12), ry, lw - sc(24), ROW_H, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        }
        if (gl.length > rows) drawScrollBar(gr, lx + lw - sc(4), c.y, c.h, gl.length, rows, rdScroll);
        return;
    }
    if (dirGenre === 'fav') {
        favLoad();
        rdScroll = clamp(rdScroll, 0, Math.max(0, favList.length - rows));
        for (let i = rdScroll; i < favList.length && i < rdScroll + rows; i++)
            y = drawStationRow(gr, favList[i], y, lx, lw, npPath, 'favdir', i);
        if (!favList.length)
            gr.GdiDrawText('no favorites yet - click + on a station', F.ui, C.dim,
                lx, y + sc(8), lw, ROW_H, DT_CENTER | DT_SINGLELINE);
        if (favList.length > rows)
            drawScrollBar(gr, lx + lw - sc(4), c.y, c.h, favList.length, rows, rdScroll);
        return;
    }
    // station list — nav lives on the sidebar now
    if (dirState === 'loading') {
        gr.GdiDrawText('loading...', F.ui, C.dim, lx + sc(12), y, lw, ROW_H,
            DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        return;
    }
    if (dirState === 'error') {
        gr.GdiDrawText('fetch failed - check network', F.ui, C.dim, lx + sc(12), y, lw, ROW_H,
            DT_LEFT | DT_VCENTER | DT_SINGLELINE);
        return;
    }
    rdScroll = clamp(rdScroll, 0, Math.max(0, dirList.length - rows));
    for (let i = rdScroll; i < dirList.length && i < rdScroll + rows; i++)
        y = drawStationRow(gr, dirList[i], y, lx, lw, npPath, 'dir', i);
    if (dirList.length > rows)
        drawScrollBar(gr, lx + lw - sc(4), c.y, c.h, dirList.length, rows, rdScroll);
}
function drawStationRow(gr, s, ry, lx, lw, npPath, kind, i) {
    const fx = lx + lw - sc(26);
    rdHits.push({ y0: ry, y1: ry + ROW_H, i, kind, fx });
    const playing = npPath === s.u;
    const sel = i === rdSel;
    const hov = plMouseY >= ry && plMouseY < ry + ROW_H;
    gr.FillSolidRect(lx, ry, lw, ROW_H, playing ? C.rowPlay : (sel ? C.rowSel : (hov ? C.rowHover : C.bg)));
    if (playing || sel) gr.FillSolidRect(lx, ry, sc(3), ROW_H, accent());
    gr.GdiDrawText(s.n, F.ui, playing ? C.fg : C.dim, lx + sc(12), ry, lw - sc(140), ROW_H,
        DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
    const meta = (s.c ? s.c + '  ' : '') + s.b;
    gr.GdiDrawText(meta, F.small, C.dim, lx + lw - sc(120), ry, sc(90), ROW_H,
        DT_RIGHT | DT_VCENTER | DT_SINGLELINE);
    drawHeart(gr, fx + sc(3), ry + (ROW_H - sc(14)) / 2, sc(14), isFav(s.u) ? accent() : C.dim, isFav(s.u));
    return ry + ROW_H;
}

// ---------- eq ----------
const EQ_BANDS = 18, EQ_MAX = 20;
const EQ_FREQS = ['55', '77', '110', '156', '220', '311', '440', '622', '880',
                  '1.2k', '1.8k', '2.5k', '3.5k', '5k', '7k', '10k', '14k', '20k'];
const DSP_FREQS = [55, 77, 110, 156, 220, 311, 440, 622, 880,
                   1200, 1800, 2500, 3500, 5000, 7000, 10000, 14000, 20000];
let eqVals = (window.GetProperty('ex3.eq', '') || '')
    .split(',').map(Number).filter(v => !isNaN(v));
while (eqVals.length < EQ_BANDS) eqVals.push(0);
let eqDrag = -1;
let eqEnabled = !!window.GetProperty('ex3.eqOn', 1);
let eqSpline = !!window.GetProperty('ex3.spline', 0);
let eqMode = window.GetProperty('ex3.eqMode', 'FIXED'); // LOAD|SAVE|FIXED
if (['LOAD', 'SAVE', 'FIXED'].indexOf(eqMode) < 0) eqMode = 'FIXED';
// FIXED presets — 18-band vectors (slots 1-7), ported from xthree 10-band curves:
//  1 big 3-band hi-fi speakers   2 small 2-band speakers   3 small 1-band speaker
//  4 hi-fi over-ear headphones  5 in-ear headphones        6 movie   7 speech
// starting points only - rooms/ears differ; saved user curves live in Load slots
const EQ_FIXED = [
    [1.6,1.2,0.7,0.3,0.1,0,0,0,0,0.1,0.4,0.7,0.9,1,1,0.8,0.6,0.5],        // big 3-band hi-fi
    [4,3.5,2.8,2,1.3,0.7,0.2,0,0,0.1,0.4,0.7,0.9,1.2,1.4,1.3,1.1,1],      // small 2-band (bookshelf)
    [3.8,3.7,3.2,2.7,2.2,1.7,1.2,1,1,1.3,1.8,2.3,2.8,2.7,2.2,1.7,1.2,1],  // small 1-band (mono driver)
    [1.6,1.3,1.1,0.7,0.2,0,0,0,0,-0.1,-0.4,-0.3,-0.1,0.2,0.4,0.5,0.5,0.5],// headphones hi-fi (over-ear)
    [-0.4,-0.3,-0.1,0,0,0.2,0.4,0.7,0.9,1.1,1.4,1.7,1.9,1.8,1.6,1.3,1.1,1],// headphones in-ear
    [3.8,3.7,3.2,2,0.6,-0.3,-0.8,-0.7,-0.2,0.5,1.7,2.6,3.6,4.3,4.8,5,5,5],// movie
    [-5.2,-4.4,-3.4,-2.4,-1.4,-0.4,0.6,1.6,2.6,3.3,3.8,3.7,3.2,1.7,-0.2,-2,-3.4,-4] // speech (voice bandpass)
];
function eqSlot(i) {
    const s = (window.GetProperty('ex3.eqSlot' + i, '') || '')
        .split(',').map(Number).filter(v => !isNaN(v));
    while (s.length < EQ_BANDS) s.push(0);
    return s.slice(0, EQ_BANDS);
}
function eqSave() { window.SetProperty('ex3.eq', eqVals.join(',')); }
function eqPresetLetter(i) {
    if (eqMode === 'SAVE') {
        window.SetProperty('ex3.eqSlot' + i, eqVals.join(','));
        eqMode = 'LOAD'; window.SetProperty('ex3.eqMode', eqMode);
    } else if (eqMode === 'LOAD') eqPresetMove(eqSlot(i));
    else if (i < EQ_FIXED.length) eqPresetMove(EQ_FIXED[i]);
    window.Repaint();
}

// band geometry: right content zone, base at bottom
function eqArea() {
    const c = contentRect();
    return { x: c.x + SIDE_W, y: c.y, w: c.w - SIDE_W, h: c.h };
}
function eqGeomGet() {
    // WMP-style: thin stacked segments per band, full-width columns right of
    // a dB-scale gutter; slider zone ~38% of view height (>=1/4 even fullscreen)
    const a = eqArea();
    const x0 = a.x + sc(36), right = a.x + a.w - sc(6);
    const pitch = (right - x0) / EQ_BANDS;
    const colW = Math.max(sc(8), pitch * 0.78);
    const colH = Math.round(a.h * 0.40);
    const below = pitch < sc(26) ? sc(52) : sc(26);        // freq labels: 1 or 2 rows
    // block centered, then nudged down ~30% of the label block height - the
    // label rows below pull the visual center lower than the math center
    const segTop = a.y + Math.round((a.h - colH - below) / 2 + below * 0.3);
    return { a, x0, right, pitch, colW, segTop, bottom: segTop + colH, colH };
}
function eqBandAt(x, y) {
    const { x0, pitch, segTop, bottom } = eqGeomGet();
    for (let i = 0; i < EQ_BANDS; i++) {
        const bx = x0 + i * pitch;
        if (x >= bx && x < bx + pitch && y >= segTop - sc(10) && y <= bottom + sc(18)) return i;
    }
    return -1;
}
let eqLabRects = [];                    // freq label hits -> click resets the band
function eqLabelAt(x, y) {
    for (const r of eqLabRects)
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r.i;
    return -1;
}
const SPLINE_W = [0.8, 0.4, 0.135]; // gaussian falloff: neighbors ±1..±3 follow the band
function eqSetFromY(i, y) {
    const { bottom, colH } = eqGeomGet();
    if (colH <= 0) return;
    const nv = Math.round(clamp((bottom - y) / colH * 2 - 1, -1, 1) * EQ_MAX);
    if (!eqSpline) { eqVals[i] = nv; return; }
    const d = nv - eqVals[i];
    eqVals[i] = nv;
    for (let k = 1; k <= SPLINE_W.length; k++)
        for (const j of [i - k, i + k])
            if (j >= 0 && j < EQ_BANDS)
                eqVals[j] = clamp(eqVals[j] + d * SPLINE_W[k - 1], -EQ_MAX, EQ_MAX);
}

// ---------- preset animation (xthree.js algorithm: three-speed approach) ----------
let eqTargets = null, eqAnimTimer = 0, eqRects = [];
let eqBlink = false;
if (HAS_MAIN)
    window.SetInterval(() => {
        eqBlink = !eqBlink;
        if (view === 'eq' && eqMode === 'SAVE') window.Repaint();
    }, 450);

function eqPresetMove(targets) {
    eqTargets = targets.slice(0, EQ_BANDS);
    if (!eqAnimTimer) eqAnimTimer = window.SetInterval(doSliderMove, 51);
}
function doSliderMove() {
    let done = 0;
    for (let j = 0; j < EQ_BANDS; j++) if (sliderMoveStep(eqTargets[j], j)) done++;
    window.Repaint();
    if (done === EQ_BANDS) {
        window.ClearInterval(eqAnimTimer); eqAnimTimer = 0; eqTargets = null;
        eqSave(); eqApply();
    }
}
function sliderMoveStep(tv, j) {
    if (!isFinite(tv)) return true;
    const v = eqVals[j], d = tv - v;
    if (Math.abs(d) > 1) eqVals[j] = v + Math.sign(d);
    else if (Math.abs(d) > 0.1) eqVals[j] = v + Math.sign(d) * 0.1;
    else if (Math.abs(d) > 0.01) eqVals[j] = v + Math.sign(d) * 0.01;
    else { eqVals[j] = tv; return true; }
    return false;
}
function eqAnimBand(i) {
    return !!(eqAnimTimer && eqTargets && Math.abs(eqVals[i] - eqTargets[i]) > 0.005);
}

// ---------- real DSP: built-in 18-band Equalizer ----------
// blob: 18 bytes int8, byte = 20 - gain_dB (flat=0x14, +20=0x00)
const DSP_EQ_GUID = '82AEF845-DCC3-4DA5-9D80-E9A972B2140D';


function eqToDspBands() {
    let v = eqVals.slice(0, EQ_BANDS);
    if (eqSpline) {
        // 2 passes of binomial smoothing [1,2,1]/4 -> [1,4,6,4,1]/16
        for (let p = 0; p < 2; p++) {
            const s = v.slice();
            for (let i = 0; i < EQ_BANDS; i++) {
                const l = i > 0 ? v[i - 1] : v[i];
                const r = i < EQ_BANDS - 1 ? v[i + 1] : v[i];
                s[i] = (l + 2 * v[i] + r) / 4;
            }
            v = s;
        }
    }
    return v.map(v => clamp(v, -EQ_MAX, EQ_MAX));
}
function b64enc(b) {
    const s = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out = '';
    for (let i = 0; i < b.length; i += 3) {
        const n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0);
        out += s[(n >> 18) & 63] + s[(n >> 12) & 63]
             + (i + 1 < b.length ? s[(n >> 6) & 63] : '=')
             + (i + 2 < b.length ? s[n & 63] : '=');
    }
    return out;
}
let dspPresetIdx = {}; // name -> index, to avoid calling GetDSPPresets every time
function dspWriteAndApply(name, gains) {
    try {
        const blob = b64enc(gains.map(g => clamp(Math.round(20 - g), 0, 255)));
        // read the live chain and change only the Equalizer — other DSPs untouched
        let chain = [];
        try { chain = JSON.parse(utils.ReadTextFile(fb.ProfilePath + 'config.fb2k-dsp')); } catch (e) {}
        if (!Array.isArray(chain)) chain = [];
        let found = false;
        for (const d of chain)
            if (d.guid === DSP_EQ_GUID) { d.data = blob; found = true; }
        if (!found)
            chain.push({ data: blob, guid: DSP_EQ_GUID, name: 'Equalizer' });
        utils.WriteTextFile(fb.ProfilePath + 'dsp-presets\\' + name + '.fb2k-dsp',
            JSON.stringify(chain));
        if (dspPresetIdx[name] === undefined) {
            const arr = JSON.parse(fb.GetDSPPresets());
            for (let i = 0; i < arr.length; i++)
                if (arr[i].name === name) dspPresetIdx[name] = i;
        }
        if (dspPresetIdx[name] !== undefined) { fb.SetDSPPreset(dspPresetIdx[name]); return true; }
    } catch (e) {}
    return false;
}
function eqApply() {
    dspWriteAndApply('ex3', eqEnabled ? eqToDspBands() : new Array(18).fill(0));
}
function b64dec(s) {
    const ix = {};
    for (let i = 0; i < 64; i++)
        ix['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[i]] = i;
    const out = [];
    let acc = 0, nb = 0;
    for (const ch of s) {
        if (!(ch in ix)) continue;
        acc = (acc << 6) | ix[ch]; nb += 6;
        if (nb >= 8) { nb -= 8; out.push((acc >> nb) & 255); }
    }
    return out;
}
// pull band values back from the live DSP chain — catches edits made
// in Preferences > DSP Manager (no change callback exists, so we sync
// on entering the EQ view and on focus regain)
function eqSyncFromDsp() {
    let chain;
    try { chain = JSON.parse(utils.ReadTextFile(fb.ProfilePath + 'config.fb2k-dsp')); } catch (e) { return; }
    if (!Array.isArray(chain)) return;
    const d = chain.find(x => x.guid === DSP_EQ_GUID);
    if (!d || !d.data) return;
    const b = b64dec(d.data);
    if (b.length < EQ_BANDS) return;
    const vals = b.slice(0, EQ_BANDS).map(v => 20 - v);
    if (vals.every((v, i) => Math.abs(v - eqVals[i]) < 0.51)) return; // unchanged
    eqVals = vals;
    if (eqAnimTimer) { window.ClearInterval(eqAnimTimer); eqAnimTimer = 0; eqTargets = null; }
    eqSave();
    window.Repaint();
}

// ---------- autolevels (ReplayGain-style loudness leveling via volume) ----------
let autoLvl = !!window.GetProperty('ex3.autolvl', 0);
let avlBase = window.GetProperty('ex3.avlbase', 0);
if (!avlBase) avlBase = fb.Volume; // first run: current volume is the reference
let avlCurGain = 0, avlSetVol = false;
function avlTrackGainDb() {
    const db = parseFloat(fb.TitleFormat('%replaygain_track_gain%').Eval()); // "-3.2 dB" | ''
    return isFinite(db) ? db : -8; // tracks without RG info get a fixed preamp
}
function avlApply() {
    if (!autoLvl || !fb.IsPlaying) return;
    avlCurGain = avlTrackGainDb();
    avlSetVol = true;
    fb.Volume = clamp(avlBase + avlCurGain, -100, 0);
    avlSetVol = false;
}
function avlToggle() {
    autoLvl = !autoLvl;
    window.SetProperty('ex3.autolvl', autoLvl ? 1 : 0);
    if (autoLvl) { avlApply(); return; }
    avlSetVol = true;
    fb.Volume = avlBase; // restore reference level
    avlSetVol = false;
}
function eqBtnAt(x, y) {
    for (const r of eqRects)
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return r;
    return null;
}
function drawEqSide(gr, c) {
    gr.FillSolidRect(c.x, c.y, SIDE_W, c.h, C.side);
    gr.GdiDrawText('Equalizer', F.big, C.fg, c.x + sc(10), c.y + sc(4), SIDE_W - sc(16), sc(30),
        DT_LEFT | DT_VCENTER | DT_SINGLELINE);
    eqRects = [];
    let y = c.y + sc(50);
    const row = (t, fn, check) => {
        eqRects.push({ x: c.x + sc(6), y, w: SIDE_W - sc(12), h: sc(28), fn });
        gr.GdiDrawText(t, F.ui, C.dim, c.x + sc(12), y, SIDE_W - sc(52), sc(28),
            DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
        if (check !== undefined) drawCheck(gr, c.x + SIDE_W - sc(28), y + sc(6), check());
        y += sc(32);
    };
    row('Enabled', () => { eqEnabled = !eqEnabled; window.SetProperty('ex3.eqOn', eqEnabled ? 1 : 0); eqApply(); window.Repaint(); },
        () => eqEnabled);
    row('Reset', () => { eqPresetMove(new Array(EQ_BANDS).fill(0)); window.Repaint(); });
    row('Spline', () => { eqSpline = !eqSpline; window.SetProperty('ex3.spline', eqSpline ? 1 : 0); eqApply(); window.Repaint(); },
        () => eqSpline);
    row('Autolevels', () => { avlToggle(); window.Repaint(); }, () => autoLvl);
    // preset mode tab bar: Fixed | Load | Save
    const modeCol = eqMode === 'LOAD' ? accent() : eqMode === 'SAVE' ? RGB(200, 70, 70) : C.fg;
    const tabs = [['Fixed', 'FIXED'], ['Load', 'LOAD'], ['Save', 'SAVE']];
    const tw = (SIDE_W - sc(12)) / 3;
    for (let i = 0; i < 3; i++) {
        const tx = c.x + sc(6) + i * tw;
        eqRects.push({ x: tx, y, w: tw, h: sc(26),
            fn: () => { eqMode = tabs[i][1]; window.SetProperty('ex3.eqMode', eqMode); window.Repaint(); } });
        const on = eqMode === tabs[i][1];
        gr.GdiDrawText(tabs[i][0], F.small, on ? modeCol : C.dim, tx, y, tw, sc(22),
            DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        if (on) gr.FillSolidRect(tx + sc(2), y + sc(23), tw - sc(4), sc(2), modeCol);
    }
    y += sc(34);
    // slots 1..7 — color depends on mode
    for (let i = 0; i < 7; i++) {
        const r = { x: c.x + sc(8) + i * sc(23), y, w: sc(20), h: sc(24), fn: () => eqPresetLetter(i) };
        eqRects.push(r);
        const col = eqMode === 'FIXED' && i >= EQ_FIXED.length ? RGB(60, 60, 60)
            : eqMode === 'SAVE' ? (eqBlink ? modeCol : C.dim) : modeCol;
        gr.GdiDrawText(String(i + 1), F.ui, col, r.x, r.y, r.w, r.h,
            DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    }
}

function drawEq(gr, c) {
    drawEqSide(gr, c);
    eqLabRects = [];
    const g = eqGeomGet();
    const bandCol = eqEnabled ? accent() : RGB(85, 85, 85);
    const dimCol = RGB(52, 52, 52);
    // integer pitch: a fractional pitch made Math.round(dy) alternate gaps
    // between rows (visible moire); the remainder is split evenly between
    // the +20 and -20 edges so the stack stays centered in the zone
    const ROWS = 20, segPitch = Math.floor(g.colH / ROWS),
          segH = Math.max(2, Math.round(segPitch * 0.55)),
          remPad = Math.floor((segPitch + g.colH - ROWS * segPitch - segH) / 2);
    // dB scale (real fb2k range ±20): hairlines + labels in a slim left
    // gutter - flush-left columns made overlay chips unreadable
    const gw = g.x0 - g.a.x - sc(6);
    gr.FillSolidRect(g.x0, g.segTop, g.right - g.x0, sc(1), RGB(70, 70, 70));
    gr.FillSolidRect(g.x0, g.bottom, g.right - g.x0, sc(1), RGB(70, 70, 70));
    gr.GdiDrawText('+20', F.eq, C.dim, g.a.x, g.segTop - sc(7), gw, sc(14),
        DT_RIGHT | DT_SINGLELINE);
    gr.GdiDrawText('-20', F.eq, C.dim, g.a.x, g.bottom - sc(7), gw, sc(14),
        DT_RIGHT | DT_SINGLELINE);
    gr.GdiDrawText(L('eq.db'), F.eqB, C.dim, g.a.x,
        (g.segTop + g.bottom) / 2 - sc(8), gw, sc(16), DT_RIGHT | DT_SINGLELINE);
    // freq labels: two staggered rows when a single row can't fit the text -
    // every band keeps its label; on very narrow pitch, halve again per row
    const labW = gr.CalcTextWidth('14k', F.eq, true) + sc(8);
    const twoRow = g.pitch < labW, thin = g.pitch * 2 < labW;
    for (let i = 0; i < EQ_BANDS; i++) {
        const cx = g.x0 + i * g.pitch, w = g.colW;
        const level = eqEnabled ? (eqVals[i] + EQ_MAX) / (2 * EQ_MAX) : 0.5;
        const filled = Math.round(level * ROWS);
        for (let r = 0; r < ROWS; r++) {
            const dy = g.bottom - remPad - r * segPitch - segH;
            gr.FillSolidRect(cx, dy, w, segH, r < filled ? bandCol : dimCol);
        }
        if (thin && i % 4 > 1) continue;
        const tw = gr.CalcTextWidth(EQ_FREQS[i], F.eq, true) + sc(4);
        const ry = g.bottom + sc(8) + (twoRow && i % 2 ? sc(14) : 0);
        gr.GdiDrawText(EQ_FREQS[i], F.eq, C.dim,
            cx + g.colW / 2 - tw / 2, ry, tw, sc(14), DT_CENTER | DT_SINGLELINE);
        eqLabRects.push({ x: cx + g.colW / 2 - tw / 2, y: ry, w: tw, h: sc(14), i });
    }
    gr.GdiDrawText(L('eq.hz'), F.eqB, C.dim, g.a.x,
        g.bottom + (twoRow ? sc(44) : sc(30)), g.a.w, sc(16), DT_CENTER | DT_SINGLELINE);
    if (eqSpline && eqEnabled) {
        let px = null, firstY = 0, lastY = 0, firstX = 0, lastX = 0;
        for (let i = 0; i < EQ_BANDS; i++) {
            const cx = g.x0 + i * g.pitch + g.colW / 2;
            const yy = g.bottom - (eqVals[i] + EQ_MAX) / (2 * EQ_MAX) * g.colH;
            if (px) gr.DrawLine(px.x, px.y, cx, yy, sc(3), RGB(255, 255, 255));
            else { firstX = cx; firstY = yy; }
            px = { x: cx, y: yy }; lastX = cx; lastY = yy;
        }
        // continue flat from the zone edges to the first/last band center
        if (firstX > g.x0)
            gr.DrawLine(g.x0, firstY, firstX, firstY, sc(3), RGB(255, 255, 255));
        if (lastX < g.right)
            gr.DrawLine(lastX, lastY, g.right, lastY, sc(3), RGB(255, 255, 255));
    }
}

// ---------- mouse ----------
let seekDrag = false, seekPos = -1;
function inSeek(x, y) { return HAS_STATUS && y >= window.Height - SEEK_H && x >= SEEK_X0; }
function seekTo(x) {
    const len = fb.PlaybackLength;
    if (len > 0)
        fb.PlaybackTime = clamp((x - SEEK_X0) / (window.Width - SEEK_X0), 0, 1) * len;
}
function inVol(x, y) {
    if (!HAS_RAIL) return false;
    const s = volRect();
    const m = sc(6);
    return x >= s.x - m && x <= s.x + s.w + m && y >= s.y - m && y <= s.y + s.h + m;
}
function playlistIndexAt(y) {
    const c = contentRect();
    return plScroll + Math.floor((y - c.y) / ROW_H);
}
function bioScrollTo(y) {
    if (!bioBar) return;
    const total = hiBioLines.length, rows = bioBar.rows;
    const th = Math.max(sc(16), Math.round(bioBar.h * rows / total));
    bioScroll = clamp(Math.round((y - bioBar.y - th / 2) / (bioBar.h - th) * (total - rows)),
        0, Math.max(0, total - rows));
    window.Repaint();
}
function plScrollTo(y) {
    const c = contentRect();
    const bh = c.h - sc(20), rows = Math.max(1, Math.floor(bh / ROW_H)),
        total = libMode ? libList.length : plTotal();
    const th = Math.max(sc(16), Math.round(bh * rows / total));
    plScroll = clamp(Math.round((y - c.y - th / 2) / (bh - th) * (total - rows)),
        0, Math.max(0, total - rows));
    window.Repaint();
}
function rdLen() {
    if (dirGenre === 'genres') return (dirGenres || []).length;
    if (dirGenre === 'fav') return (favList || []).length;
    return dirList.length;
}
function rdScrollTo(y) {
    const c = contentRect();
    const rows = Math.max(1, Math.floor(c.h / ROW_H));
    const total = rdLen();
    const bh = c.h;
    const th = Math.max(sc(16), Math.round(bh * rows / total));
    rdScroll = clamp(Math.round((y - c.y - th / 2) / (bh - th) * (total - rows)),
        0, Math.max(0, total - rows));
    window.Repaint();
}
function sidebarBtnAt(x, y) {
    if (view !== 'playlist' && view !== 'radio') return null;
    const c = contentRect();
    if (x < c.x || x > c.x + SIDE_W) return null;
    for (const s of sideBtns)
        if (y >= s.y && y < s.y + s.h) return s;
    return null;
}

// top window edge of a borderless window: the mod resizes from here
// (SM_CYFRAME-thick strip) — show the matching size cursor; panels at
// the window top only (rail + main), never while maximized
function topEdgeCursor(x, y) {
    if (!frameStyle || !(HAS_MAIN || HAS_RAIL) || y >= sc(4)) return 0;
    // rail never toggles winMaxed itself — ask the mod (state-based since 6e43228)
    try { if (winMaxed || (UIH && UIH.WindowState >= 2)) return 0; } catch (e) {}
    if (HAS_RAIL && x < sc(4)) return 32642;                   // NWSE
    if (HAS_MAIN && x >= window.Width - sc(4)) return 32643;   // NESW
    return 32645;                                              // NS
}
function on_mouse_move(x, y) {
    mX = x; mY = y;
    const b = btnAt(x, y);
    const sb = sidebarBtnAt(x, y);
    const inRect = r => r && view === 'home' &&
        x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    const ah = inRect(aboutBtnRect), sh = inRect(aboutStarRect);
    if (!!ah !== aboutBtnHover || !!sh !== aboutStarHover) {
        aboutBtnHover = !!ah; aboutStarHover = !!sh;
        window.Repaint();
    }
    if (b !== hoverBtn) {
        hoverBtn = b;
        if (g_tip) {
            if (b) { g_tip.Text = tipForBtn(b); g_tip.Activate(); }
            else g_tip.Deactivate();
        }
        window.Repaint();
    }
    if (sb !== sideHover) { sideHover = sb; window.Repaint(); }
    const overArt = view === 'home' && artRect &&
        x >= artRect.x && x < artRect.x + artRect.w &&
        y >= artRect.y && y < artRect.y + artRect.h;
    const onGrip = overArt &&
        x >= artRect.x + artRect.w - sc(18) && y >= artRect.y + artRect.h - sc(18);
    const edge = topEdgeCursor(x, y);
    window.SetCursor(edge ? edge : onGrip ? 32642
        : (sb && (sb.input || sb.pname)) ? (sb.iconX !== undefined && x >= sb.iconX ? 32649 : 32513)
        : (view === 'home' && sideSelLineAt(x, y)) ? 32513
        : (b || sb || ah || overArt ? 32649 : 32512));
    if (seekDrag) {
        seekPos = x;
        window.RepaintRect(0, window.Height - SEEK_H, window.Width, SEEK_H);
    }
    if (volDrag) { fb.Volume = volFromY(y); window.Repaint(); }
    if (!HAS_MAIN) return;
    if (plScrollDrag) plScrollTo(y);
    if (rdScrollDrag) rdScrollTo(y);
    if (fldDrag) {
        fldDrag.caret = fldCaretAtX(fldDrag, x, fldDragX);
        fldDrag.anchor = fldDragAnchor;
        window.Repaint();
    }
    if (selDrag) {
        const p = sideSelPos(x, y);
        if (p) { selF = p; window.Repaint(); }
    }
    if (bioScrollDrag) bioScrollTo(y);
    if (view === 'eq' && eqDrag >= 0) { eqSetFromY(eqDrag, y); window.Repaint(); }
    if (artDrag) {
        const c = contentRect();
        if (artDrag.mode === 'resize')
            artPos.s = clamp(artDrag.s0 + ((x - artDrag.x0) + (y - artDrag.y0)) / 2,
                sc(60), Math.min(c.w - HOME_SIDE_W, c.h));
        else { artPos.x = x - artDrag.dx; artPos.y = y - artDrag.dy; }
        window.Repaint();
    }
    const c = contentRect();
    // radio rows share plMouseY for hover — count both list views
    const inPl = (view === 'playlist' || view === 'radio') &&
        x > c.x + SIDE_W && y >= c.y && y < c.y + c.h;
    if (plDrag >= 0) {
        const dx = x - plDragPt.x, dy = y - plDragPt.y;
        if (dx * dx + dy * dy >= 49 * SC * SC) {
            // >7px: hand off to the OS drag — works inside (via on_drag_*),
            // out to other playlists and to external apps
            const p = plman.ActivePlaylist, sel = plman.GetPlaylistSelectedItems(p);
            plDrag = -1; plDragIns = -1; plDragPt = null;
            window.Repaint();
            const eff = fb.DoDragDrop(0, sel, 3); // copy|move
            // dropped onto our own panel: on_drag_drop did the move itself and
            // reported Effect=0, but DoDragDrop still returns the drag-over effect
            // (2=move) — without the flag we'd delete the just-moved selection
            if (eff === 2 && !plDropHandled) plman.RemovePlaylistSelection(p); // moved out
            plDropHandled = false;
            return;
        }
        if (inPl) {
            const ins = clamp(plScroll + Math.round((y - c.y) / ROW_H), 0, plCache.length);
            if (ins !== plDragIns) { plDragIns = ins; window.Repaint(); }
        }
    }
    const ny = inPl ? y : -1;
    if (ny !== plMouseY) { plMouseY = ny; if (inPl || view === 'playlist' || view === 'radio') window.Repaint(); }
}
function on_mouse_lbtn_down(x, y) {
    if (inSeek(x, y)) { seekDrag = true; seekPos = x; window.RepaintRect(0, window.Height - SEEK_H, window.Width, SEEK_H); return; }
    if (inVol(x, y)) { volDrag = true; fb.Volume = volFromY(y); window.Repaint(); return; }
    if (!HAS_MAIN) return;
    if (view === 'home' && bioBar &&
        x >= bioBar.x - sc(4) && x < bioBar.x + sc(8) && y >= bioBar.y && y < bioBar.y + bioBar.h) {
        bioScrollDrag = true; bioScrollTo(y); return;
    }
    if (view === 'home' && x < contentRect().x + HOME_SIDE_W) {
        const p = sideSelPos(x, y);
        selA = selF = p;         // click on empty sidebar space clears the selection
        selDrag = !!p;
        window.Repaint();
        return;
    }
    if (view === 'home' && artRect &&
        x >= artRect.x && x < artRect.x + artRect.w && y >= artRect.y && y < artRect.y + artRect.h) {
        if (!artPos) artPos = { x: artRect.x, y: artRect.y, s: Math.max(artRect.w, artRect.h) };
        artDrag = x >= artRect.x + artRect.w - sc(18) && y >= artRect.y + artRect.h - sc(18)
            ? { mode: 'resize', s0: artPos.s, x0: x, y0: y }
            : { mode: 'move', dx: x - artRect.x, dy: y - artRect.y };
        return;
    }
    if (view === 'eq') {
        const li = eqLabelAt(x, y);
        if (li >= 0) {                       // freq label click = reset that band
            if (eqAnimTimer) { window.ClearInterval(eqAnimTimer); eqAnimTimer = 0; eqTargets = null; }
            eqVals[li] = 0; eqSave(); eqApply(); window.Repaint(); return;
        }
        const i = eqBandAt(x, y);
        if (i >= 0) {
            if (eqAnimTimer) { window.ClearInterval(eqAnimTimer); eqAnimTimer = 0; eqTargets = null; }
            eqDrag = i; eqSetFromY(i, y); window.Repaint();
        }
    }
    if (view === 'radio' || view === 'playlist') {
        const sb = sidebarBtnAt(x, y);
        if (sb && (sb.input || sb.pname)) {
            if (sb.iconX !== undefined && x >= sb.iconX) {
                if (sb.pname) plSrcMenu(x, y); else if (sb.fn) sb.fn();
            } else {
                const f = sb.pname ? fName : fSearch;
                if (sb.pname) { if (!pnFocus) pnBegin(); if (!pnFocus) return; }
                else if (pnFocus) pnCommit(); // leaving the name field -> apply
                fldDrag = f; fldDragX = sb.fieldX;
                const old = f.caret;
                f.caret = fldDragAnchor = fldCaretAtX(f, x, sb.fieldX);
                if (utils.IsKeyPressed(0x10)) { if (f.anchor < 0) f.anchor = old; }
                else f.anchor = -1;
                window.Repaint();
            }
            return;
        }
        if (pnFocus) pnCommit(); // clicked away from the name field
    }
    if (view === 'radio') {
        const c = contentRect();
        const rrows = Math.max(1, Math.floor(c.h / ROW_H));
        if (rdLen() > rrows && x >= c.x + c.w - sc(8) && y >= c.y && y < c.y + c.h) {
            rdScrollDrag = true; rdScrollTo(y); return;
        }
    }
    if (view === 'playlist') {
        const c = contentRect();
        const rows = Math.max(1, Math.floor((c.h - sc(20)) / ROW_H));
        const plTot = libMode ? libList.length : plTotal();
        if (plTot > rows && x >= c.x + c.w - sc(8) && y >= c.y && y < c.y + c.h - sc(20)) {
            plScrollDrag = true; plScrollTo(y); return;
        }
        if (!libMode && x > c.x + SIDE_W && y >= c.y && y < c.y + c.h) {
            const idx = playlistIndexAt(y);
            if (idx >= 0 && idx < plTotal()) {
                const p = plman.ActivePlaylist, ri = plReal(idx);
                if (!utils.IsKeyPressed(0x11) && !plman.IsPlaylistItemSelected(p, ri)) {
                    plman.ClearPlaylistSelection(p);
                    plman.SetPlaylistSelectionSingle(p, ri, true);
                }
                if (!plView) { plDrag = ri; plDragIns = -1; plDragPt = { x, y }; } // no reorder while filtered
                window.Repaint();
            }
        }
    }
}
function on_mouse_lbtn_up(x, y) {
    const dragFrom = plDrag, dragIns = plDragIns;
    plDrag = -1; plDragIns = -1; plScrollDrag = false;
    const rdWasDrag = rdScrollDrag; rdScrollDrag = false; bioScrollDrag = false;
    fldDrag = null; selDrag = false;
    if (seekDrag) {
        if (seekPos < 0) seekPos = x;
        seekTo(seekPos);
        seekPos = -1;
    }
    if (volDrag) { fb.Volume = volFromY(y); window.Repaint(); }
    seekDrag = false; volDrag = false;
    if (artDrag) {
        artDrag = null;
        try { window.SetProperty('ex3.artpos', JSON.stringify(artPos)); } catch (e) {}
        window.Repaint();
        return;
    }
    if (eqDrag >= 0) {
        eqSetFromY(eqDrag, y);
        eqSave(); eqApply();
        eqDrag = -1; window.Repaint();
    }
    const b = btnAt(x, y);
    if (b) { b.onClick(); return; }
    if (!HAS_MAIN) return;
    const hit = r => r && view === 'home' &&
        x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    if (hit(aboutStarRect)) { openUrl(GITHUB_URL); return; }
    if (hit(aboutBtnRect)) { openUrl(SUPPORT_URL); return; }
    const sb = sidebarBtnAt(x, y);
    if (sb) {
        if (sb.segs) {
            let hit = false;
            for (let i = 0; i < sb.segs.length; i++)
                if (x >= sb.segXs[i] && x < sb.segXs[i] + sb.segWs[i] &&
                    y >= sb.segY && y < sb.segY + sb.segH) {
                    const v = sb.segs[i].v;
                    plman.PlaybackOrder = plman.PlaybackOrder === v ? 0 : v; // toggle off → default
                    hit = true;
                    break;
                }
            if (!hit && x < sb.segXs[0]) { // label click cycles modes round-robin
                const ord = [0].concat(sb.segs.map(g => g.v));
                plman.PlaybackOrder = ord[(ord.indexOf(plman.PlaybackOrder) + 1) % ord.length];
            }
            window.Repaint();
            return;
        }
        if (sb.input || sb.pname) return; // handled in lbtn_down (caret/drag/menu)
        if (sb.btns) {
            for (let i = 0; i < sb.btns.length; i++)
                if (x >= sb.btnXs[i] && x < sb.btnXs[i] + sb.btnWs[i] &&
                    y >= sb.y && y < sb.y + s.h) {
                    const g = sb.btns[i];
                    if (!(g.dis && g.dis())) g.fn();
                    break;
                }
            return;
        }
        if (sb.fn && !(sb.dis && sb.dis())) sb.fn(); return;
    }
    if (view === 'eq') {
        const er = eqBtnAt(x, y);
        if (er) { er.fn(); return; }
    }
    const c = contentRect();
    if (view === 'radio' && x > c.x + SIDE_W && !rdWasDrag) {
        for (const h of rdHits)
            if (y >= h.y0 && y < h.y1 &&
                (h.x0 === undefined || x >= h.x0) &&
                (h.x1 === undefined || x < h.x1)) {
                if (h.kind === 'genres') { rdGo('genres'); dirFetchGenres(); return; }
                if (h.kind === 'fav') { rdGo('fav'); return; }
                if (h.kind === 'top') { rdGo(null); dirFetch(null); return; }
                if (h.kind === 'genreretry') { dirGenresState = ''; rdGo('genres'); dirFetchGenres(); return; }
                if (h.kind === 'genre') {
                    const gl = dirGenres || [];
                    rdGo(gl[h.i]); dirFetch(gl[h.i]); return;
                }
                if (h.kind === 'dir' || h.kind === 'favdir') {
                    const list = h.kind === 'favdir' ? favList : dirList;
                    if (x >= h.fx) { favToggle(list[h.i]); return; }
                    rdSel = h.i; window.Repaint(); return; // dblclick plays
                }
            }
    }
    if (view === 'playlist' && x > c.x + SIDE_W && y >= c.y && y < c.y + c.h) {
        const p = plman.ActivePlaylist;
        if (libMode) {
            const idx = playlistIndexAt(y);
            libSel = (idx >= 0 && idx < libList.length) ? idx : -1;
            window.Repaint(); return;
        }
        if (dragFrom >= 0 && dragIns >= 0 && dragIns !== dragFrom && dragIns !== dragFrom + 1) {
            playlistMoveTo(dragIns);
        } else {
            const idx = playlistIndexAt(y);
            if (idx >= 0 && idx < plTotal()) {
                const ri = plReal(idx);
                if (utils.IsKeyPressed(0x11)) // Ctrl: toggle item
                    plman.SetPlaylistSelectionSingle(p, ri, !plman.IsPlaylistItemSelected(p, ri));
                else {
                    plman.ClearPlaylistSelection(p);
                    plman.SetPlaylistSelectionSingle(p, ri, true);
                }
            } else plman.ClearPlaylistSelection(p); // click on empty area deselects
            window.Repaint();
        }
    }
}
const plSort = {}; // last sort applied per playlist index (cleared by item edits)
function plListMenu(x, y) { // middle click on the list: queue the row + sort
    const c = contentRect();
    if (x < c.x + SIDE_W || y < c.y) return;
    let handle = null;
    const row = plScroll + Math.floor((y - c.y) / ROW_H);
    if (libMode) {
        if (row >= 0 && row < libList.length) handle = libList[row].h;
    } else if (row >= 0 && row < plTotal() && plman.ActivePlaylist >= 0) {
        handle = plman.GetPlaylistItems(plman.ActivePlaylist)[plReal(row)];
    }
    const m = window.CreatePopupMenu();
    if (handle) {
        m.AppendMenuItem(0, 1, 'Add to queue');
        if (plSrc === 'pl') m.AppendMenuSeparator();
    }
    const ap = plman.ActivePlaylist;
    const sortKeys = { 2: 'artist', 3: 'album', 4: 'date' };
    if (plSrc === 'pl' && ap >= 0) {
        m.AppendMenuItem(0, 2, 'Sort by artist');
        m.AppendMenuItem(0, 3, 'Sort by album');
        m.AppendMenuItem(0, 4, 'Sort by date');
        for (const id in sortKeys)
            if (plSort[ap] === sortKeys[id]) m.CheckMenuItem(+id, true);
    } else if (!handle) return;
    const id = m.TrackPopupMenu(x, y);
    if (id === 1) { plman.AddItemToPlaybackQueue(handle); return; }
    const pats = {
        2: '%album artist%|%date%|%album%|%discnumber%|%tracknumber%',
        3: '%album%|%discnumber%|%tracknumber%',
        4: '%date%|%album artist%|%album%|%discnumber%|%tracknumber%'
    };
    if (pats[id]) {
        // on_playlist_items_reordered may fire synchronously inside the call —
        // flag first so the handler knows not to clear the sort mark
        plSortSelf = true;
        if (plman.SortByFormatV2(ap, pats[id])) plSort[ap] = sortKeys[id];
        else plSortSelf = false;
    }
}
let plSortSelf = false;
function on_mouse_mbtn_up(x, y) { // rbtn is eaten by SMP's own panel menu
    if (HAS_MAIN && view === 'playlist' && !(HAS_RAIL && x < RAIL_W)) {
        plListMenu(x, y);
        return;
    }
    if (!HAS_RAIL || x >= RAIL_W) return;
    const m = window.CreatePopupMenu();
    m.AppendMenuItem(0, 1, L('menu.prefs'));
    m.AppendMenuItem(0, 2, L('menu.console'));
    m.AppendMenuItem(0, 5, L('menu.ontop'));
    if (fb.AlwaysOnTop) m.CheckMenuItem(5, true);
    const id = m.TrackPopupMenu(x, y);
    if (id === 1) fb.ShowPreferences();
    else if (id === 2) fb.RunMainMenuCommand('View/Console');
    else if (id === 5) {
        fb.AlwaysOnTop = !fb.AlwaysOnTop;
        window.SetProperty('ex3.ontop', fb.AlwaysOnTop ? 1 : 0);
    }
}
function on_mouse_lbtn_dblclk(x, y) {
    if (!HAS_MAIN) return;
    if (view === 'home' && artRect &&
        x >= artRect.x && x < artRect.x + artRect.w && y >= artRect.y && y < artRect.y + artRect.h) {
        artPos = null; // reset to centered default
        try { window.SetProperty('ex3.artpos', 'null'); } catch (e) {}
        window.Repaint();
        return;
    }
    if (view === 'home' && x < contentRect().x + HOME_SIDE_W) {
        const p = sideSelPos(x, y); // dblclick = select the whole line
        if (p) {
            selA = { li: p.li, ci: 0 };
            selF = { li: p.li, ci: selLines[p.li].text.length };
            window.Repaint();
        }
        return;
    }
    const c = contentRect();
    if (view === 'radio' && x > c.x + SIDE_W) {
        for (const h of rdHits)
            if (y >= h.y0 && y < h.y1 && (h.kind === 'dir' || h.kind === 'favdir')) {
                playStation((h.kind === 'favdir' ? favList : dirList)[h.i]);
                return;
            }
    }
    if (view === 'playlist' && x > c.x + SIDE_W && y >= c.y && y < c.y + c.h) {
        const idx = playlistIndexAt(y);
        if (libMode) {
            if (idx >= 0 && idx < libList.length) libPlay(idx);
        } else if (idx >= 0 && idx < plTotal())
            plman.ExecutePlaylistDefaultAction(plman.ActivePlaylist, plReal(idx));
    }
}
function on_mouse_wheel(steps) {
    // rail (own panel or the strip in full mode): wheel = master volume
    if (PART === 'rail' || (PART === 'full' && mX < RAIL_W)) {
        fb.Volume = clamp(fb.Volume + steps * 2, -100, 0);
        window.Repaint();
        return;
    }
    if (HAS_MAIN && view === 'home') {
        // wheel over the art resizes it, elsewhere scrolls the bio
        const overArt = artRect && mX >= artRect.x && mX < artRect.x + artRect.w &&
            mY >= artRect.y && mY < artRect.y + artRect.h;
        if (overArt) {
            if (!artPos) artPos = { x: artRect.x, y: artRect.y, s: Math.max(artRect.w, artRect.h) };
            const c = contentRect();
            artPos.s = clamp(artPos.s + steps * 20, 60, Math.min(c.w - HOME_SIDE_W, c.h));
        } else {
            bioScroll = clamp(bioScroll - steps * 3, 0, hiBioMax);
            selA = selF = null; // scrolled lines reindex — drop the stale selection
        }
        window.Repaint();
    }
    else if (HAS_MAIN && view === 'radio') {
        const c = contentRect();
        const rows = Math.max(1, Math.floor(c.h / ROW_H));
        rdScroll = clamp(rdScroll - steps * 3, 0, Math.max(0, rdLen() - rows));
        window.Repaint();
    }
    else if (HAS_MAIN && view === 'playlist') {
        const c = contentRect();
        const rows = Math.max(1, Math.floor(c.h / ROW_H));
        plScroll = clamp(plScroll - steps * 3, 0,
            Math.max(0, (libMode ? libList.length : plTotal()) - rows));
        window.Repaint();
    }
}
function on_mouse_leave() { hoverBtn = null; sideHover = null; aboutBtnHover = false; plMouseY = -1; if (g_tip) g_tip.Deactivate(); window.Repaint(); }

// ---------- playlist drag-n-drop ----------
// insert index under cursor, or -1 outside the main content area;
// on the track list it's positional, anywhere else appends at the end
function plDropIns(x, y) {
    if (!HAS_MAIN) return -1;
    const c = contentRect();
    if (x <= c.x || y < c.y || y >= c.y + c.h) return -1;
    if (view === 'playlist' && x > c.x + SIDE_W)
        return plView ? plCache.length // filtered: append, positions don't map
            : clamp(plScroll + Math.round((y - c.y) / ROW_H), 0, plCache.length);
    return plCache.length;
}
function on_drag_enter(action, x, y, mask) { on_drag_over(action, x, y, mask); }
function on_drag_over(action, x, y, mask) {
    const ins = plDropIns(x, y);
    if (ins < 0) {
        action.Effect = 0;
        if (plDragIns !== -1) { plDragIns = -1; window.Repaint(); }
        return;
    }
    if (plDragIns !== ins) { plDragIns = ins; window.Repaint(); }
    action.Effect = (action.Effect & 2) || (action.Effect & 1) || (action.Effect & 4); // move>copy>link
}
function on_drag_leave() {
    if (plDragIns !== -1) { plDragIns = -1; window.Repaint(); }
}
function on_drag_drop(action, x, y, m) {
    const ins = plDropIns(x, y);
    plDragIns = -1;
    if (ins < 0) { action.Effect = 0; window.Repaint(); return; }
    const p = plman.ActivePlaylist;
    if (action.IsInternal) {
        // our own items — handle the reorder ourselves, suppress native drop
        plman.UndoBackup(p);
        if (utils.IsKeyPressed(0x11)) { // Ctrl = copy
            const sel = plman.GetPlaylistSelectedItems(p);
            plman.ClearPlaylistSelection(p);
            plman.InsertPlaylistItems(p, ins, sel, true);
        } else playlistMoveTo(ins);
        plDropHandled = true;
        action.Effect = 0;
    } else {
        // external data (files etc): let fb2k insert at the row under cursor
        action.Playlist = p;
        action.Base = ins;
        action.ToSelect = true;
        if (!fb.IsPlaying && !fb.IsPaused) dropPlayIdx = ins; // stopped -> autoplay first dropped
    }
    window.Repaint();
}
function on_char(code) {
    if (view !== 'radio' && view !== 'playlist') return;
    const f = fld();
    if (code === 8) {
        fldDel(f, true);
        if (view === 'playlist' && libMode && !rdQuery && f === fSearch) {
            if (plSrc === 'lib') { libList = []; libSel = -1; } // cleared field in library
            else libMode = false; // empty field = back to playlist
        }
        window.Repaint(); return;
    }
    if (code === 27) {                                           // esc
        if (pnFocus) { pnFocus = false; window.Repaint(); return; } // cancel rename
        rdQuery = ''; rdCaret = 0; rdAnchor = -1;
        if (view === 'radio' && dirGenre === 'search') { rdGo(null); dirFetch(null); return; }
        if (view === 'playlist') { if (plSrc === 'lib') { libList = []; libSel = -1; } else libMode = false; }
        window.Repaint(); return;
    }
    if (code === 13) {                                           // enter
        if (f === fName) { pnCommit(); window.Repaint(); return; }
        if (!rdQuery) return;
        if (view === 'radio') { rdGo('search'); dirFetch(null, rdQuery); }
        else if (plSrc === 'lib') libSearch(); // playlist filter is live
        return;
    }
    if (code >= 32 && code < 0xD800) { fldIns(f, String.fromCharCode(code)); window.Repaint(); }
}
function on_key_down(vk) {
    if (view === 'home') {
        const ct = utils.IsKeyPressed(0x11);
        if (vk === 65 && ct && selLines.length) { // ctrl+a
            selA = { li: 0, ci: 0 };
            selF = { li: selLines.length - 1, ci: selLines[selLines.length - 1].text.length };
            window.Repaint();
        } else if (vk === 67 && ct) copyToClipboard(selText()); // ctrl+c
        return;
    }
    if (view !== 'radio' && view !== 'playlist') return;
    const f = fld();
    const nav = g => {
        const old = f.caret;
        f.caret = g();
        if (utils.IsKeyPressed(0x10)) { if (f.anchor < 0) f.anchor = old; } // shift = extend
        else f.anchor = -1;
        window.Repaint();
    };
    if (vk === 37) nav(() => Math.max(0, f.caret - 1));                    // left
    else if (vk === 39) nav(() => Math.min(f.q.length, f.caret + 1));      // right
    else if (vk === 36) nav(() => 0);                                      // home
    else if (vk === 35) nav(() => f.q.length);                             // end
    else if (vk === 46) { fldDel(f, false); window.Repaint(); }            // delete
    else if (vk === 65 && utils.IsKeyPressed(0x11)) {                      // ctrl+a
        f.anchor = 0; f.caret = f.q.length; window.Repaint();
    }
    else if (vk === 67 && utils.IsKeyPressed(0x11)) {                      // ctrl+c
        const r = fldSelRange(f);
        if (r) copyToClipboard(f.q.slice(r[0], r[1]));
    }
    else if (vk === 88 && utils.IsKeyPressed(0x11)) {                      // ctrl+x
        const r = fldSelRange(f);
        if (r) { copyToClipboard(f.q.slice(r[0], r[1])); fldDelSel(f); window.Repaint(); }
    }
    else if (vk === 86 && utils.IsKeyPressed(0x11)) {                      // ctrl+v
        const s = clipboardText();
        if (s) {
            fldIns(f, s.replace(/\r?\n/g, ' ')); // single-line field
            window.Repaint();
        }
    }
}

// ---------- callbacks ----------
function on_playback_new_track(handle) {
    avlApply();
    if (HAS_MAIN) {
        requestArt();
        hiUpdate(handle);
        const p = playingIndex();
        const c = contentRect();
        const rows = Math.max(1, Math.floor(c.h / ROW_H));
        if (p >= 0 && (p < plScroll || p >= plScroll + rows)) plScroll = clamp(p - 3, 0, Math.max(0, plTotal() - rows));
    }
    window.Repaint();
}
function on_playback_pause() { window.Repaint(); }
function on_playback_starting() { window.Repaint(); }
function on_playback_stop(reason) {
    // reason 2 = "starting another track": skip — hiUpdate here would eval a
    // mid-transition context, fire hiFetch for the wrong artist, ++hiSeq and
    // kill the new track's in-flight downloads via the seq guard
    if (reason !== 2 && HAS_MAIN) { requestArt(); hiUpdate(); }
    window.Repaint();
}
function on_playback_dynamic_info_track() {
    // ICY tag update mid-stream — re-eval artist/title, repaint status marquee
    if (HAS_MAIN) hiUpdate();
    window.Repaint();
}
function on_playback_dynamic_info() {
    // DEBUG dump: dump all stream tech-info + meta fields to find where the
    // artist actually lands (icy-name vs streamtitle vs meta TITLE)
    try {
        const h = fb.GetNowPlaying();
        if (!h) { nlog('icy', 'no now-playing handle'); return; }
        const fi = h.GetFileInfo();
        if (!fi) { nlog('icy', 'GetFileInfo null'); return; }
        let inf = [], met = [];
        for (let i = 0; i < fi.InfoCount; i++) inf.push(fi.InfoName(i) + '=' + fi.InfoValue(i));
        for (let i = 0; i < fi.MetaCount; i++) {
            const vs = [];
            for (let v = 0; v < fi.MetaValueCount(i); v++) vs.push(fi.MetaValue(i, v));
            met.push(fi.MetaName(i) + '=' + vs.join('; '));
        }
        nlog('icy', 'INFO: ' + inf.join(' | '));
        nlog('icy', 'META: ' + met.join(' | '));
    } catch (e) { nlog('icy', 'dump THROW ' + e.message); }
}
function on_playback_time() {
    if (!HAS_STATUS) return;
    const sy = window.Height - SEEK_H;
    window.RepaintRect(0, sy, window.Width, SEEK_H);
}
function on_volume_change() {
    // user volume changes re-anchor the autolevel reference level
    if (autoLvl && !avlSetVol && fb.IsPlaying) {
        avlBase = clamp(fb.Volume - avlCurGain, -100, 0);
        window.SetProperty('ex3.avlbase', avlBase);
    }
    if (HAS_RAIL) window.Repaint();
}
function on_focus(f) { if (f && HAS_MAIN && view === 'eq') eqSyncFromDsp(); }
function on_playlist_items_added(playlistIndex) {
    delete plSort[playlistIndex];
    if (!HAS_MAIN) return;
    rebuildPlaylist(); window.Repaint();
    if (dropPlayIdx >= 0 && playlistIndex === plman.ActivePlaylist && !fb.IsPlaying) {
        const i = dropPlayIdx; dropPlayIdx = -1;
        if (plman.PlaylistItemCount(playlistIndex) > i)
            plman.ExecutePlaylistDefaultAction(playlistIndex, i);
    } else if (playlistIndex === plman.ActivePlaylist) dropPlayIdx = -1;
    if (playlistIndex === pendingPlay && plman.PlaylistItemCount(playlistIndex) > 0) {
        pendingPlay = -1;
        const n = plman.PlaylistItemCount(playlistIndex);
        if (n > 1) { // station URL expanded to .pls/.m3u entries (dupes/backup streams) — keep first
            const extra = [];
            for (let i = 1; i < n; i++) extra.push(i);
            plman.ClearPlaylistSelection(playlistIndex);
            plman.SetPlaylistSelection(playlistIndex, extra, true);
            plman.RemovePlaylistSelection(playlistIndex);
        }
        plman.ExecutePlaylistDefaultAction(playlistIndex, 0);
    }
}
function on_playlist_items_removed(playlistIndex) {
    delete plSort[playlistIndex];
    if (HAS_MAIN) { rebuildPlaylist(); window.Repaint(); }
}
function on_playlist_items_reordered(playlistIndex) {
    if (plSortSelf) plSortSelf = false; // our own SortByFormatV2 — keep the mark
    else delete plSort[playlistIndex];
    if (HAS_MAIN) { rebuildPlaylist(); window.Repaint(); }
}
function on_playlist_switch() {
    if (plSrc !== 'pl') { plSrc = 'pl'; libMode = false; }
    if (HAS_MAIN) { rebuildPlaylist(); window.Repaint(); }
}
function on_playlists_changed() { if (HAS_MAIN) { rebuildPlaylist(); window.Repaint(); } }
function on_metadb_changed() { if (HAS_MAIN) { rebuildPlaylist(); window.Repaint(); } }
function on_size() { layout(); if (HAS_RAIL) applyCaption(); window.Repaint(); }

// delete stale image temp files from previous sessions (locked ones are
// skipped — they clear on the next start once nothing holds them)
try {
    const _fso = new ActiveXObject('Scripting.FileSystemObject');
    const _fld = _fso.GetFolder(fb.ProfilePath);
    for (let _e = new Enumerator(_fld.Files); !_e.atEnd(); _e.moveNext()) {
        const _n = _e.item().Name;
        if (/^ex3_img_|^ex3_radio_logo/.test(_n)) { try { _fso.DeleteFile(_e.item().Path, true); } catch (_x) {} }
    }
} catch (e) {}

imgCachePrune();

if (HAS_MAIN) { rebuildPlaylist(); requestArt(); eqApply(); hiUpdate(); }
if (HAS_RAIL) layout();
