// Der Client: prüft beim Start und während des Spiels, ob auf GitHub eine neue Fassung liegt, lädt sie und spielt sie ein.
import { app, BrowserWindow, dialog } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import updater from 'electron-updater';
const { autoUpdater } = updater, GEDULD = 9000, TAKT = 20 * 60e3;
let an = false;

// Windows (Smart App Control) oder ein Virenschutz kann den Installer sperren. Dann beendet sich das Spiel nicht, sondern läuft mit der alten Fassung weiter.
const RUHE = 24 * 3600e3, ZETTEL = () => path.join(app.getPath('userData'), 'update.json'), HINWEIS = {
  de: 'Windows hat die neue Fassung {} blockiert. Ihr könnt mit der bisherigen weiterspielen.', en: 'Windows blocked the new version {}. You can keep playing the current one.', es: 'Windows ha bloqueado la nueva versión {}. Puedes seguir jugando con la actual.', it: 'Windows ha bloccato la nuova versione {}. Puoi continuare con quella attuale.', ru: 'Windows заблокировала новую версию {}. Можно продолжать играть в текущую.' };
const gesperrt = (v) => { try { const z = JSON.parse(readFileSync(ZETTEL(), 'utf8')); return z.v === v && Date.now() - z.seit < RUHE; } catch { return false; } };
let bleibt = false, geladen = '';
/** true, solange ein gescheitertes Einspielen das Beenden aufhalten soll */
export const haelt = () => { const b = bleibt; bleibt = false; return b; };
/** Startet den Installer. Kommt nur mit false zurück, wenn er nicht starten durfte. */
export async function neustart(v = geladen) {
  let fehler = false; autoUpdater.once('error', () => { fehler = bleibt = true; }); autoUpdater.quitAndInstall(true, true); await new Promise((ok) => setTimeout(ok, 1500)); if (!fehler) return true; bleibt = false;
  try { writeFileSync(ZETTEL(), JSON.stringify({ v, seit: Date.now() })); } catch { /* dann fragt er beim nächsten Start erneut */ } const s = app.getLocale().slice(0, 2);
  await dialog.showMessageBox({ type: 'info', title: 'Age of Lands', message: (HINWEIS[s] || HINWEIS.en).replace('{}', v), buttons: ['OK'], noLink: true }); return false;
}
/** Startfenster mit Prüfung. true: Eine neue Fassung wird eingespielt, das Programm startet gleich von selbst neu. */
export async function pruefe({ hier, icon, von, aus }) {
  if (!app.isPackaged || aus) return false; an = true; autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = true; autoUpdater.logger = null; autoUpdater.on('error', () => {});
  if (von && /^http:\/\/127\.0\.0\.1:\d+\/?$/.test(von)) autoUpdater.setFeedURL({ provider: 'generic', url: von }); // nur zum Ausprobieren auf dem eigenen Rechner
  const w = new BrowserWindow({ width: 520, height: 300, frame: false, resizable: false, maximizable: false, show: false, backgroundColor: '#24130b', title: 'Age of Lands', icon, webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(hier, 'start-preload.cjs') } });
  const zeige = (art, v = '') => { if (!w.isDestroyed()) w.webContents.send('stand', art, v); }; let weg = false; w.on('closed', () => { weg = true; });
  try {
    await w.loadFile(path.join(hier, 'start.html'), { query: { v: app.getVersion(), s: app.getLocale().slice(0, 2) } }); w.show(); zeige('suche');
    const r = await Promise.race([autoUpdater.checkForUpdates(), new Promise((ok) => setTimeout(ok, GEDULD, null))]); if (!r?.isUpdateAvailable || gesperrt(r.updateInfo.version)) return false;
    zeige('laedt', '0'); let zuletzt = Date.now(); autoUpdater.on('download-progress', (p) => { zuletzt = Date.now(); zeige('laedt', String(Math.round(p.percent))); });
    const lade = autoUpdater.downloadUpdate().then(() => true), haengt = new Promise((ok) => { const u = setInterval(() => { if (weg || Date.now() - zuletzt > 30000) { clearInterval(u); ok(false); } }, 1000); lade.catch(() => {}).finally(() => clearInterval(u)); });
    if (!(await Promise.race([lade, haengt])) || weg) return false; zeige('setzt'); await new Promise((ok) => setTimeout(ok, 900)); return await neustart(r.updateInfo.version);
  } catch (e) { console.warn('Update-Prüfung:', e?.message); return false; } finally { setTimeout(() => { if (!w.isDestroyed()) w.destroy(); }, 1200); }
}
/** Sieht während des Spiels weiter nach und lädt im Hintergrund. Eingespielt wird erst beim Beenden oder auf Wunsch. */
export function wache(melde) {
  if (!an) return; autoUpdater.on('update-downloaded', (i) => { geladen = i.version; if (!gesperrt(i.version)) melde(i.version); }); const sieh = async () => { try { const r = await autoUpdater.checkForUpdates(); if (r?.isUpdateAvailable && !gesperrt(r.updateInfo.version)) await autoUpdater.downloadUpdate(); } catch { /* ohne Netz später erneut */ } }; setInterval(sieh, TAKT); setTimeout(sieh, 60e3);
}
