// Reports when another app covers the whole primary monitor (video, game, slideshow).
function createFullscreenWatcher(onChange) {
  let api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });
    api = {
      foreground: user32.func('intptr_t __stdcall GetForegroundWindow()'),
      rect: user32.func('bool __stdcall GetWindowRect(intptr_t hwnd, _Out_ RECT *r)'),
      className: user32.func('int __stdcall GetClassNameW(intptr_t hwnd, _Out_ uint16_t *buf, int max)'),
      metric: user32.func('int __stdcall GetSystemMetrics(int i)')
    };
  } catch (e) {
    console.warn('Fullscreen detection is off:', e.message);
    return { stop() {} };
  }
  const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'XamlExplorerHostIslandWindow', 'Windows.UI.Core.CoreWindow', 'ForegroundStaging']);
  let last = false;
  const check = () => {
    let now = false;
    const h = api.foreground();
    const r = {};
    if (h && api.rect(h, r)) {
      const w = api.metric(0), hgt = api.metric(1);
      if (r.left <= 0 && r.top <= 0 && r.right >= w && r.bottom >= hgt) {
        const buf = new Uint16Array(128);
        const n = api.className(h, buf, 128);
        now = !SHELL.has(String.fromCharCode(...buf.subarray(0, n)));
      }
    }
    // A maximized window also overhangs the screen edges when the taskbar auto-hides, which is fine to treat as fullscreen.
    if (now !== last) { last = now; onChange(now); }
  };
  const timer = setInterval(check, 1000);
  return { stop: () => clearInterval(timer) };
}
module.exports = { createFullscreenWatcher };
