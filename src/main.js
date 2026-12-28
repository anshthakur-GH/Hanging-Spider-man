const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, screen, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const { createFullscreenWatcher, describe, listWindows } = require('./fullscreen');
const { neighbours, openSpots } = require('./displays');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

const DEFAULTS = { version: 3, size: 98, activity: 'normal', hideInFullscreen: true, quietWhileWorking: true, naps: true, cursorPlay: true, startWithWindows: true };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const logFile = () => path.join(app.getPath('userData'), 'startup.log');
function log(msg) {
  try { fs.appendFileSync(logFile(), `${new Date().toISOString()} ${msg}\n`); } catch { /* ignore */ }
}
process.on('uncaughtException', err => log(`uncaughtException: ${err && err.stack || err}`));
process.on('unhandledRejection', err => log(`unhandledRejection: ${err && err.stack || err}`));
let settings = { ...DEFAULTS };
let displayId = null;                                    // the screen the hero is on
let win, tray, watcher, busyTimer, seatTimer;
let paused = false, hidden = false, fullscreenApp = false;

function loadSettings() {
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    if (!saved.version) { saved.size = { 95: 75, 180: 130 }[saved.size] || 98; saved.version = 2; }   // sizes shrank by about a quarter
    if (saved.version < 3) { saved.startWithWindows = saved.hideInFullscreen = true; saved.version = 3; }
    settings = { ...DEFAULTS, ...saved };
  } catch { /* first run */ }
}
function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (e) { console.error('Could not save settings:', e.message); }
}
function display() { return screen.getAllDisplays().find(d => d.id === displayId) || screen.getPrimaryDisplay(); }
function applyStartup() {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.startWithWindows, path: process.execPath, name: 'Dusk Weaver' });
}
function pushState() {
  const d = display(), inset = d.bounds.y + d.bounds.height - d.workArea.y - d.workArea.height;   // taskbar height
  if (win && !win.isDestroyed()) win.webContents.send('state', { size: settings.size, activity: settings.activity, naps: settings.naps, cursor: settings.cursorPlay, paused, inset, sides: neighbours(screen.getAllDisplays(), d) });
}
function applyVisibility() {
  if (!win || win.isDestroyed()) return;
  const show = !hidden && !(fullscreenApp && settings.hideInFullscreen);
  if (show) {
    if (!win.isVisible()) win.showInactive();
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(true, { forward: true });
  } else if (win.isVisible()) {
    win.hide();
  }
}
function fitToDisplay() {
  const d = display(), b = d.bounds; displayId = d.id;
  if (!b || b.width < 100 || b.height < 100) return;
  // One pixel short, so Windows does not mistake the overlay for a fullscreen app.
  const to = { x: b.x, y: b.y, width: b.width, height: b.height - 1 };
  win.setBounds(to); win.setBounds(to);                  // the second call corrects the size when the screens use different scaling
  pushState();
}

function createWindow() {
  win = new BrowserWindow({
    transparent: true, frame: false, resizable: false, movable: false, focusable: false,
    skipTaskbar: true, hasShadow: false, show: false, alwaysOnTop: true, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: true }
  });
  fitToDisplay();
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('render-process-gone', (_e, details) => { log(`render-process-gone: ${details && details.reason}`); setTimeout(() => { if (win && !win.isDestroyed()) win.reload(); }, 500); });
  win.webContents.on('did-fail-load', (_e, code, desc) => { log(`did-fail-load: ${code} ${desc}`); setTimeout(() => { if (win && !win.isDestroyed()) win.loadFile(path.join(__dirname, 'renderer', 'index.html')); }, 1500); });
  win.webContents.on('did-finish-load', () => { fitToDisplay(); pushState(); applyVisibility(); log(`loaded visible=${win.isVisible()} fullscreen=${fullscreenApp}`); });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

