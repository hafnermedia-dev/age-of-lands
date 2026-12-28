const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('start', { bei: (f) => { ipcRenderer.on('stand', (_e, o) => f(o)); ipcRenderer.send('start-wahl', 'da'); }, tu: (was) => ipcRenderer.send('start-wahl', String(was)) });
