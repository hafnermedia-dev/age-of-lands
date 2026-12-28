// Backt die Figuren in Binärdateien. Aufruf: node tools/backen.mjs [typ …]   Ausgabe: public/modelle/<typ>.bin
import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { figur, packen } from './bauen.mjs'; import { TYPEN, ZIEL } from './figuren.mjs'; import { TIERE } from './tiere.mjs'; import { MENSCH } from '../src/render/skelett.js';
const OUT = fileURLToPath(new URL('../public/modelle/', import.meta.url)), ALLE = { ...TYPEN, ...TIERE };
if (isMainThread) {
  const t0 = Date.now(), want = process.argv.slice(2), jobs = [], res = {}, da = {}; fs.mkdirSync(OUT, { recursive: true });
  for (const t of Object.keys(ALLE)) if (!want.length || want.includes(t)) ALLE[t].v.forEach((_, i) => jobs.push([t, i]));
  const n = jobs.length; await Promise.all(Array.from({ length: Math.min(6, n) }, async () => { while (jobs.length) { const [t, i] = jobs.shift(); const r = await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { t, i } }); w.on('message', ok); w.on('error', no); }).catch((e) => { console.error('FEHLER', t, i, e.stack?.split('\n').slice(0, 4).join('\n')); return null; }); if (!r) { process.exitCode = 1; continue; } (res[t] ||= [])[i] = r; da[t] = (da[t] || 0) + 1; if (da[t] === ALLE[t].v.length) schreiben(t, res[t]); } }));
  function schreiben(t, L) { const d = ALLE[t], b = packen({ typ: t, sk: (d.sk || MENSCH).map((q) => q[0]), gross: d.gross || 1 }, L.map((lods, i) => ({ civ: d.v[i][0], lods }))); fs.writeFileSync(OUT + t + '.bin', b); console.log(t.padEnd(11), Math.round(b.length / 1024) + ' kB', L.map((l) => l.map((q) => q.i.length / 3).join('/')).join('  ')); }
  console.log(Date.now() - t0, 'ms');
} else { const d = ALLE[workerData.t], teile = d.v[workerData.i][1](); parentPort.postMessage(d.bau ? d.bau(teile) : figur(teile, { sk: d.sk || MENSCH, ziel: d.ziel || ZIEL.mensch })); }
