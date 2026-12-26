const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skriptCapture', {
  onImage: (cb) => ipcRenderer.on('capture:image', (_e, payload) => cb(payload)),
  done: (rect) => ipcRenderer.send('capture:done', rect),
});
