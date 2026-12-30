// Startprobe: öffnet das fertig gepackte Programm, wartet auf das Hauptmenü, beginnt eine Partie und meldet jede fehlende Datei und jeden Fehler.
// Aufruf: node tools/startprobe.mjs [Programm] [Bilddatei]
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const exe = path.resolve(process.argv[2] || 'installer/win-unpacked/Age of Lands.exe'), bild = process.argv[3], PORT = 9377, GEDULD = 420e3;
const daten = mkdtempSync(path.join(tmpdir(), 'aol-probe-')), ruhe = (ms) => new Promise((r) => setTimeout(r, ms)), t0 = Date.now(), fehler = [];
const p = spawn(exe, ['--ohne-update', '--fenster', `--user-data-dir=${daten}`, `--remote-debugging-port=${PORT}`, '--enable-unsafe-swiftshader'], { stdio: 'ignore' });
let aus = false; p.on('exit', () => { aus = true; }); p.on('error', (e) => { aus = true; fehler.push(e.message); });
const bis = async (was, f) => { while (Date.now() - t0 < GEDULD && !aus && !fehler.length) { const r = await f().catch(() => null); if (r) { console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s  ${was}`); return r; } await ruhe(400); } throw new Error(`${aus ? 'Programm beendet' : fehler.length ? 'Abgebrochen vor' : 'Zeit abgelaufen'}: ${was}`); };
let ws, nr = 0; const offen = new Map(), ruf = (method, params = {}) => new Promise((ok) => { offen.set(++nr, ok); ws.send(JSON.stringify({ id: nr, method, params })); });
const js = async (expression) => (await ruf('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value;
try {
  const ziel = await bis('Fenster offen', async () => (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.url === 'aol://spiel/'));
  ws = new WebSocket(ziel.webSocketDebuggerUrl); await new Promise((ok, nein) => { ws.onopen = ok; ws.onerror = nein; });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data), q = m.params; if (m.id) return offen.get(m.id)?.(m);
    if (m.method === 'Runtime.exceptionThrown') fehler.push(q.exceptionDetails.exception?.description || q.exceptionDetails.text);
    if (m.method === 'Network.responseReceived' && q.response.status >= 400) fehler.push(`${q.response.status} ${q.response.url}`);
  };
  for (const d of ['Runtime', 'Network', 'Page']) await ruf(d + '.enable'); await bis('Seite geladen', () => js(`document.readyState === 'complete'`)); await ruhe(1500); fehler.length = 0; await ruf('Page.reload'); await ruhe(1500); // ab hier wird jede Datei mitgelesen
  if (!readdirSync(daten).length) throw new Error('Eigener Datenordner wird nicht benutzt');
  await bis('Hauptmenü', () => js(`document.querySelectorAll('button.tafel').length > 4`));
  await js(`document.querySelectorAll('button.tafel')[0].click()`); await bis('Partie einrichten', () => js(`!!document.getElementById('play')?.offsetParent`));
  await js(`document.getElementById('play').click()`); await bis('Partie läuft', () => js(`!!document.getElementById('map')?.offsetParent`)); await ruhe(8000);
  console.log('Bilder je Sekunde: ' + await js(`new Promise((ok) => { let n = 0; const t = performance.now(), z = () => { n++; const d = performance.now() - t; d > 8000 ? ok(Math.round(n / d * 1000)) : requestAnimationFrame(z); }; requestAnimationFrame(z); })`)); // nur zur Auskunft, auf dem Bauserver rechnet der Prozessor
  if (bild) writeFileSync(bild, Buffer.from((await ruf('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
} catch (e) { fehler.push(e.message); }
try { ws?.send(JSON.stringify({ id: 0, method: 'Browser.close' })); } catch { /* schon zu */ } for (let i = 0; i < 20 && !aus; i++) await ruhe(250); if (!aus) p.kill(); await ruhe(500);
try { rmSync(daten, { recursive: true, force: true, maxRetries: 5 }); } catch { /* räumt das System auf */ }
if (fehler.length) { console.error('STARTPROBE GESCHEITERT\n' + [...new Set(fehler)].join('\n')); process.exit(1); } console.log('STARTPROBE BESTANDEN'); process.exit(0);
