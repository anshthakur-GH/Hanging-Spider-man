const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  setInteractive: on => ipcRenderer.send('interactive', !!on),
  onState: cb => ipcRenderer.on('state', (_e, s) => cb(s)),
  onWindow: cb => ipcRenderer.on('window', (_e, w) => cb(w)),
  onAction: cb => ipcRenderer.on('action', (_e, a) => cb(a))
});