function buildMenu() {
  const radio = (label, key, value) => ({
    label, type: 'radio', checked: settings[key] === value,
    click: () => { settings[key] = value; saveSettings(); pushState(); }
  });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Pause', type: 'checkbox', checked: paused, click: i => { paused = i.checked; pushState(); } },
    { label: 'Hide', type: 'checkbox', checked: hidden, click: i => { hidden = i.checked; applyVisibility(); } },
    { label: 'Sit on an app', click: () => win.webContents.send('action', 'app') },
    { label: 'Move around', click: () => win.webContents.send('action', 'roam') },
    { label: 'Focus timer', submenu: [['25 minutes', 25], ['50 minutes', 50], ['Stop', 0]].map(([label, m]) => ({ label, click: () => win.webContents.send('action', 'focus:' + m) })) },
    { label: 'Nap now', click: () => win.webContents.send('action', 'nap') },
    { label: 'Swing across now', click: () => win.webContents.send('action', 'swing') },
    { label: 'Rest now', submenu: [['Hang by the legs, left side', 'sideL'], ['Hang by the legs, right side', 'sideR'], ['Climb the side of the screen', 'wall'], ['From the top of the screen', 'knees'], ['On the window in front', 'window']].map(([label, a]) => ({ label, click: () => win.webContents.send('action', a) })) },
    { label: 'Make a gesture', click: () => win.webContents.send('action', 'gesture') },
    { label: 'Throw a silk line', click: () => win.webContents.send('action', 'throw') },
    { label: 'Miss a shot and fall', click: () => win.webContents.send('action', 'fall') },
    { label: 'Drop down the strand', click: () => win.webContents.send('action', 'dive') },
    { label: 'Go to the other screen', enabled: screen.getAllDisplays().length > 1, click: () => win.webContents.send('action', 'cross') },
    { label: 'Turn around now', click: () => win.webContents.send('action', 'turn') },
    { type: 'separator' },
    { label: 'Size', submenu: [radio('Tiny', 'size', 75), radio('Small', 'size', 98), radio('Medium', 'size', 130)] },
    { label: 'Activity', submenu: [radio('Calm', 'activity', 'calm'), radio('Normal', 'activity', 'normal'), radio('Restless', 'activity', 'restless')] },
    { label: 'Hide during fullscreen apps', type: 'checkbox', checked: settings.hideInFullscreen,
      click: i => { settings.hideInFullscreen = i.checked; saveSettings(); applyVisibility(); } },
    { label: 'Stay quiet while I work', type: 'checkbox', checked: settings.quietWhileWorking,
      click: i => { settings.quietWhileWorking = i.checked; saveSettings(); } },
    { label: 'Play with my pointer', type: 'checkbox', checked: settings.cursorPlay, click: i => { settings.cursorPlay = i.checked; saveSettings(); pushState(); } },
    { label: 'Nap at night', type: 'checkbox', checked: settings.naps, click: i => { settings.naps = i.checked; saveSettings(); pushState(); } },
    { label: 'Start with Windows', type: 'checkbox', checked: settings.startWithWindows, enabled: app.isPackaged,
      click: i => { settings.startWithWindows = i.checked; saveSettings(); applyStartup(); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
}

app.on('second-instance', () => {
  if (!win || win.isDestroyed()) return;
  hidden = false;
  fitToDisplay();
  applyVisibility();
  buildMenu();
});

app.whenReady().then(() => {
  log(`start packaged=${app.isPackaged} exec=${process.execPath}`);
  loadSettings();
  createWindow();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize({ width: 32, height: 32, quality: 'best' }));
  tray.setToolTip('Dusk Weaver');
  buildMenu();
  ipcMain.on('interactive', (e, on) => {
    if (e.sender === win.webContents) win.setIgnoreMouseEvents(!on, { forward: true });
  });
  applyStartup();
  const refresh = why => {
    if (!win || win.isDestroyed()) return;
    log(`refresh:${why}`);
    fitToDisplay();
    applyVisibility();
  };
  powerMonitor.on('resume', () => setTimeout(() => refresh('resume'), 1500));
  powerMonitor.on('unlock-screen', () => setTimeout(() => refresh('unlock'), 800));
  // Re-assert overlay bounds/visibility shortly after Windows login finishes settling
  setTimeout(() => refresh('boot-settle'), 4000);
  // Windows to sit on. Only positions are read, never titles or contents.
  const local = r => { const o = display().bounds, d = screen.screenToDipRect(null, r); return { ...r, x: d.x - o.x, y: d.y - o.y, width: d.width, height: d.height }; };
  const own = Number(win.getNativeWindowHandle().readBigUInt64LE(0));
  ipcMain.handle('windows', (e, room) => {
    if (e.sender !== win.webContents) return [];
    try { return openSpots(listWindows(own).map(local), display().bounds, room); } catch (err) { console.warn('Could not list windows:', err.message); return []; }
  });
  ipcMain.on('track', (e, id) => {
    if (e.sender !== win.webContents) return;
    clearInterval(seatTimer); if (!id) return;
    let last = '';
    const look = () => {
      if (win.isDestroyed()) return;
      const d = describe(id), r = d && { x: d.rect.left, y: d.rect.top, width: d.rect.right - d.rect.left, height: d.rect.bottom - d.rect.top };
      const s = r ? local(r) : null, seat = s && { id, x: s.x, y: s.y, w: s.width }, key = JSON.stringify(seat);
      if (key !== last) { last = key; win.webContents.send('seat', seat); }
    };
    look(); seatTimer = setInterval(look, 60);
  });
  ipcMain.on('cross', (e, side) => {
    if (e.sender !== win.webContents) return;
    const next = neighbours(screen.getAllDisplays(), display())[side];
    if (next) { displayId = next; fitToDisplay(); win.setAlwaysOnTop(true, 'screen-saver'); }
    const b = display().bounds;
    win.webContents.send('enter', { side: next ? side : null, w: b.width, h: b.height - 1 });
  });
  const changed = () => { fitToDisplay(); buildMenu(); };
  screen.on('display-metrics-changed', changed);
  screen.on('display-removed', changed);
  screen.on('display-added', () => { changed(); setTimeout(() => { if (!win.isDestroyed()) win.webContents.send('action', 'cross'); }, 4000); });   // go and look at the new screen
  // Any mouse or keyboard input counts as working; only the time since the last input is read.
  let busy = null, idle = -1;
  busyTimer = setInterval(() => {
    if (win.isDestroyed()) return;
    const secs = powerMonitor.getSystemIdleTime();
    if (secs !== idle) { idle = secs; win.webContents.send('idle', secs); }
    const now = settings.quietWhileWorking && secs < 6;
    if (now !== busy && !win.isDestroyed()) { busy = now; win.webContents.send('busy', now); }
  }, 500);
  win.webContents.on('did-finish-load', () => { busy = null; });
  watcher = createFullscreenWatcher(v => { fullscreenApp = v; applyVisibility(); }, w => {
    if (win.isDestroyed()) return;
    if (w) { const o = display().bounds, d = screen.screenToDipRect(null, w); w = { id: w.id, x: d.x - o.x, y: d.y - o.y, w: d.width }; }
    win.webContents.send('window', w);
  }, Number(win.getNativeWindowHandle().readBigUInt64LE(0)));
});
app.on('will-quit', () => { clearInterval(busyTimer); clearInterval(seatTimer); if (watcher) watcher.stop(); });
app.on('window-all-closed', () => app.quit());
