// Watches the window in front: reports fullscreen apps on any monitor, and where a normal window is so the hero can sit on it.
// Only position, style and window class are read, never the title or contents.
const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'XamlExplorerHostIslandWindow', 'Windows.UI.Core.CoreWindow', 'ForegroundStaging']);
let api;
function load() {
  if (api) return api;
  const koffi = require('koffi'), user32 = koffi.load('user32.dll'), shell32 = koffi.load('shell32.dll'), dwm = koffi.load('dwmapi.dll');
  koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
  koffi.struct('MONITORINFO', { cbSize: 'uint32_t', rcMonitor: 'RECT', rcWork: 'RECT', dwFlags: 'uint32_t' });
  return api = {
    size: koffi.sizeof('MONITORINFO'),
    foreground: user32.func('intptr_t __stdcall GetForegroundWindow()'),
    rect: user32.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *r)'),
    className: user32.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ uint16_t *buf, int max)'),
    zoomed: user32.func('bool __stdcall IsZoomed(intptr_t hwnd)'),
    iconic: user32.func('bool __stdcall IsIconic(intptr_t hwnd)'),
    visible: user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)'),
    style: user32.func('long __stdcall GetWindowLongW(intptr_t hwnd, int index)'),
    next: user32.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint32_t cmd)'),
    top: user32.func('intptr_t __stdcall GetTopWindow(intptr_t hwnd)'),
    attribute: dwm.func('long __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32_t attr, _Out_ int *value, uint32_t size)'),
    monitor: user32.func('intptr_t __stdcall MonitorFromWindow(intptr_t hwnd, uint32_t flags)'),
    info: user32.func('bool __stdcall GetMonitorInfoW(intptr_t mon, _Inout_ MONITORINFO *mi)'),
    state: shell32.func('int __stdcall SHQueryUserNotificationState(_Out_ int *state)')
  };
}
function describe(h) {
  const a = load(), r = {}, buf = new Uint16Array(128);
  if (!h || !a.visible(h) || a.iconic(h) || !a.rect(h, r)) return null;
  const n = a.className(h, buf, 128);
  if (SHELL.has(String.fromCharCode(...buf.subarray(0, n)))) return null;
  const mi = { cbSize: a.size, rcMonitor: {}, rcWork: {}, dwFlags: 0 };
  for (const k of ['rcMonitor', 'rcWork']) mi[k] = { left: 0, top: 0, right: 0, bottom: 0 };
  if (!a.info(a.monitor(h, 2), mi)) return null;
  const m = mi.rcMonitor, covers = r.left <= m.left && r.top <= m.top && r.right >= m.right && r.bottom >= m.bottom;
  const zoomed = a.zoomed(h), captioned = (a.style(h, -16) & 0xC00000) === 0xC00000;
  // An ordinary maximized window can also overhang the screen, but it still has a title bar.
  return { rect: r, zoomed, captioned, fullscreen: covers && !(zoomed && captioned) };
}
// Ordinary app windows, front to back. Overlays, tool windows and hidden store apps are left out.
function listWindows(ownHandle) {
  const a = load(), out = [];
  for (let h = Number(a.top(0)), n = 0; h && n < 2000; h = Number(a.next(h, 2)), n++) {
    if (h === ownHandle || !a.visible(h) || (a.style(h, -20) & 0x080000A0)) continue;
    const d = describe(h), cloaked = [0];
    if (!d) continue;
    a.attribute(h, 14, cloaked, 4);
    if (cloaked[0]) continue;
    const width = d.rect.right - d.rect.left, height = d.rect.bottom - d.rect.top;
    if (width < 40 || height < 40) continue;
    out.push({ id: h, x: d.rect.left, y: d.rect.top, width, height, seat: !d.fullscreen && d.captioned && width > 240 && height > 120 });
  }
  return out;
}
function createFullscreenWatcher(onChange, onWindow, ownHandle) {
  try { load(); } catch (e) { console.warn('Fullscreen detection is off:', e.message); return { stop() {} }; }
  let last = false, lastKey = '', game = 0;
  const check = () => {
    try {
      const h = Number(api.foreground()), d = h && h !== ownHandle ? describe(h) : null, st = [0];
      if (d && d.fullscreen) game = h;
      // Keep hiding when focus moves to another screen while the game is still up.
      else if (game) { const g = describe(game); if (!g || !g.fullscreen) game = 0; }
      api.state(st);                                     // 3 = exclusive Direct3D game, 4 = presentation
      const now = !!game || st[0] === 3 || st[0] === 4;
      const spot = d && !d.fullscreen && !d.zoomed ? { id: h, x: d.rect.left, y: d.rect.top, width: d.rect.right - d.rect.left, height: d.rect.bottom - d.rect.top } : null;
      const key = JSON.stringify(spot);
      if (key !== lastKey) { lastKey = key; onWindow(spot); }
      if (now !== last) { last = now; onChange(now); }
    } catch (e) {
      console.warn('Fullscreen check error:', e.message);
      if (last) { last = false; game = 0; onChange(false); }
    }
  };
  check();
  const timer = setInterval(check, 150);
  return { stop: () => clearInterval(timer) };
}
module.exports = { createFullscreenWatcher, describe, listWindows };
