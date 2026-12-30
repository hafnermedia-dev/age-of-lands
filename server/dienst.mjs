// Gemeinsamer Kern von Mitspiel-Server und Windows-Programm: liefert Dateien aus und verbindet die Spieler mit ihren Räumen.
import http from 'node:http';
import { existsSync, statSync, createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import { annehmen } from './ws.mjs';
import { verbinde, putzen } from './raeume.mjs';

const packe = promisify(gzip), KLEINER = new Set(['html', 'js', 'css', 'json', 'bin', 'svg']);
export const ART = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', woff: 'font/woff', bin: 'application/octet-stream', glb: 'model/gltf-binary', svg: 'image/svg+xml', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav' };
/** Pfad einer Datei unterhalb von wurzel oder null, wenn sie nicht ausgeliefert werden darf */
export function suche(wurzel, p) {
  try { p = decodeURIComponent(p); } catch { return null; } const datei = path.join(wurzel, p === '/' ? 'index.html' : p), ext = path.extname(datei).slice(1);
  return !p.includes('\0') && datei.startsWith(wurzel + path.sep) && Object.hasOwn(ART, ext) && existsSync(datei) && statSync(datei).isFile() ? { datei, ext } : null;
}
/** auskunft(): Antwort auf /api/mitspielen. schluessel: Nur wer ihn kennt, darf sich verbinden (Windows-Programm). */
export function dienst({ wurzel = '', auskunft = () => ({}), schluessel = '' }) {
  const gepackt = new Map(), sockel = new Set(), nein = (res, s) => { res.writeHead(s, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Nicht gefunden'); };
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); } if (!wurzel) return nein(res, 404); const p = req.url.split('?')[0];
      if (p === '/api/mitspielen') { res.writeHead(200, { 'content-type': ART.json, 'cache-control': 'no-store' }); return res.end(JSON.stringify({ spiel: 'age-of-lands', ...auskunft() })); }
      const f = suche(wurzel, p); if (!f) return nein(res, 404); const { datei, ext } = f;
      const h = { 'content-type': ART[ext], 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : ext === 'html' ? 'no-cache' : 'public, max-age=3600' };
      if (KLEINER.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { const zeit = statSync(datei).mtimeMs; let g = gepackt.get(datei); if (g?.zeit !== zeit) gepackt.set(datei, (g = { zeit, b: readFile(datei).then((b) => packe(b, { level: 6 })) })); const b = await g.b; res.writeHead(200, { ...h, 'content-encoding': 'gzip', vary: 'accept-encoding', 'content-length': b.length }); return res.end(req.method === 'HEAD' ? undefined : b); }
      res.writeHead(200, { ...h, 'content-length': statSync(datei).size }); if (req.method === 'HEAD') return res.end(); createReadStream(datei).on('error', () => res.destroy()).pipe(res);
    } catch (e) { console.warn('  Anfrage fehlgeschlagen:', e.message); if (!res.headersSent) res.writeHead(500); res.end(); }
  });
  server.on('upgrade', (req, socket, kopf) => {
    socket.on('error', () => {}); const [p, q] = req.url.split('?'), frage = new URLSearchParams(q); if (p !== '/netz' || sockel.size >= 80 || (schluessel && frage.get('k') !== schluessel)) return socket.destroy();
    const w = annehmen(req, socket, kopf); if (!w) return; w.heim = !!schluessel && !frage.has('gast'); sockel.add(w); verbinde(w); const e = w.ende; w.ende = () => { sockel.delete(w); e(); };
  });
  const uhr = setInterval(() => { for (const w of sockel) { if (!w.lebt) { w.schliesse(); continue; } w.lebt = false; w.ping(); } putzen(); }, 20000); uhr.unref(); server.on('close', () => clearInterval(uhr)); return server;
}
