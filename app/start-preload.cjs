const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('start', { bei: (f) => ipcRenderer.on('stand', (_e, art, v) => f(art, v)) });
