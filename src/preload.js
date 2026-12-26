const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  setInteractive: on => ipcRenderer.send('interactive', !!on),
  onState: cb => ipcRenderer.on('state', (_e, s) => cb(s)),
  onWindow: cb => ipcRenderer.on('window', (_e, w) => cb(w)),
  onIdle: cb => ipcRenderer.on('idle', (_e, s) => cb(s)),
  onBusy: cb => ipcRenderer.on('busy', (_e, b) => cb(b)),
  cross: side => ipcRenderer.send('cross', String(side)),
  onEnter: cb => ipcRenderer.on('enter', (_e, v) => cb(v)),
  windows: room => ipcRenderer.invoke('windows', Number(room)),
  track: id => ipcRenderer.send('track', Number(id) || 0),
  onSeat: cb => ipcRenderer.on('seat', (_e, w) => cb(w)),
  onAction: cb => ipcRenderer.on('action', (_e, a) => cb(a))
});
