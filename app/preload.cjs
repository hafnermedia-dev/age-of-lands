// Schmale Brücke zwischen Spiel und Programm. Das Spiel selbst hat keinen Zugriff auf den Rechner.
const { contextBridge, ipcRenderer } = require('electron');
const g = ipcRenderer.sendSync('grund'); let stand = g?.stand || '', neu = g?.neu || '', beiStatus = null, beiNeu = null, beiAnzeige = null;
if (g) {
  ipcRenderer.on('raum-status', (_e, s) => { stand = s; beiStatus?.(s); }); ipcRenderer.on('neue-fassung', (_e, v) => { neu = v; beiNeu?.(v); });
  ipcRenderer.on('anzeige', (_e, m) => beiAnzeige?.(m));
  contextBridge.exposeInMainWorld('aolApp', process.argv.includes('--aol-gast')
    ? { ws: g.ws, status: (s) => ipcRenderer.send('status', String(s)), beiHoste: (f) => { ipcRenderer.on('hoste', (_e, c) => f(c)); ipcRenderer.send('bruecke-da'); } }
    : { ws: g.ws, fassung: g.fassung, stand: () => stand, neu: () => neu, hoste: (c) => ipcRenderer.send('hoste', String(c)), beiStatus: (f) => { beiStatus = f; }, beiNeu: (f) => { beiNeu = f; }, schirm: () => ipcRenderer.sendSync('schirm'), anzeige: (o) => ipcRenderer.send('anzeige', { modus: String(o.modus), b: +o.b || 0, h: +o.h || 0 }), beiAnzeige: (f) => { beiAnzeige = f; f(g.modus); }, beenden: () => ipcRenderer.send('beenden'), neustart: () => ipcRenderer.send('neustart') });
}
