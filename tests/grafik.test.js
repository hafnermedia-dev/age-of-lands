import test from 'node:test';
import { BURGWERT, HOCHWERT } from '../src/sim/burg.js';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CLIPS, pose, bildzeit } from '../src/render/bewegung.js';
import { skelett, index } from '../src/render/skelett.js';
import { lesen, AUS_BLENDER } from '../src/render/figuren.js';
import { ARTEN, GESTALTEN } from '../src/render/baum.js';
import { AZ } from '../src/render/laub.js';
import { lese, pflanzeGeo, bauGeo, gestalten } from '../src/render/asset.js';
import { OBJEKT } from '../src/render/materialien.js';
import { zerlege, stilVon, FORMEN } from '../src/render/gebaeude.js';
import { NEU, ALTE, WARE } from '../src/sim/bau.js';
import { UNITS, BUILDINGS } from '../src/sim/data.js';

const ort = (w) => (w ? (Array.isArray(w) ? w.slice(0, 3) : w.p || w.o) : null);

test('Jede Einheit hat ein gebackenes Modell mit drei Stufen und gültigen Knochen', () => {
  const da = new Set(readdirSync('public/modelle').map((f) => f.replace('.bin', ''))); for (const t of [...Object.keys(UNITS).filter((t) => !UNITS[t].see), 'deer', 'gunner']) assert.ok(da.has(t) !== AUS_BLENDER.includes(t), `Modell ${t} fehlt oder liegt doppelt vor`);
  for (const t of da) { const b = readFileSync(`public/modelle/${t}.bin`), m = lesen(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = skelett(t).length; assert.ok(m.k.varianten.length >= 1);
    for (const v of m.k.varianten) { assert.equal(v.lods.length, 3, t); const T = v.lods.map((l) => l.ni / 3); assert.ok(T[0] > T[1] && T[1] > T[2], `${t} ${T}`); for (const l of v.lods) { const d = new Uint8Array(m.buf, m.v0 + l.v * 24, l.nv * 24); for (let i = 0; i < l.nv; i += 7) for (let k = 0; k < 4; k++) assert.ok(d[i * 24 + 16 + k] < n || !d[i * 24 + 20 + k], `${t}: Knochen außerhalb`); } } }
});
test('Schiffe aus Blender: Rumpf mit Bauphasen, gesetzte und geborgene Segel, je zwei Stufen; Stege und Fischerboot', async () => {
  const o = await lese(new Uint8Array(readFileSync(new URL('../public/assets/models/landschaft/schiffe.glb', import.meta.url))).buffer), dreiecke = (n) => (assert.ok(o[n], n), o[n].geometry.index.count / 3); for (const n of ['steg', 'stegkopf', 'fischerboot']) assert.ok(dreiecke(n) < 3500, n);
  for (const t in UNITS) if (UNITS[t].see) { for (const s of ['', '_segel', '_gerefft']) assert.ok(dreiecke(t + s) > dreiecke(`${t}${s}_b`) * 1.5, t + s); assert.ok(dreiecke(t) < 11500, t); const g = bauGeo(o[t]), P = Object.entries(g.attributes).find(([k]) => /vs/i.test(k))?.[1]; assert.ok(P, Object.keys(g.attributes).join()); const w = new Set(); for (let i = 0; i < P.count; i++) w.add(Math.round(P.getX(i) * 20)); assert.ok(w.size > 8, `${t}: ${w.size} Bauphasen`); }
});
test('Siedler und Musketiere aus Blender: jede Gestalt mit drei Stufen, gültigen Knochen und Kleidung für jedes Zeitalter', async () => {
  for (const t of AUS_BLENDER) {
    const G = gestalten(await lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/figuren/${t}.glb`, import.meta.url))).buffer), index(skelett(t))), n = skelett(t).length; assert.ok(G.length >= 8, `${t}: ${G.length} Gestalten`);
    for (const v of G) { assert.ok(v?.name, `${t}: Lücke in der Nummerierung`); assert.equal(v.lods.length, 3, v.name); const T = v.lods.map((l) => l.tri); assert.ok(T[0] <= 11100 && T[1] <= 2900 && T[2] <= 900 /* Säge, Schaufel und Zange zählen mit */ && T[0] > T[1] && T[1] > T[2], `${v.name} ${T}`);
      for (const { geo } of v.lods) { const B = geo.attributes.aB.array, W = geo.attributes.aW.array, P = geo.attributes.position.array; for (let i = 0; i < B.length; i += 4) { assert.ok(B[i] < n && B[i + 1] < n && B[i + 2] < n, `${v.name}: Knochen außerhalb`); assert.equal(W[i] + W[i + 1] + W[i + 2], 255, `${v.name}: Gewichte`); } for (let i = 1; i < P.length; i += 4) assert.ok(Math.abs(P[i]) < 32000, `${v.name}: Punkt außerhalb`); } }
    for (const civ of ['', ...new Set(G.map((v) => v.civ).filter(Boolean))]) for (let a = 0; a < 5; a++) assert.ok(G.some((v) => v.civ === civ && v.ab <= a && v.bis >= a), `${t}: ${civ || 'alle'} ohne Kleidung in Zeitalter ${a}`);
  }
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
test('Gebäude aus Blender: alle Arten mit Bauphasen, Schäden, Fernstufe und Bildern', async () => {
  const da = (p) => assert.ok(existsSync(new URL('../public/assets/' + p, import.meta.url)), p); for (const g of WARE) da(`icons/waren/${g}.webp`);
  const teile = async (n) => lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/gebaeude/${n}.glb`, import.meta.url))).buffer), haus = [0, 1, 2, 3, 4].map((e) => `house${e}`); assert.deepEqual(Object.keys(BUILDINGS).filter((t) => !(t in NEU) && !(t in ALTE)), []);
  for (const t in BUILDINGS) da(`icons/gebaeude/${t}.webp`);
  for (const t of [...Object.keys(BUILDINGS).filter((t) => !BUILDINGS[t].wall && t !== 'house'), ...haus]) {
    const h = haus.includes(t), D = BUILDINGS[h ? 'house' : t], S = zerlege(await teile(t)); assert.ok(Object.keys(S).length, t); if (h) assert.equal(Object.keys(S).length, FORMEN, t); else assert.ok(S[stilVon(S, D.age)] && S[stilVon(S, 4)], `${t}: kein Stil`);
    for (const [st, q] of Object.entries(S)) {
      const w = `${t} Stil ${st}`; assert.ok(q.a && q.b, w); const n = q.a.index.count / 3, f = q.b.index.count / 3; assert.ok(n < (D.size > 4 ? 33000 : 30000) && f < 13000 && f < n, `${w}: ${n} und ${f} Dreiecke`); const V = q.a.attributes.aVs.array, ph = new Set(), sch = new Set(); for (let i = 0; i < V.length; i += 4) { ph.add(V[i]); sch.add(V[i + 1]); assert.ok(V[i + 2] < 4, `${w}: Farbgruppe`); }
      assert.ok(ph.size > 3, `${w}: nur ${ph.size} Bauphasen`); assert.ok(sch.size > 1, `${w}: ohne Schadensteile`); for (const m of q.a.attributes.aMat.array) if (m % 32 > OBJEKT.length) assert.fail(`${w}: Material ${m}`);
      const s = D.size / 2 + 0.6, B = q.a.boundingBox; assert.ok(B.max.x < s && B.min.x > -s && B.max.z < s && B.min.z > -s, `${w} ragt hinaus: ${JSON.stringify(B)}`); for (const p of q.teile) assert.ok(['dreh', 'pendel', 'hub'].includes(p.weise) && p.tempo, w);
    }
  }
});
test('Burg: alle Teile mit Fernstufe, Wehrgang in Höhe der Regeln', async () => {
  const lad = async (n) => lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/gebaeude/${n}.glb`, import.meta.url))).buffer), T = Object.assign({}, ...(await Promise.all(['burgmauer', 'treppe', 'burgturm', 'burgtor'].map(lad))));
  for (const n of ['kern', 'seite', 'zinne', 'schraeg', 'treppe', 'eckturm', 'turmzinne', 'rundturm', 'rundzinne', 'kanonenturm']) { const a = T[`stein_${n}`], b = T[`stein_${n}_b`]; assert.ok(a && b, n); assert.ok(bauGeo(b).index.count < bauGeo(a).index.count / 3, `${n}: Fernstufe zu schwer`); }
  for (const n of ['stein_gerade', 'stein_schraeg', 'gatter_gerade', 'gatter_schraeg']) assert.ok(T[n], n);
  for (const n of ['stein_kern', 'stein_treppe', 'stein_kern_b']) assert.ok(Math.abs(bauGeo(T[n]).boundingBox.max.y - BURGWERT.hoch) < (n === 'stein_treppe' ? 0.45 : 0.03), n);
});
test('Hohe und niedrige Mauer: alle Teile mit Fernstufe, Höhe passt zu den Regeln', async () => {
  const lad = async (n) => lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/gebaeude/${n}.glb`, import.meta.url))).buffer), [H, T, N] = await Promise.all(['hochmauer', 'hochtor', 'niedermauer'].map(lad));
  for (const n of ['kern', 'seite', 'zinne', 'schraeg', 'treppe', 'eckturm', 'turmzinne', 'rundturm', 'rundzinne', 'kanonenturm', 'stiege']) assert.ok(H[`stein_${n}`] && H[`stein_${n}_b`], n); for (const n of ['stein_gerade', 'stein_schraeg', 'gatter_gerade', 'gatter_schraeg']) assert.ok(T[n], n);
  assert.ok(Math.abs(bauGeo(H.stein_kern).boundingBox.max.y - HOCHWERT.hoch) < 0.03); const s = bauGeo(H.stein_stiege).boundingBox; assert.ok(s.min.y > BURGWERT.hoch - 0.06 && s.max.z < 0.62); for (const n of ['pfosten', 'stueck']) { const b = bauGeo(N[`stein_${n}`]).boundingBox.max.y; assert.ok(b > 0.6 && b < 0.95, n); assert.ok(N[`stein_${n}_b`]); }
});
test('Mauer und Tor: alle Bauteile vorhanden, Maße passen zueinander', async () => {
  const [W, G] = await Promise.all(['wall', 'gate'].map(async (n) => lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/gebaeude/${n}.glb`, import.meta.url))).buffer))), box = (m) => { assert.ok(m); return bauGeo(m).boundingBox; };
  for (const s of ['holz', 'stein']) { const p = box(W[`${s}_pfosten`]), v = box(W[`${s}_stueck`]); assert.ok(p.max.y > v.max.y - 0.25 && v.min.z < 0.15 && v.max.z > 0.44 && v.max.z < 0.6, s); }
  for (const [r, L] of [['gerade', 3], ['schraeg', 4.243]]) { for (const s of ['holz', 'stein']) { const b = box(G[`${s}_${r}`]); assert.ok(b.max.x > L / 2 - 0.15 && b.max.x < L / 2 + 0.25, `${s} ${r} ${b.max.x}`); } const f = box(G[`fluegel_${r}`]); assert.ok(Math.abs(f.max.x - (L - 1.6) / 2) < 0.06 && f.min.x > -0.06, r); } assert.ok(box(G.riegel).max.x > 0.8);
});
test('Die knappe Lichtformel findet alle Bausteine von three.js und gilt nur auf Niedrig und Mittel', async () => {
  const { ShaderLib } = await import('three'), { licht, lochen, TEXTUR } = await import('../src/render/shared.js'), neu = () => ({ fragmentShader: ShaderLib.standard.fragmentShader }), alt = TEXTUR.fein;
  try {
    TEXTUR.fein = true; const a = neu(); licht(a); assert.equal(a.fragmentShader, ShaderLib.standard.fragmentShader);
    TEXTUR.fein = false; const b = neu(); licht(b); assert.ok(!b.fragmentShader.includes('#include <lights_fragment_begin>')); assert.match(b.fragmentShader, /getShadow\(/);
    const c = { fragmentShader: ShaderLib.depth.fragmentShader }; lochen(c, true, true); assert.match(c.fragmentShader, /loch\(\);/);
  } finally { TEXTUR.fein = alt; }
});
