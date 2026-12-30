// Gelände, Wasser, Vegetation, Rohstoffe, Kriegsnebel und Bodenspuren.
import { mitte } from '../sim/feld.js';
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { rng, fbm } from '../sim/map.js';
import { F } from '../sim/sim.js';
import { U, SUN } from './shared.js';
import { Geo, HOLZ } from './geo.js';
import { plast } from './stoff.js';
import { Wald } from './wald.js';
import { GESTALTEN } from './baum.js';
import { form } from './asset.js';
import { Staemme, winkel } from './staemme.js';
import { versatz, mineDreh, liegt, FAELLEN, ENTASTEN } from '../sim/beruf.js';
import { bodenMat, wasserMat, Wiese } from './boden.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();
const FLUT = 0.96; // so hoch steigt das Wasser bei einer Überschwemmung
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const comp = (x, y, z, rx, ry, rz, s, sy = s) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s, sy, s));

/** Vorrat an Instanzen, der bei Bedarf um weitere Meshes wächst */
class Pool {
  constructor(group, geo, mat, cap, sphere) { Object.assign(this, { group, geo, mat, cap, sphere, list: [], free: [] }); }
  take() {
    if (this.free.length) return this.free.pop(); let m = this.list[this.list.length - 1];
    if (!m || m.count >= m.cap) { const cap = this.list.length ? Math.max(48, this.cap >> 1) : this.cap; m = new THREE.InstancedMesh(this.geo, this.mat, cap); m.cap = cap; m.count = 0; m.castShadow = m.receiveShadow = true; if (this.sphere) { m.setColorAt(0, COL.set(0xffffff)); m.boundingSphere = this.sphere; } else m.frustumCulled = false; this.group.add(m); this.list.push(m); }
    return { m, id: m.count++ };
  }
}
export class World {
  constructor(scene, sim, r) {
    this.scene = scene; this.wald = new Wald(scene, r); this.q = 2; this.sim = sim; this.group = new THREE.Group(); scene.add(this.group);
    this.falling = [];
    this.rect = null; this.makeMaps(); this.makeTerrain(); this.makeWater(); this.makePlants(); this.makeResources();
  }
  /** Grafikstufe: Bodenmaterial, Dichte der Wiese */
  stufe(q, pflanzen = q) { this.q = pflanzen; this.wiese.stufe = pflanzen; this.wald.dirty = true; if (this.bm !== q) { this.bm = q; this.terrain.material.dispose(); this.terrain.material = bodenMat(q); } }
  /** Bauplätze in Kanal 3: dort wächst nichts, der Boden ist festgetreten. Wald in Kanal 2: Laub und Nadeln liegen am Boden */
  bauten() { const W = this.WS, d = this.wear; for (let i = 3; i < d.length; i += 4) d[i] = 0; const put = (x, z, a, r, voll = 255) => { for (let b = Math.max(0, Math.floor((z - a - r) * 2)); b <= Math.min(W - 1, (z + a + r) * 2); b++) for (let c = Math.max(0, Math.floor((x - a - r) * 2)); c <= Math.min(W - 1, (x + a + r) * 2); c++) { const e = Math.max(Math.abs((c + 0.5) / 2 - x), Math.abs((b + 0.5) / 2 - z)) - a, k = Math.max(0, Math.min(1, 1 - e / r)) * voll, i = (b * W + c) * 4 + 3; if (k > d[i]) d[i] = k; } }; for (const b of this.sim.buildings) if (b.cells) for (const [x, z] of b.cells) put(x, z, 0.35, 0.5); else { put(b.x, b.z, b.size / 2 - 0.15, 0.9); if (b.feld) b.feld.s.forEach((q, i) => { if (q !== -1) put(...mitte(b.feld, i), 0.45, 0.4, 170); }); } this.wearDirty = true; this.raeumen(); }
  /** Auf Äckern stehen weder Farne noch Steine */
  raeumen() { const A = this.sim.acker, an = (x, z) => [-0.4, 0.4].some((a) => [-0.4, 0.4].some((b) => A[((z + b) | 0) * N + ((x + a) | 0)])); for (const d of this.unterholz || []) d.weg = an(d.x, d.z); for (const m of this.steine || []) m.weg = m.at.map((q) => an(q[0], q[1])); this.wald.dirty = true; this.siebAlt = null; }
  makeMaps() {
    this.fogData = new Uint8Array(F * F); this.fogCur = new Float32Array(F * F);
    this.fogTex = new THREE.DataTexture(this.fogData, F, F, THREE.RedFormat); this.fogTex.magFilter = this.fogTex.minFilter = THREE.LinearFilter;
    U.uFog.value = this.fogTex;
    this.WS = N * 2; this.wear = new Uint8Array(this.WS * this.WS * 4);
    this.wearTex = new THREE.DataTexture(this.wear, this.WS, this.WS); this.wearTex.magFilter = this.wearTex.minFilter = THREE.LinearFilter; this.wearTex.needsUpdate = true;
    U.uWear.value = this.wearTex;
    this.groundData = new Uint8Array(N * N * 4); this.groundTex = new THREE.DataTexture(this.groundData, N, N); this.groundTex.magFilter = this.groundTex.minFilter = THREE.LinearFilter; U.uGround.value = this.groundTex; this.ground();
  }
  /** Trägt Trampelspuren (Kanal 0) oder Brandflecken (Kanal 1) in den Boden ein. */
  paint(x, z, r, ch, amt) {
    const W = this.WS, cx = x * 2, cz = z * 2, q = r * 2;
    for (let b = Math.max(0, Math.floor(cz - q)); b <= Math.min(W - 1, cz + q); b++) for (let a = Math.max(0, Math.floor(cx - q)); a <= Math.min(W - 1, cx + q); a++) {
      const d = Math.hypot(a + 0.5 - cx, b + 0.5 - cz) / q; if (d >= 1) continue;
      const i = (b * W + a) * 4 + ch; this.wear[i] = Math.min(255, this.wear[i] + amt * (1 - d * d));
    }
    this.wearDirty = true;
  }
  /** Bodenarten der Sandbox in die Textur übertragen */
  ground() { const g = this.sim.map.ground, d = this.groundData; d.fill(0); if (g) for (let i = 0; i < g.length; i++) if (g[i]) d[i * 4 + g[i] - 1] = 255; this.wege(true); this.groundTex.needsUpdate = true; if (this.steine) this.plant(0, 0, N, N); }
  /** Gebaute Straßen: Pflaster in Kanal 2 der Bodenarten, festgetretene Erde als Trampelspur darunter und am Rand */
  wege(alles) {
    const A = this.sim.weg, alt = (this.wegAlt ||= new Uint8Array(N * N)), g = this.sim.map.ground, W = this.WS; let x0 = N, z0 = N, x1 = -1, z1 = -1; this.wegV = (this.wegV || 0) + 1;
    for (let i = 0; i < A.length; i++) {
      if (alles && A[i] === 2) this.groundData[i * 4 + 2] = 255; if (A[i] === alt[i]) continue; const x = i % N, z = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      this.groundData[i * 4 + 2] = A[i] === 2 || g?.[i] === 3 ? 255 : 0; for (const o of [0, 1, W, W + 1]) this.wear[(z * 2 * W + x * 2 + o) * 4] = A[i] ? 255 : 70; alt[i] = A[i];
    }
    if (x1 < 0) return; this.groundTex.needsUpdate = this.wearTex.needsUpdate = true; if (this.steine && !alles) this.plant(x0, z0, x1 + 1, z1 + 1);
  }
  /** Merkt sich den geänderten Ausschnitt; einmal je Bild werden Netz, Wasser und Pflanzen angepasst */
  land(e) { const r = this.rect; this.rect = r ? { x0: Math.min(r.x0, e.x0), z0: Math.min(r.z0, e.z0), x1: Math.max(r.x1, e.x1), z1: Math.max(r.z1, e.z1) } : { x0: e.x0, z0: e.z0, x1: e.x1, z1: e.z1 }; }
  reshape({ x0, z0, x1, z1 }) {
    const W = N + 1, h = this.sim.map.h, { position: p, normal: n } = this.terrain.geometry.attributes, at = (x, z) => h[Math.min(N, Math.max(0, z)) * W + Math.min(N, Math.max(0, x))];
    for (let z = Math.max(0, z0 - 1); z <= Math.min(N, z1 + 2); z++) for (let x = Math.max(0, x0 - 1); x <= Math.min(N, x1 + 2); x++) { const i = z * W + x, a = at(x - 1, z) - at(x + 1, z), b = at(x, z - 1) - at(x, z + 1), l = Math.hypot(a, 2, b); p.setY(i, h[i]); n.setXYZ(i, a / l, 2 / l, b / l); }
    p.needsUpdate = n.needsUpdate = true; this.waterTex.image.data.set(h); this.waterTex.needsUpdate = true; this.plant(x0, z0, x1 + 1, z1 + 1);
    const hit = (d) => d.x >= x0 - 1 && d.x <= x1 + 2 && d.z >= z0 - 1 && d.z <= z1 + 2;
    for (const d of this.slot.values()) if (hit(d)) { d.y = this.sim.h(d.x, d.z) - 0.05; if (!d.m) { this.wald.dirty = true; continue; } d.m.setMatrixAt(d.id, comp(d.x, d.y, d.z, 0, d.ry, 0, d.s, d.sy)); d.m.instanceMatrix.needsUpdate = true; }
    for (const c of this.chests.values()) c.position.y = this.sim.h(c.position.x, c.position.z);
    for (const { q, m } of this.sites) m.position.y = this.sim.h(q.x, q.z); this.bridges();
  }
  /** Steine und Unterholz folgen dem Boden; auf Straßen und unter Wasser wächst nichts */
  plant(x0, z0, x1, z1) {
    const g = this.sim.map.ground, ein = (x, z) => x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1; for (const m of this.steine) { let any = false; m.at.forEach(([x, z, q], i) => { if (!ein(x, z)) return; const y = this.sim.map.heightAt(x, z), k = this.sim.weg[(z | 0) * N + (x | 0)] ? 3 : g ? g[(z | 0) * N + (x | 0)] : 0; M.copy(q); M.elements[13] += y; (k === 3 ? ZERO : M).toArray(m.lage, i * 16); any = true; }); if (any) this.siebAlt = null; }
    for (const d of this.unterholz) if (ein(d.x, d.z)) { const y = this.sim.map.heightAt(d.x, d.z), k = this.sim.weg[(d.z | 0) * N + (d.x | 0)] || (g ? g[(d.z | 0) * N + (d.x | 0)] : 0); d.y = y < (d.klein === 'schilf' ? -0.5 : 0.3) || k ? -40 : y - 0.03; } this.wald.dirty = true;
  }
  /** Bohlen über alle Brückenfelder */
  bridges() {
    const d = this.sim.map.deck; if (!d) return; let n = 0; for (const v of d) n += v; if (!n && !this.deckM) return;
    if (!this.deckM || this.deckM.instanceMatrix.count < n) { this.deckM?.removeFromParent(); const g = new Geo(); for (let i = 0; i < 4; i++) g.kasten(1.0, 0.09, 0.225, (i % 3) * 0.012, 0.36 + (i % 2) * 0.008, -0.375 + i * 0.25, i % 2 ? 0x8d6a45 : 0x7a5838, HOLZ, 0.018); for (const x of [-0.36, 0.36]) { g.kasten(0.1, 0.12, 1.02, x, 0.25, 0, 0x5b4129, HOLZ, 0.015); g.cyl(0.075, 0.09, 3, x, -1.2, 0, 0x4b3524, HOLZ, 8); } this.deckM = new THREE.InstancedMesh(g.build(), plast({ fuss: 0 }), n + 200); this.deckM.frustumCulled = false; this.deckM.castShadow = this.deckM.receiveShadow = true; this.group.add(this.deckM); }
    let k = 0; d.forEach((v, i) => { if (v) { const x = (i % N) + 0.5, z = ((i / N) | 0) + 0.5; this.deckM.setMatrixAt(k++, comp(x, Math.max(0, this.sim.map.heightAt(x, z) - 0.38), z, 0, 0, 0, 1)); } }); this.deckM.count = k; this.deckM.instanceMatrix.needsUpdate = true;
  }
  makeTerrain() {
    const g = new THREE.PlaneGeometry(N, N, N, N); g.rotateX(-Math.PI / 2); g.translate(N / 2, 0, N / 2);
    const p = g.attributes.position, h = this.sim.map.h;
    for (let i = 0; i < p.count; i++) p.setY(i, h[i]);
    g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, bodenMat(2));
    m.receiveShadow = true; m.renderOrder = 0.6; this.group.add(m); this.terrain = m; // nach allem, was ihn verdeckt
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x04090b, fog: false }));
    deep.position.set(N / 2, -2.75, N / 2); this.group.add(deep);
  }
  makeWater() {
    const W = N + 1, d = new Float32Array(this.sim.map.h);
    const t = this.waterTex = new THREE.DataTexture(d, W, W, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; t.magFilter = t.minFilter = THREE.NearestFilter;
    this.uH = { value: t }; const mat = wasserMat(this.uH);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat); m.position.set(N / 2, 0, N / 2); m.renderOrder = 1; this.group.add(m); this.wasser = m;
  }
  /** Hochwasser: der Spiegel steigt und fällt langsam mit dem Ereignis */
  flut(dt) {
    const e = this.sim.players.map((p) => p.w?.er?.aktiv.find((q) => q.k === 'flut')).find(Boolean), T = this.sim.tick, z = e ? FLUT * Math.min(1, (T - e.von) / 200, Math.max(0, (e.bis - T) / 200)) : 0, m = this.wasser, y = m.position.y + (z - m.position.y) * Math.min(1, dt * 2); if (Math.abs(y - m.position.y) < 1e-5 && y < 1e-3) return; m.position.y = m.material.uniforms.uFlut.value = y;
  }

  /** Unterholz, Schilf, Felsen, Findlinge und gefallene Stämme; alles aus der Kennzahl der Karte gestreut */
  makePlants() {
    const s = this.sim, R = rng(s.seed + 5), W = this.WS; this.wiese = new Wiese(this.scene, this.uH); this.unterholz = []; const bäume = s.res.filter((r) => r.type === 'tree'), hang = (x, z) => Math.abs(s.h(x + 0.6, z) - s.h(x - 0.6, z)) + Math.abs(s.h(x, z + 0.6) - s.h(x, z - 0.6)), frei = (x, z) => !(s.occ[(z | 0) * N + (x | 0)]);
    for (const t of bäume) this.waldboden(t); const dichte = (x, z) => this.wear[((z * 2) | 0) * W * 4 + ((x * 2) | 0) * 4 + 2] / 255;
    const setze = (klein, x, z, s0, y) => { const d = { klein, x, z, y: y ?? s.h(x, z) - 0.03, ry: R() * 6.28, s: s0, sy: s0 * (0.85 + R() * 0.3), c: [0.85 + R() * 0.35, 0.88 + R() * 0.24, 0.8 + R() * 0.3], ph: R() }; this.unterholz.push(d); this.wald.add('u' + this.unterholz.length, d); };
    // Farne und Büsche am Waldrand und zwischen den Stämmen, einzelne Büsche auf der Wiese
    for (const t of bäume) { if (R() < 0.5) { const a = R() * 6.28, r = 0.7 + R() * 1.3, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (s.h(x, z) > 0.4 && frei(x, z)) setze(R() < 0.6 ? 'farn' : R() < 0.6 ? 'busch' : 'busch2', x, z, 0.6 + R() * 0.55); } }
    for (let i = 0; i < 420; i++) { const x = 3 + R() * (N - 6), z = 3 + R() * (N - 6); if (s.h(x, z) > 0.55 && frei(x, z) && fbm(x * 0.07, z * 0.07, 50) > 0.5) setze(R() < 0.6 ? 'busch' : 'busch2', x, z, 0.6 + R() * 0.6); }
    for (let i = 0, n = 0; i < 26000 && n < 900; i++) { const x = 2 + R() * (N - 4), z = 2 + R() * (N - 4), h = s.h(x, z); if (h < 0.12 && h > -0.32 && fbm(x * 0.13, z * 0.13, 61) > 0.52) { n++; setze('schilf', x, z, 0.65 + R() * 0.55); } }
    // Felsen in drei Formen, größere an Hängen, Kiesel am Ufer
    const mat = plast({ platz: true, fuss: 0.22 }), L = Array.from({ length: 10 }, () => []), K = [[], [], []];
    for (let i = 0; i < 15000; i++) { const x = 2 + R() * (N - 4), z = 2 + R() * (N - 4), h = s.h(x, z), sl = hang(x, z), ufer = h > -0.55 && h < 0.4; if (h < -0.7 || !frei(x, z)) continue; const w = sl > 0.7 ? 0.16 : ufer ? 0.2 : 0.012; if (R() > w) continue; const k = ufer && sl < 0.7 ? 0.14 + R() * R() * 0.6 : 0.3 + R() * R() * (sl > 0.7 ? 1.9 : 0.9); const q = (R() * 5) | 0; /* kleine Steine kommen mit der leichten Stufe aus */ L[k > 0.42 ? q : q + 5].push([x, z, comp(x, -0.03, z, (R() - 0.5) * 0.4, R() * 6.28, (R() - 0.5) * 0.4, k, k * (0.75 + R() * 0.5)).clone(), COL.setHSL(0.08 + R() * 0.05, 0.05 + R() * 0.09, 0.4 + R() * 0.2).clone()]); }
    const streu = (g, l, schatten = true) => { const m = new THREE.InstancedMesh(g, mat, Math.max(1, l.length)); m.at = l; m.count = l.length; m.lage = new Float32Array(l.length * 16); l.forEach(([x, z, q, c], i) => { M.copy(q); M.elements[13] += s.h(x, z); M.toArray(m.lage, i * 16); m.setMatrixAt(i, M); m.setColorAt(i, c); }); m.frustumCulled = false; m.castShadow = schatten; m.receiveShadow = true; this.group.add(m); return m; };
    // Klippen an den steilsten Hängen, Vorderseite talwärts
    for (let i = 0; i < 9000 && K[0].length + K[1].length + K[2].length < 70; i++) { const x = 4 + R() * (N - 8), z = 4 + R() * (N - 8), dx = s.h(x + 0.8, z) - s.h(x - 0.8, z), dz = s.h(x, z + 0.8) - s.h(x, z - 0.8); if (Math.hypot(dx, dz) < 1.15 || s.h(x, z) < 0.3 || !frei(x, z) || K.some((l) => l.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3))) continue; const g = 0.75 + R() * 0.55; K[(R() * 3) | 0].push([x, z, comp(x, -0.25, z, 0, Math.atan2(-dx, -dz), 0, g, g * (0.8 + R() * 0.45)).clone(), COL.setHSL(0.09, 0.06, 0.5 + R() * 0.12).clone()]); }
    this.steine = [...L.map((l, i) => streu(form('landschaft/felsen', `fels_${i % 5}_${i < 5 ? 'a' : 'b'}`), l, i < 5)), ...K.map((l, i) => streu(form('landschaft/felsen', `klippe_${i}_a`), l))];
    // Gefallene Stämme mit Moos und Pilzen, Astwerk im Wald
    const F = [[], [], []]; for (let i = 0; i < 4000 && F[0].length + F[1].length + F[2].length < 80; i++) { const t = bäume[(R() * bäume.length) | 0]; if (!t) break; const a = R() * 6.28, x = t.x + Math.cos(a) * 1.8, z = t.z + Math.sin(a) * 1.8; if (s.h(x, z) < 0.45 || !frei(x, z) || hang(x, z) > 0.4) continue; F[(R() * 3) | 0].push([x, z, comp(x, -0.02, z, 0, R() * 6.28, 0, 0.7 + R() * 0.5).clone(), COL.setHSL(0.09, 0.1, 0.8 + R() * 0.2).clone()]); } F.forEach((l, i) => this.steine.push(streu(form('landschaft/holz', `stamm_${i}_a`), l)));
  }
  /** Nur Steine im Bild (samt Schattenwurf ins Bild) an die Grafikkarte geben; neu, sobald sich Kamera oder Boden ändern */
  siebe(cam, fr) {
    const e = cam.matrixWorld.elements, key = e[12] + e[13] * 3 + e[14] * 7 + e[8] * 11 + e[9] * 13; if (key === this.siebAlt) return; this.siebAlt = key; const b = (this.kugel ||= new THREE.Sphere(new THREE.Vector3(), 4)), sx = (-SUN.x / SUN.y) * 0.7, sz = (-SUN.z / SUN.y) * 0.7;
    for (const m of this.steine) { const L = m.lage, a = m.instanceMatrix.array, f = m.instanceColor?.array; let n = 0; for (let i = 0; i < m.at.length; i++) { const o = i * 16; if (!L[o + 5] || m.weg?.[i]) continue; /* verdeckt von einer Straße */ b.center.set(L[o + 12] + sx, L[o + 13] + 0.7, L[o + 14] + sz); if (!fr.intersectsSphere(b)) continue; for (let k = 0; k < 16; k++) a[n * 16 + k] = L[o + k]; if (f) { const c = m.at[i][3]; f[n * 3] = c.r; f[n * 3 + 1] = c.g; f[n * 3 + 2] = c.b; } n++; } m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; if (f) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true; } } }
  }
  waldboden(t) { this.paint(t.x, t.z, 2.1, 2, 95); }

  makeResources() {
    const s = this.sim, R = rng(s.seed + 8), trees = s.res.filter((r) => r.type === 'tree');
    this.slot = new Map();
    // Waldarten bilden große Bestände mit gemischten Rändern; Ziffern wie ARTEN in baum.js, selten ein toter Baum
    this.kindAt = (x, z) => { const f = fbm(x * 0.05, z * 0.05, 321) + (R() - 0.5) * 0.09, g = fbm(x * 0.08, z * 0.08, 99) + (R() - 0.5) * 0.1; if (R() < 0.012) return 7; return f < 0.47 ? (g < 0.42 ? 0 : g < 0.52 ? 2 : 1) : g < 0.44 ? 4 : g < 0.5 ? 5 : g < 0.555 ? 6 : 3; }; this.R = R;
    this.addTree = (t, k) => { const [vx, vz] = versatz(t), d = { k, v: (R() * GESTALTEN) | 0, x: t.x + vx, z: t.z + vz, ry: R() * 6.28, s: 0.78 + R() * 0.34, sy: 0.8 + R() * 0.38, c: [0.84 + R() * 0.32, 0.88 + R() * 0.22, 0.8 + R() * 0.3], ph: R() }; d.y = s.h(d.x, d.z) - 0.05; this.slot.set(t.id, d); if (liegt(t)) this.liegend(t, d); if (!liegt(t) || t.k < FAELLEN + ENTASTEN) this.wald.add(t.id, d); return d; };
    this.staemme = new Staemme(this.group); this.stumpf = []; trees.forEach((t) => this.addTree(t, this.kindAt(t.x, t.z)));
    const mk = (g, n) => { const m = new THREE.InstancedMesh(g, plast({ platz: true, fuss: 0 }), n); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m; }, pool = (d, name, n) => new Pool(this.group, form(`landschaft/${d}`, name), plast({ fuss: 0.15 }), n), pools = { mine: [0, 1, 2].map((i) => pool('mine', `mine_${i}_a`, 24)), crate: [pool('dinge', 'kiste_0_a', 200)] };
    this.stumps = [0, 1, 2].map((i) => mk(form('landschaft/holz', `stumpf_${i}_b`), 600)); this.stumpf.forEach((d) => this.stumpfen(d)); this.stumpf = null; // Hunderte zugleich: leichte Stufe
    this.addSmall = (r) => {
      if (r.type === 'berry') { const d = { klein: 'beere', x: r.x, z: r.z, y: s.h(r.x, r.z) - 0.04, ry: R() * 6.28, s: 0.95 + R() * 0.25, sy: 0.95 + R() * 0.25, c: [1, 1, 1], ph: R() }; this.slot.set(r.id, d); this.wald.add(r.id, d); return d; }
      const p = pools[r.type][r.id % pools[r.type].length], { m, id } = p.take(), d = { p, m, id, x: r.x, z: r.z, y: s.h(r.x, r.z) - 0.04, ry: r.type === 'mine' ? mineDreh(r) : R() * 6, s: r.type === 'mine' ? 1 : 0.95 + R() * 0.12, sy: 1 }; d.sy = d.s; m.setMatrixAt(id, comp(d.x, d.y, d.z, 0, d.ry, 0, d.s)); this.slot.set(r.id, d); return d;
    };
    for (const r of s.res) if (pools[r.type] || r.type === 'berry') this.addSmall(r);
    // Schatztruhen
    const chest = form('landschaft/dinge', 'truhe_0_a'), cm = plast({ fuss: 0.1 });
    // Handelsplätze: Steinkreis und Wegweiser, bis ein Posten darauf steht
    const sgeo = form('landschaft/dinge', 'handelsplatz_0_a'), smat = plast({ platz: true, fuss: 0.2 });
    this.sites = s.sites.map((q) => { const m = new THREE.Mesh(sgeo, smat); m.position.set(q.x, s.h(q.x, q.z), q.z); m.castShadow = m.receiveShadow = true; this.group.add(m); this.paint(q.x, q.z, 2.4, 0, 150); return { q, m }; });
    this.chests = new Map();
    this.addChest = (t) => { if (this.chests.has(t.id)) return; const m = new THREE.Mesh(chest, cm); m.position.set(t.x, s.h(t.x, t.z), t.z); m.rotation.y = t.id; m.scale.setScalar(1.25); m.castShadow = true; this.group.add(m); this.chests.set(t.id, m); }; s.treasures.forEach(this.addChest); this.bridges(); this.bauten();
  }
  addRes(e) { if (!e || this.slot.has(e.id) || e.type === 'deer') return; const d = e.type === 'tree' ? this.addTree(e, this.kindAt(e.x, e.z)) : this.addSmall(e); if (e.type === 'tree') this.waldboden(e); if (!d.m) return; d.m.instanceMatrix.needsUpdate = true; if (d.m.instanceColor) d.m.instanceColor.needsUpdate = true; }
  drop(d) { d.m.setMatrixAt(d.id, ZERO); d.m.instanceMatrix.needsUpdate = true; d.p.free.push({ m: d.m, id: d.id }); }
  removeRes(e, still) {
    const d = this.slot.get(e.id); if (!d) return; this.slot.delete(e.id);
    if (this.staemme.weg(e.id, still)) { const i = this.falling.findIndex((f) => f.id === e.id); if (i >= 0) this.falling.splice(i, 1); this.wald.del(e.id); return; }
    if (e.type === 'tree' && !still) this.falling.push({ d, id: e.id, t: 0, a: Math.random() * 6.28 });
    else if (d.m) this.drop(d); else this.wald.del(e.id);
  }
  stumpfen(d) { if (this.stumpf) return void this.stumpf.push(d); const m = this.stumps[(d.v ?? 0) % 3]; if (m.count < 600) { m.setMatrixAt(m.count++, comp(d.x, d.y + 0.04, d.z, 0, d.ry, 0, d.s * 1.1)); m.instanceMatrix.needsUpdate = true; } }
  /** Baum, der beim Aufbau der Welt schon liegt */
  liegend(t, d) { this.staemme.dazu(t, d, this.sim); d.fa = winkel(t.w); d.a = 1.5 + Staemme.lage(this.sim, d, t.w); this.stumpfen(d); }
  /** Gefällt: der Baum stürzt in seine Richtung und bleibt liegen, bis die Äste ab sind */
  faellt(t) { const d = this.slot.get(t.id); if (!d) return; this.staemme.dazu(t, d, this.sim); this.falling.push({ d, id: t.id, t: 0, a: winkel(t.w), bleibt: 1.5 + Staemme.lage(this.sim, d, t.w) }); }
  /** Axthieb: der Baum zittert kurz */
  hieb(id) { const d = this.slot.get(id); if (d && !d.m) { d.stoss = 1; d.fa = Math.random() * 6.28; this.wank = 1; this.wald.dirty = true; } }
  update(dt, fx, view) {
    this.flut(dt);
    if (this.wank > 0) { this.wank -= dt; for (const d of this.slot.values()) if (d.stoss) d.stoss = Math.max(0, d.stoss - dt * 2.4); this.wald.dirty = true; }
    if (view) { this.siebe(view.cam, view.frustum); this.wiese.update(view.look); this.wald.update(view.cam, view.frustum, view.r.domElement.height, this.q, SUN); }
    // umstürzende Bäume
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i], d = f.d; f.t += dt;
      const k = Math.min(1, f.t / 1.1), a = k * k * (f.bleibt || 1.5), sink = f.bleibt ? 0 : Math.max(0, f.t - 3.5) * 0.25;
      if (!f.hit && k >= 1) { f.hit = true; for (let j = 0; j < 8; j++) fx.dust(d.x + Math.sin(f.a) * j * 0.35, d.y + 0.1, d.z + Math.cos(f.a) * j * 0.35, 0.5); }
      d.a = a + (k >= 1 ? Math.max(0, 1.65 - f.t) * 0.06 * Math.sin(f.t * 22) : 0); d.fa = f.a; d.sink = sink; this.wald.dirty = true; if (f.bleibt && f.t > 1.7) { d.a = f.bleibt; this.falling.splice(i, 1); } else if (f.t > 6.5) { this.wald.del(f.id); this.falling.splice(i, 1); }
      if (!f.st) { f.st = true; this.stumpfen(d); }
    }
    if (view) { for (const e of this.staemme.L.values()) if (!e.kahl && e.t.k >= FAELLEN + ENTASTEN) { e.kahl = true; this.wald.del(e.t.id); if (e.d.a) for (let j = 0; j < 14; j++) fx.add(e.d.x + Math.sin(e.a) * j * 0.24, e.y + 0.3, e.d.z + Math.cos(e.a) * j * 0.24, Math.random() - 0.5, 0.7, Math.random() - 0.5, 1.1, 0.12, 0.09, 0.24, 0.34, 0.12, 0.9, 2.2); } this.staemme.update(dt, view.cam, this.sim); }
    if (this.rect) { const r = this.rect; this.rect = null; this.reshape(r); }
    // Sichtweite weich nachführen
    const { vis, explored } = this.sim, k = Math.min(1, dt * 5), c = this.fogCur, o = this.fogData;
    for (let i = 0; i < c.length; i++) { const t = vis[i] ? 255 : explored[i] ? 128 : 0; c[i] += (t - c[i]) * k; o[i] = c[i]; }
    this.fogTex.needsUpdate = true;
    if (this.bautenAlt) { this.bautenAlt = false; this.bauten(); }
    if (this.wearDirty) { this.wearTex.needsUpdate = true; this.wearDirty = false; }
  }
}
