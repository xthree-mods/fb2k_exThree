#pragma once
#include <type_traits>
#include <optional>
#include <Windows.h>

enum WindowFrameStyle
{
    WindowFrameStyleDefault = 0,
    WindowFrameStyleNoCaption,
    WindowFrameStyleNoBorder,
};

struct WindowState
{
    bool fullscreen = false;
    DWORD style = 0;
    WINDOWPLACEMENT wp = { sizeof(WINDOWPLACEMENT) };
};

namespace Utility
{
template <typename F, typename = std::enable_if_t<std::is_function<typename std::remove_pointer<F>::type>::value>>
bool GetProcAddress(HMODULE h, const char* funcName, F& f)
{
    if (auto ptr = ::GetProcAddress(h, funcName))
    {
        f = reinterpret_cast<F>(ptr);
        return true;
    }

    f = nullptr;
    return false;
}

RECT& ClientToScreen(HWND wnd, RECT& rc);
RECT& ScreenToClient(HWND wnd, RECT& rc);

bool IsCompositionEnabled();
bool IsWindows11OrGreater();
bool EnableWindowShadow(HWND window, bool enable);
uint32_t GetDPI(HWND window);
int32_t GetSystemMetricsForDpi(int32_t index, uint32_t dpi);

// Window state management
void Maximize(HWND wnd, WindowState& state);
void Restore(HWND wnd, WindowState& state);
bool IsMaximized(HWND wnd);
// Strict check: only the real SW_SHOWMAXIMIZED state. The geometric
// work-area match in IsMaximized false-positives on borderless windows
// restored at work-area size, which blocked resize/drag until geometry
// changed. Use this in hit-test/drag gates.
bool IsMaximizedStrict(HWND wnd);
bool IsMinimized(HWND wnd);
void ApplyWindowFrameStyle(HWND wnd, WindowFrameStyle style);

// Fullscreen management
void EnterFullscreen(HWND wnd, WindowState& state);
void ExitFullscreen(HWND wnd, WindowState& state);
bool IsFullscreen(HWND wnd);
} // namespace Utility
