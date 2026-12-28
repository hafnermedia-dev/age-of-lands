// Grafiken der Oberfläche: node tools/oberflaeche.mjs [symbole|rahmen|stoffe|wappen|titel …]   Ausgabe: public/ui/*.webp
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { malen, png } from './ui/relief.mjs'; import { SYMBOLE } from './ui/symbole.mjs';
import * as ZIER from './ui/zierat.mjs';
const OUT = fileURLToPath(new URL('../public/ui/', import.meta.url)), TMP = path.join(OUT, 'tmp'), SPALTEN = 10, K = 112, namen = Object.keys(SYMBOLE);
if (!isMainThread) { const { art, name } = workerData; parentPort.postMessage(art === 'symbol' ? { w: K, h: K, d: malen(SYMBOLE[name], [-3, -3, 67, 67], K, K, { ss: 3, tusche: 0.7, tuschB: 1.3 }) } : ZIER.STUECKE[name]()); }
else {
  const t0 = Date.now(), wahl = process.argv.slice(2), will = (g) => !wahl.length || wahl.includes(g), jobs = []; fs.mkdirSync(TMP, { recursive: true });
  if (will('symbole')) jobs.push(...namen.map((name) => ({ art: 'symbol', name }))); for (const name in ZIER.STUECKE) if (will(name) || will('zierat')) jobs.push({ art: 'zier', name });
  const sym = {}; await Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) { const j = jobs.shift(), r = await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: j }); w.on('message', ok); w.on('error', (e) => no(new Error(`${j.name}: ${e.message}`))); }); if (j.art === 'symbol') sym[j.name] = r; else png(path.join(TMP, j.name + '.png'), r.w, r.h, Buffer.from(r.d)); } }));
  if (will('symbole')) { const R = Math.ceil(namen.length / SPALTEN), W = SPALTEN * K, H = R * K, b = Buffer.alloc(W * H * 4); namen.forEach((n, i) => { const x = (i % SPALTEN) * K, y = Math.floor(i / SPALTEN) * K, d = Buffer.from(sym[n].d); for (let j = 0; j < K; j++) d.copy(b, ((y + j) * W + x) * 4, j * K * 4, (j + 1) * K * 4); }); png(path.join(TMP, 'symbole.png'), W, H, b); fs.writeFileSync(fileURLToPath(new URL('../src/ui/symbole.js', import.meta.url)), `// Erzeugt von tools/oberflaeche.mjs: Reihenfolge der Symbole in public/ui/symbole.webp\nexport const SPALTEN = ${SPALTEN}, REIHEN = ${R}, NAMEN = ${JSON.stringify(namen)};\n`); }
  execFileSync('python', ['-c', "import sys,glob,os\nfrom PIL import Image\nfor f in glob.glob(sys.argv[1]+'/*.png'):\n Image.open(f).save(os.path.join(sys.argv[2],os.path.basename(f)[:-4]+'.webp'),quality=88,method=5,alpha_quality=95)", TMP, OUT]); fs.rmSync(TMP, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.webp')) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + ' kB'); console.log(Date.now() - t0, 'ms');
}
