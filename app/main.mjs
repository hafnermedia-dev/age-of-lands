// Windows-Programm von Age of Lands: Startfenster mit Update-Prüfung, Spielfenster und Raumserver für selbst gehostete Partien.
import { app, BrowserWindow, Menu, ipcMain, protocol, screen, session, shell } from 'electron';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART, dienst, suche } from '../server/dienst.mjs';
import { alleZu, einstellen } from '../server/raeume.mjs';
import { haelt, pruefe, wache, neustart } from './update.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url)), URSPRUNG = 'aol://spiel', hat = (n) => process.argv.includes('--' + n);
const wert = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const SPIEL = !app.isPackaged && wert('spiel') ? path.resolve(wert('spiel')) : path.resolve(HIER, '../dist');
if (!app.isPackaged && wert('daten')) app.setPath('userData', path.resolve(wert('daten'))); // zwei Spieler auf einem Rechner ausprobieren
if (!app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{ scheme: 'aol', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns,CalculateNativeWinOcclusion'); for (const s of ['disable-backgrounding-occluded-windows', 'disable-renderer-backgrounding']) app.commandLine.appendSwitch(s); // verdeckt spielt das Programm weiter; Freunde im selben Netz finden sich dann direkt
Menu.setApplicationMenu(null); app.setAppUserModelId('de.ageoflands.spiel');

let fenster = null, bruecke = null, bereit = false, code = '', lage = '', port = 0, neu = ''; const schluessel = randomBytes(24).toString('hex');
const sicher = { contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, backgroundThrottling: false, preload: path.join(HIER, 'preload.cjs') };
const ICON = path.join(HIER, 'icon.ico'), an = (w, k, v) => { if (w && !w.isDestroyed()) w.webContents.send(k, v); };

/** Die Spieldateien liegen offen im Ordner resources/app/dist und kommen über eine eigene Adresse, damit Spielstände immer am selben Ort bleiben. */
async function liefere(req) {
  const u = new URL(req.url); if (u.host !== 'spiel' || req.method !== 'GET') return new Response('', { status: 404 });
  if (u.pathname === '/api/mitspielen') return Response.json({ spiel: 'age-of-lands', link: '' }); const f = suche(SPIEL, u.pathname); if (!f) return new Response('', { status: 404 });
  return new Response(await readFile(f.datei), { headers: { 'content-type': ART[f.ext], 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache', ...(f.ext === 'html' && { 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' data: blob: ws://127.0.0.1:* https://0.peerjs.com wss://0.peerjs.com; object-src 'none'; base-uri 'none'; form-action 'none'" }) } });
}
/** Kein Fenster verlässt das Spiel; Verweise öffnen sich im Browser */
function riegel(w) {
  w.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(URSPRUNG + '/')) e.preventDefault(); });
  w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
}
// ---------- Vollbild, Fenster-Vollbild, Fenster ----------
let bild = { modus: 'fenstervoll', b: 0, h: 0 }; const MODI = ['voll', 'fenstervoll', 'fenster'], ABLAGE = () => path.join(app.getPath('userData'), 'anzeige.json');
const gueltig = (o) => ({ modus: MODI.includes(o?.modus) ? o.modus : 'fenstervoll', ...(o?.b >= 640 && o.b <= 7680 && o?.h >= 360 && o.h <= 4320 ? { b: Math.round(o.b), h: Math.round(o.h) } : { b: 0, h: 0 }) });
const flaeche = () => screen.getDisplayMatching(fenster?.getBounds() || screen.getPrimaryDisplay().bounds);
function stelle(o, merken = true) {
  bild = gueltig(o); if (merken) try { writeFileSync(ABLAGE(), JSON.stringify(bild)); } catch { /* gilt bis zum Beenden */ } const w = fenster; if (!w) return; const d = flaeche(), k = d.scaleFactor;
  if (bild.modus === 'voll') return w.setFullScreen(true);
  const danach = () => { if (w.isDestroyed()) return; if (bild.modus === 'fenstervoll') return w.maximize(); w.unmaximize(); w.setContentSize(Math.min(d.workArea.width, Math.round((bild.b || 1360 * k) / k)), Math.min(d.workArea.height - 32, Math.round((bild.h || 800 * k) / k))); w.center(); }; // Auflösung in echten Bildpunkten
  if (w.isFullScreen()) { w.once('leave-full-screen', () => setTimeout(danach, 60)); w.setFullScreen(false); } else danach();
}
/** Merkt sich, was F11 oder der Fensterknopf geändert hat */
function gewechselt() { if (!fenster || fenster.isMinimized()) return; const m = fenster.isFullScreen() ? 'voll' : fenster.isMaximized() ? 'fenstervoll' : 'fenster'; if (m === bild.modus) return; bild.modus = m; try { writeFileSync(ABLAGE(), JSON.stringify(bild)); } catch { /* egal */ } an(fenster, 'anzeige', m); }
let davor = 'fenstervoll'; const umschalten = () => { if (bild.modus === 'voll') stelle({ ...bild, modus: davor }); else { davor = bild.modus; stelle({ ...bild, modus: 'voll' }); } an(fenster, 'anzeige', bild.modus); };
function spielfenster() {
  try { bild = gueltig(JSON.parse(readFileSync(ABLAGE(), 'utf8'))); } catch { /* erster Start */ } if (hat('fenster')) bild.modus = 'fenster';
  fenster = new BrowserWindow({ width: 1360, height: 820, minWidth: 640, minHeight: 400, show: false, backgroundColor: '#0b1013', title: 'Age of Lands', icon: ICON, webPreferences: sicher }); riegel(fenster);
  fenster.once('ready-to-show', () => { stelle(bild, false); fenster.show(); for (const e of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen']) fenster.on(e, () => setTimeout(gewechselt, 250)); }); fenster.on('page-title-updated', (e) => e.preventDefault()); fenster.on('closed', () => { fenster = null; app.quit(); }); // ein offener Raum wird vorher ordentlich geschlossen
  fenster.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11' || (i.alt && i.key === 'Enter')) { umschalten(); e.preventDefault(); } if (i.key === 'F12' && !app.isPackaged) fenster.webContents.openDevTools({ mode: 'detach' }); });
  fenster.webContents.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && fenster) fenster.reload(); }); return fenster.loadURL(`${URSPRUNG}/`);
}
function status(s) { lage = s; an(fenster, 'raum-status', s); }
/** Unsichtbares Fenster, das Freunde über den Einladungscode annimmt */
function hoste(c) {
  code = c; if (!c && !bruecke) return; if (bruecke) return void (bereit && an(bruecke, 'hoste', c)); bereit = false; status('warten');
  bruecke = new BrowserWindow({ show: false, width: 200, height: 100, skipTaskbar: true, webPreferences: { ...sicher, additionalArguments: ['--aol-gast'] } }); riegel(bruecke); bruecke.on('closed', () => { bruecke = null; }); bruecke.webContents.on('render-process-gone', () => { bruecke?.destroy(); bruecke = null; if (code) setTimeout(() => code && !bruecke && hoste(code), 1000); });
  bruecke.loadURL(`${URSPRUNG}/bruecke.html`).catch(() => status('fehler'));
}
const von = (e, w) => w && !w.isDestroyed() && e.sender === w.webContents && e.senderFrame?.url.startsWith(URSPRUNG + '/');
ipcMain.on('grund', (e) => { const g = bruecke && e.sender === bruecke.webContents; e.returnValue = von(e, fenster) || von(e, bruecke) ? { ws: `ws://127.0.0.1:${port}/netz?k=${schluessel}${g ? '&gast' : ''}`, fassung: app.getVersion(), stand: lage, neu, modus: bild.modus } : null; });
ipcMain.on('schirm', (e) => { const d = flaeche(); e.returnValue = { b: Math.round(d.size.width * d.scaleFactor), h: Math.round(d.size.height * d.scaleFactor) }; });
ipcMain.on('anzeige', (e, o) => { if (von(e, fenster)) stelle(o); });
ipcMain.on('hoste', (e, c) => { if (von(e, fenster) && /^[A-Z2-9]{0,5}$/.test(c)) hoste(c); });
ipcMain.on('bruecke-da', (e) => { if (von(e, bruecke)) { bereit = true; an(bruecke, 'hoste', code); } });
ipcMain.on('status', (e, s) => { if (von(e, bruecke) && ['', 'warten', 'offen', 'fehler'].includes(s)) status(s); });
ipcMain.on('beenden', (e) => { if (von(e, fenster)) app.quit(); });
ipcMain.on('neustart', (e) => { if (von(e, fenster) && neu) neustart().then((ok) => { if (!ok) { neu = ''; an(fenster, 'neue-fassung', ''); } }); });

app.on('second-instance', () => { if (fenster) { if (fenster.isMinimized()) fenster.restore(); fenster.focus(); } });
app.on('window-all-closed', () => app.quit());
let gehtAus = false; app.on('before-quit', (e) => { if (haelt()) return e.preventDefault(); if (!gehtAus && bruecke && alleZu()) { gehtAus = true; e.preventDefault(); setTimeout(() => app.quit(), 800); return; } gehtAus = true; bruecke?.destroy(); });
app.whenReady().then(async () => {
  if (!app.hasSingleInstanceLock()) return; protocol.handle('aol', (r) => liefere(r).catch(() => new Response('', { status: 500 })));
  const darf = new Set(['clipboard-sanitized-write', 'fullscreen', 'pointerLock']); session.defaultSession.setPermissionRequestHandler((_w, r, f) => f(darf.has(r))); session.defaultSession.setPermissionCheckHandler((_w, r) => darf.has(r));
  einstellen({ fassung: app.getVersion(), heim: true }); const s = dienst({ schluessel }); await new Promise((ok, nein) => { s.once('error', nein); s.listen(0, '127.0.0.1', ok); }); port = s.address().port;
  if (await pruefe({ hier: HIER, icon: ICON, von: wert('update-von'), aus: hat('ohne-update') })) return; // eine neue Fassung wird gerade eingespielt
  await spielfenster(); wache((v) => { neu = v; an(fenster, 'neue-fassung', v); });
}).catch((e) => { console.error(e); app.quit(); });
