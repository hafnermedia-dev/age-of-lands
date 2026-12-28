// Startfenster: zeigt die Neuigkeiten, prüft auf GitHub nach einer neuen Fassung und spielt sie auf Knopfdruck ein.
import { app, BrowserWindow, ipcMain } from 'electron';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import updater from 'electron-updater';
const { autoUpdater } = updater, GEDULD = 9000, STILLE = 45000;
const ZETTEL = () => path.join(app.getPath('userData'), 'update.json');
/** Windows (Smart App Control) oder ein Virenschutz kann den Installer sperren. Die Fassung wird gemerkt, damit das Spiel trotzdem startet. */
const gesperrt = (v) => { try { return JSON.parse(readFileSync(ZETTEL(), 'utf8')).v === v; } catch { return false; } };
const merke = (v) => { try { writeFileSync(ZETTEL(), JSON.stringify({ v })); } catch { /* dann zeigt der nächste Start wieder „Update“ */ } };
const text = (n) => (typeof n === 'string' ? n : Array.isArray(n) ? n.map((x) => x.note || '').join('\n') : '').slice(0, 20000);
let bleibt = false;
/** true, solange ein gescheitertes Einspielen das Beenden aufhalten soll */
export const haelt = () => { const b = bleibt; bleibt = false; return b; };

/** Öffnet das Startfenster. spiele() öffnet das Spiel, danach schließt sich dieses Fenster. */
export async function startfenster({ hier, icon, von, spiele }) {
  autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = false; autoUpdater.logger = null; autoUpdater.on('error', () => {});
  if (von && /^http:\/\/127\.0\.0\.1:\d+\/?$/.test(von)) autoUpdater.setFeedURL({ provider: 'generic', url: von }); // nur zum Ausprobieren auf dem eigenen Rechner
  const w = new BrowserWindow({ width: 980, height: 620, useContentSize: true, frame: false, resizable: false, maximizable: false, fullscreenable: false, show: false, backgroundColor: '#24130b', title: 'Age of Lands', icon, webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(hier, 'start-preload.cjs') } });
  w.webContents.on('will-navigate', (e) => e.preventDefault()); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  let lage = { art: 'suche' }, neu = null, laeuft = false; const zeige = (o) => { lage = o; if (!w.isDestroyed()) w.webContents.send('stand', o); };
  let sieht = false; const RUHIG = ['aktuell', 'offline', 'keine'];
  const pruefe = async (leise) => {
    if (!app.isPackaged) return zeige({ art: 'aktuell' }); if (sieht) return; sieht = true; if (!leise) zeige({ art: 'suche' }); let uhr;
    try {
      const r = await Promise.race([autoUpdater.checkForUpdates(), new Promise((_ok, nein) => { uhr = setTimeout(nein, GEDULD, new Error('Zeit')); })]);
      neu = r?.isUpdateAvailable ? r.updateInfo : null; if (!neu) return zeige({ art: 'aktuell' });
      zeige({ art: gesperrt(neu.version) ? 'gesperrt' : 'neu', v: neu.version, notizen: text(neu.releaseNotes) });
    } catch (e) { zeige({ art: /^ERR_UPDATER_|^HTTP_ERROR_404/.test(e?.code || '') ? 'keine' : 'offline' }); } finally { clearTimeout(uhr); sieht = false; } // „keine“: GitHub antwortet, hat aber noch keine fertige Fassung
  };
  const lade = async () => {
    const v = neu.version; let zuletzt = Date.now(), wach; const f = (p) => { zuletzt = Date.now(); zeige({ art: 'laedt', v, p: Math.round(p.percent) }); }; zeige({ art: 'laedt', v, p: 0 }); autoUpdater.on('download-progress', f);
    try { await Promise.race([autoUpdater.downloadUpdate(), new Promise((_ok, nein) => { wach = setInterval(() => { if (Date.now() - zuletzt > STILLE) nein(new Error('Zeit')); }, 1000); })]); } catch { return zeige({ art: 'fehler', v }); } finally { clearInterval(wach); autoUpdater.off('download-progress', f); }
    zeige({ art: 'setzt', v }); await new Promise((ok) => setTimeout(ok, 1500)); let fehler = false; autoUpdater.once('error', () => { fehler = bleibt = true; });
    autoUpdater.quitAndInstall(true, true); await new Promise((ok) => setTimeout(ok, 1500)); if (!fehler) return; // das Programm beendet sich, der Installer öffnet danach wieder dieses Fenster
    bleibt = false; merke(v); zeige({ art: 'gesperrt', v });
  };
  const wahl = async (e, was) => {
    if (w.isDestroyed() || e.sender !== w.webContents) return; if (was === 'da') return w.webContents.send('stand', lage); if (was === 'zu') return w.close(); if (was === 'klein') return w.minimize(); if (laeuft) return;
    if (was === 'spielen' && !['suche', 'neu', 'laedt', 'setzt'].includes(lage.art)) { laeuft = true; await spiele(); if (!w.isDestroyed()) w.destroy(); }
    if (was === 'pruefen' && RUHIG.includes(lage.art)) pruefe();
    if (was === 'update' && neu && ['neu', 'fehler', 'gesperrt'].includes(lage.art)) { laeuft = true; await lade(); laeuft = false; }
  };
  ipcMain.on('start-wahl', wahl);
  const schrift = readdirSync(path.join(hier, '../dist/assets')).filter((n) => /^(im-fell-english-sc-latin|alegreya-sans-(latin|cyrillic)-(500|700)).*\.woff2$/.test(n));
  w.once('ready-to-show', () => w.show()); await w.loadFile(path.join(hier, 'start.html'), { query: { v: app.getVersion(), s: app.getLocale().slice(0, 2), f: schrift.join(','), n: readFileSync(path.join(hier, 'neuigkeiten.md'), 'utf8') } });
  pruefe(); const takt = setInterval(() => { if (!laeuft && RUHIG.includes(lage.art)) pruefe(true); }, 60e3); w.on('closed', () => clearInterval(takt)); return w;
}
