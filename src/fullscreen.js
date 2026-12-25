// Watches the window in front: reports when it covers the whole primary monitor, and where it is so the hero can sit on it.
// Only its position and window class are read, never its title or contents.
function createFullscreenWatcher(onChange, onWindow, ownHandle) {
  let api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    api = {
      foreground: user32.func('intptr_t __stdcall GetForegroundWindow()'),
      rect: user32.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *r)'),
      className: user32.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ uint16_t *buf, int max)'),
      zoomed: user32.func('bool __stdcall IsZoomed(intptr_t hwnd)'),
      metric: user32.func('int __stdcall GetSystemMetrics(int i)')
    };
  } catch (e) {
    console.warn('Fullscreen detection is off:', e.message);
    return { stop() {} };
  }
  const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'XamlExplorerHostIslandWindow', 'Windows.UI.Core.CoreWindow', 'ForegroundStaging']);
  let last = false, lastKey = '';
  const check = () => {
    let now = false, spot = null;
    const h = api.foreground();
    const r = {};
    if (h && Number(h) !== ownHandle && api.rect(h, r)) {
      const w = api.metric(0), hgt = api.metric(1);
      const buf = new Uint16Array(128), n = api.className(h, buf, 128);
      const normal = !SHELL.has(String.fromCharCode(...buf.subarray(0, n)));
      now = normal && r.left <= 0 && r.top <= 0 && r.right >= w && r.bottom >= hgt;
      if (normal && !now && !api.zoomed(h)) spot = { id: Number(h), x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top };
    }
    // A maximized window also overhangs the screen edges when the taskbar auto-hides, which is fine to treat as fullscreen.
    const key = JSON.stringify(spot);
    if (key !== lastKey) { lastKey = key; onWindow(spot); }
    if (now !== last) { last = now; onChange(now); }
  };
  const timer = setInterval(check, 150);
  return { stop: () => clearInterval(timer) };
}
module.exports = { createFullscreenWatcher };
