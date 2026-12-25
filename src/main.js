const { app, BrowserWindow, Tray, Menu, nativeImage, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { createFullscreenWatcher } = require('./fullscreen');

if (!app.requestSingleInstanceLock()) app.quit();

const DEFAULTS = { version: 2, size: 98, activity: 'normal', hideInFullscreen: true, startWithWindows: false };
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { ...DEFAULTS };
let win, tray, watcher;
let paused = false, hidden = false, fullscreenApp = false;

function loadSettings() {
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    if (!saved.version) { saved.size = { 95: 75, 180: 130 }[saved.size] || 98; saved.version = 2; }   // sizes shrank by about a quarter
    settings = { ...DEFAULTS, ...saved };
  } catch { /* first run */ }
}
function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (e) { console.error('Could not save settings:', e.message); }
}
function pushState() {
  const d = screen.getPrimaryDisplay(), inset = d.bounds.y + d.bounds.height - d.workArea.y - d.workArea.height;   // taskbar height
  if (win && !win.isDestroyed()) win.webContents.send('state', { size: settings.size, activity: settings.activity, paused, inset });
}
function applyVisibility() {
  if (!win || win.isDestroyed()) return;
  const show = !hidden && !(fullscreenApp && settings.hideInFullscreen);
  if (show && !win.isVisible()) { win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); }
  if (!show && win.isVisible()) win.hide();
}
function fitToDisplay() {
  const b = screen.getPrimaryDisplay().bounds;
  // One pixel short, so Windows does not mistake the overlay for a fullscreen app.
  win.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height - 1 });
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
  win.webContents.on('render-process-gone', () => win.reload());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.on('did-finish-load', () => { pushState(); applyVisibility(); });
}

function buildMenu() {
  const radio = (label, key, value) => ({
    label, type: 'radio', checked: settings[key] === value,
    click: () => { settings[key] = value; saveSettings(); pushState(); }
  });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Pause', type: 'checkbox', checked: paused, click: i => { paused = i.checked; pushState(); } },
    { label: 'Hide', type: 'checkbox', checked: hidden, click: i => { hidden = i.checked; applyVisibility(); } },
    { label: 'Swing across now', click: () => win.webContents.send('action', 'swing') },
    { label: 'Rest now', submenu: [['Hang by the legs, left side', 'sideL'], ['Hang by the legs, right side', 'sideR'], ['Climb the side of the screen', 'wall'], ['From the top of the screen', 'knees'], ['On the window in front', 'window']].map(([label, a]) => ({ label, click: () => win.webContents.send('action', a) })) },
    { label: 'Make a gesture', click: () => win.webContents.send('action', 'gesture') },
    { label: 'Throw a silk line', click: () => win.webContents.send('action', 'throw') },
    { label: 'Miss a shot and fall', click: () => win.webContents.send('action', 'fall') },
    { label: 'Drop down the strand', click: () => win.webContents.send('action', 'dive') },
    { label: 'Turn around now', click: () => win.webContents.send('action', 'turn') },
    { type: 'separator' },
    { label: 'Size', submenu: [radio('Tiny', 'size', 75), radio('Small', 'size', 98), radio('Medium', 'size', 130)] },
    { label: 'Activity', submenu: [radio('Calm', 'activity', 'calm'), radio('Normal', 'activity', 'normal'), radio('Restless', 'activity', 'restless')] },
    { label: 'Hide during fullscreen apps', type: 'checkbox', checked: settings.hideInFullscreen,
      click: i => { settings.hideInFullscreen = i.checked; saveSettings(); applyVisibility(); } },
    { label: 'Start with Windows', type: 'checkbox', checked: settings.startWithWindows, enabled: app.isPackaged,
      click: i => { settings.startWithWindows = i.checked; saveSettings(); app.setLoginItemSettings({ openAtLogin: i.checked }); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]));
}

app.whenReady().then(() => {
  loadSettings();
  createWindow();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize({ width: 32, height: 32, quality: 'best' }));
  tray.setToolTip('Dusk Weaver');
  buildMenu();
  ipcMain.on('interactive', (e, on) => {
    if (e.sender === win.webContents) win.setIgnoreMouseEvents(!on, { forward: true });
  });
  screen.on('display-metrics-changed', fitToDisplay);
  screen.on('display-added', fitToDisplay);
  screen.on('display-removed', fitToDisplay);
  watcher = createFullscreenWatcher(v => { fullscreenApp = v; applyVisibility(); }, w => {
    if (win.isDestroyed()) return;
    if (w) { const o = screen.getPrimaryDisplay().bounds, d = screen.screenToDipRect(null, w); w = { id: w.id, x: d.x - o.x, y: d.y - o.y, w: d.width }; }
    win.webContents.send('window', w);
  }, Number(win.getNativeWindowHandle().readBigUInt64LE(0)));
});
app.on('will-quit', () => watcher && watcher.stop());
app.on('window-all-closed', () => app.quit());
