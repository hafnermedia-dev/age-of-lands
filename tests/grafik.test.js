import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CLIPS, pose, bildzeit } from '../src/render/bewegung.js';
import { skelett, index } from '../src/render/skelett.js';
import { lesen } from '../src/render/figuren.js';
import { ARTEN, GESTALTEN } from '../src/render/baum.js';
import { AZ } from '../src/render/laub.js';
import { lese, pflanzeGeo } from '../src/render/asset.js';
import { OBJEKT } from '../src/render/materialien.js';
import { ausBlender, zerlege, stilVon } from '../src/render/gebaeude.js';
import { NEU, WARE } from '../src/sim/bau.js';
import { buildingModel } from '../src/render/buildings.js';
import { UNITS, BUILDINGS, CIVS } from '../src/sim/data.js';

const ort = (w) => (w ? (Array.isArray(w) ? w.slice(0, 3) : w.p || w.o) : null);

test('Jede Einheit hat ein gebackenes Modell mit drei Stufen und gültigen Knochen', () => {
  const da = new Set(readdirSync('public/modelle').map((f) => f.replace('.bin', ''))); for (const t of [...Object.keys(UNITS), 'deer', 'gunner']) assert.ok(da.has(t), `Modell ${t} fehlt`);
  for (const t of da) { const b = readFileSync(`public/modelle/${t}.bin`), m = lesen(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = skelett(t).length; assert.ok(m.k.varianten.length >= 1);
    for (const v of m.k.varianten) { assert.equal(v.lods.length, 3, t); const T = v.lods.map((l) => l.ni / 3); assert.ok(T[0] > T[1] && T[1] > T[2], `${t} ${T}`); for (const l of v.lods) { const d = new Uint8Array(m.buf, m.v0 + l.v * 24, l.nv * 24); for (let i = 0; i < l.nv; i += 7) for (let k = 0; k < 4; k++) assert.ok(d[i * 24 + 16 + k] < n || !d[i * 24 + 20 + k], `${t}: Knochen außerhalb`); } } }
});
test('Bewegungen sind endlich, Schleifen schließen ohne Sprung', () => {
  for (const t in CLIPS) for (const n in CLIPS[t]) { const c = CLIPS[t][n], z = (i) => JSON.stringify(pose(t, n, i)); for (let i = 0; i < c.n; i += 3) assert.ok(!/null|NaN/.test(z(bildzeit(c, i))), `${t}.${n} Bild ${i}`);
    if (!c.offen) { const a = pose(t, n, 0), b = pose(t, n, 1 - 1e-5); for (const k in a) { const p = ort(a[k]), q = ort(b[k]); if (p && q) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.03, `${t}.${n} ${k} springt`); } } }
});
test('Standfüße gleiten nicht: ihr Weg entspricht dem Schrittweg des Körpers', () => {
  for (const t of ['settler', 'musketeer', 'pikeman']) for (const n of ['geh', 'lauf']) {
    const c = CLIPS[t][n]; if (!c?.weg) continue; const S = c.f.schritt, N = 60; let best = 0, sum = 0, k = 0; const P = Array.from({ length: N }, (_, i) => ort(pose(t, n, i / N).fussR)); assert.ok(P[0], 'Fußlage lesbar'); const tief = Math.min(...P.map((p) => p[1]));
    for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; if (a[1] < tief + 0.012 && b[1] < tief + 0.012) { const g = Math.abs(b[2] - a[2] + S / N); best = Math.max(best, g); sum += g; k++; } }
    assert.ok(k > 8, `${t}.${n}: Standphase vorhanden (${k})`); assert.ok((sum / k) * N < 0.35 * S, `${t}.${n}: Fuß gleitet ${((sum / k) * N).toFixed(2)} m je Zyklus`);
  }
});
test('Bäume: acht Arten in je fünf Gestalten, Stufe 1 deutlich leichter', async () => {
  for (const a of ARTEN) { const o = await lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/vegetation/${a}.glb`, import.meta.url))).buffer);
    for (let v = 0; v < GESTALTEN; v++) { const l = ['a', 'b'].map((q) => { const m = o[`${a}_${v}_${q}`]; assert.ok(m, `${a}_${v}_${q} fehlt`); return pflanzeGeo(m, AZ); }); assert.ok(l[0].tri > l[1].tri * 1.8, `${a}${v} ${l.map((x) => x.tri)}`); assert.ok(l[0].tri < 9000 && l[1].tri < 2600, `${a}${v} ${l.map((x) => x.tri)}`); assert.ok(l[0].attributes.position.array.every(Number.isFinite)); }
  }
});
test('Gebäude: gültige Materialien, Fernstufe unter 13.000 Dreiecken bei gleichem Umriss', () => {
  for (const t in BUILDINGS) if (!ausBlender(t)) for (const civ of Object.keys(CIVS)) for (const age of [0, 2, 4]) { const [n, f] = [true, false].map((q) => buildingModel(t, civ, age, { id: 4, look: 4 }, q).geo); assert.ok(n.index.count / 3 < 70000, `${t} nah ${n.index.count / 3}`); assert.ok(f.index.count / 3 < 13000 && f.index.count < n.index.count, `${t} fern`);
    for (const m of n.attributes.aMat.array) if (m % 32 > OBJEKT.length) assert.fail(`${t}: Material ${m}`); assert.ok(Math.abs(n.boundingBox.max.y - f.boundingBox.max.y) < 0.25, `${t} ${civ} ${age} Höhe ${n.boundingBox.max.y} ${f.boundingBox.max.y}`); }
});

test('Gebäude aus Blender: alle Arten mit Bauphasen, Schäden, Fernstufe und Bildern', async () => {
  const da = (p) => assert.ok(existsSync(new URL('../public/assets/' + p, import.meta.url)), p); for (const g of WARE) da(`icons/waren/${g}.webp`);
  for (const t in NEU) {
    da(`icons/gebaeude/${t}.webp`); const S = zerlege(await lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/gebaeude/${t}.glb`, import.meta.url))).buffer)); assert.ok(Object.keys(S).length, t); assert.ok(S[stilVon(S, NEU[t].age)] && S[stilVon(S, 4)], `${t}: kein Stil`);
    for (const [st, q] of Object.entries(S)) {
      const w = `${t} Stil ${st}`; assert.ok(q.a && q.b, w); const n = q.a.index.count / 3, f = q.b.index.count / 3; assert.ok(n < 30000 && f < 13000 && f < n, `${w}: ${n} und ${f} Dreiecke`); const V = q.a.attributes.aVs.array, ph = new Set(), sch = new Set(); for (let i = 0; i < V.length; i += 4) { ph.add(V[i]); sch.add(V[i + 1]); assert.ok(V[i + 2] < 4, `${w}: Farbgruppe`); }
      assert.ok(ph.size > 3, `${w}: nur ${ph.size} Bauphasen`); assert.ok(sch.size > 1, `${w}: ohne Schadensteile`); for (const m of q.a.attributes.aMat.array) if (m % 32 > OBJEKT.length) assert.fail(`${w}: Material ${m}`);
      const s = NEU[t].size / 2 + 0.6, B = q.a.boundingBox; assert.ok(B.max.x < s && B.min.x > -s && B.max.z < s && B.min.z > -s, `${w} ragt hinaus: ${JSON.stringify(B)}`); for (const p of q.teile) assert.ok(['dreh', 'pendel', 'hub'].includes(p.weise) && p.tempo, w);
    }
  }
});
test('Die knappe Lichtformel findet alle Bausteine von three.js und gilt nur auf Niedrig und Mittel', async () => {
  const { ShaderLib } = await import('three'), { licht, lochen, TEXTUR } = await import('../src/render/shared.js'), neu = () => ({ fragmentShader: ShaderLib.standard.fragmentShader }), alt = TEXTUR.fein;
  try {
    TEXTUR.fein = true; const a = neu(); licht(a); assert.equal(a.fragmentShader, ShaderLib.standard.fragmentShader);
    TEXTUR.fein = false; const b = neu(); licht(b); assert.ok(!b.fragmentShader.includes('#include <lights_fragment_begin>')); assert.match(b.fragmentShader, /getShadow\(/);
    const c = { fragmentShader: ShaderLib.depth.fragmentShader }; lochen(c, true, true); assert.match(c.fragmentShader, /loch\(\);/);
  } finally { TEXTUR.fein = alt; }
});
