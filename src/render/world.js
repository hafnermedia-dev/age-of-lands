// Gelände, Wasser, Vegetation, Rohstoffe, Kriegsnebel und Bodenspuren.
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { rng, fbm } from '../sim/map.js';
import { F } from '../sim/sim.js';
import { U, SUN } from './shared.js';
import { Geo, HOLZ, PLANK, BRICK, EISEN, PLAIN } from './geo.js';
import { plast } from './stoff.js';
import { Wald } from './wald.js';
import { GESTALTEN } from './baum.js';
import { MAT } from './materialien.js';
import { bodenMat, wasserMat, Wiese } from './boden.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();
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
  bauten() { const W = this.WS, d = this.wear; for (let i = 3; i < d.length; i += 4) d[i] = 0; const put = (x, z, a, r) => { for (let b = Math.max(0, Math.floor((z - a - r) * 2)); b <= Math.min(W - 1, (z + a + r) * 2); b++) for (let c = Math.max(0, Math.floor((x - a - r) * 2)); c <= Math.min(W - 1, (x + a + r) * 2); c++) { const e = Math.max(Math.abs((c + 0.5) / 2 - x), Math.abs((b + 0.5) / 2 - z)) - a, k = Math.max(0, Math.min(1, 1 - e / r)) * 255, i = (b * W + c) * 4 + 3; if (k > d[i]) d[i] = k; } }; for (const b of this.sim.buildings) if (b.cells) for (const [x, z] of b.cells) put(x, z, 0.35, 0.5); else put(b.x, b.z, b.size / 2 - 0.15, 0.9); this.wearDirty = true; }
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
  ground() { const g = this.sim.map.ground, d = this.groundData; d.fill(0); if (g) for (let i = 0; i < g.length; i++) if (g[i]) d[i * 4 + g[i] - 1] = 255; this.groundTex.needsUpdate = true; if (this.steine) this.plant(0, 0, N, N); }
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
    const g = this.sim.map.ground, ein = (x, z) => x >= x0 - 1 && x <= x1 + 1 && z >= z0 - 1 && z <= z1 + 1; for (const m of this.steine) { let any = false; m.at.forEach(([x, z, q], i) => { if (!ein(x, z)) return; const y = this.sim.map.heightAt(x, z), k = g ? g[(z | 0) * N + (x | 0)] : 0; M.copy(q); M.elements[13] += y; m.setMatrixAt(i, k === 3 ? ZERO : M); any = true; }); if (any) m.instanceMatrix.needsUpdate = true; }
    for (const d of this.unterholz) if (ein(d.x, d.z)) { const y = this.sim.map.heightAt(d.x, d.z), k = g ? g[(d.z | 0) * N + (d.x | 0)] : 0; d.y = y < (d.klein === 'schilf' ? -0.5 : 0.3) || k ? -40 : y - 0.03; } this.wald.dirty = true;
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
    m.receiveShadow = true; this.group.add(m); this.terrain = m;
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x04090b, fog: false }));
    deep.position.set(N / 2, -2.75, N / 2); this.group.add(deep);
  }
  makeWater() {
    const W = N + 1, d = new Float32Array(this.sim.map.h);
    const t = this.waterTex = new THREE.DataTexture(d, W, W, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; t.magFilter = t.minFilter = THREE.NearestFilter;
    this.uH = { value: t }; const mat = wasserMat(this.uH);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), mat); m.position.set(N / 2, 0, N / 2); m.renderOrder = 1; this.group.add(m);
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
    const mat = plast({ platz: true, fuss: 0.22 }), form = [1, 2, 3].map((k) => { const g = new Geo(); g.fels(0.42, 0, 0.12, 0, 0xffffff, k, 3, 0.72); if (k > 1) g.fels(0.2, 0.42, 0.03, 0.12, 0xe9e4da, k + 9, 2, 0.8); if (k > 2) g.fels(0.15, -0.36, 0.02, 0.25, 0xf4f0e8, k + 20, 2, 0.8); return g.build(); }), L = [[], [], []];
    for (let i = 0; i < 15000; i++) { const x = 2 + R() * (N - 4), z = 2 + R() * (N - 4), h = s.h(x, z), sl = hang(x, z), ufer = h > -0.55 && h < 0.4; if (h < -0.7 || !frei(x, z)) continue; const w = sl > 0.7 ? 0.16 : ufer ? 0.2 : 0.012; if (R() > w) continue; const k = ufer && sl < 0.7 ? 0.14 + R() * R() * 0.6 : 0.3 + R() * R() * (sl > 0.7 ? 1.9 : 0.9); L[(R() * 3) | 0].push([x, z, comp(x, -0.03, z, (R() - 0.5) * 0.4, R() * 6.28, (R() - 0.5) * 0.4, k, k * (0.75 + R() * 0.5)).clone(), COL.setHSL(0.08 + R() * 0.05, 0.05 + R() * 0.09, 0.4 + R() * 0.2).clone()]); }
    const streu = (g, l, schatten = true) => { const m = new THREE.InstancedMesh(g, mat, Math.max(1, l.length)); m.at = l; m.count = l.length; l.forEach(([x, z, q, c], i) => { M.copy(q); M.elements[13] += s.h(x, z); m.setMatrixAt(i, M); m.setColorAt(i, c); }); m.frustumCulled = false; m.castShadow = schatten; m.receiveShadow = true; this.group.add(m); return m; };
    this.steine = form.map((g, i) => streu(g, L[i]));
    // Gefallene Stämme mit Moos und Pilzen, Astwerk im Wald
    const st = new Geo(), rr = rng(12), P = Array.from({ length: 9 }, (_, i) => [-1.1 + i * 0.275, 0.13 + Math.sin(i * 0.8) * 0.03, Math.sin(i * 0.6) * 0.06, i ? 0.155 - i * 0.008 : 0.19]); st.rohr(P, 0x8a7358, MAT.borke_eiche, 11); for (const [x, a] of [[-0.4, 0.8], [0.3, -0.9], [0.8, 0.5]]) st.rohr([[x, 0.18, 0, 0.05], [x + 0.12, 0.38, a * 0.3, 0.035], [x + 0.2, 0.5, a * 0.6, 0.012]], 0x7c674e, MAT.borke_eiche, 6); for (let i = 0; i < 9; i++) st.fels(0.07 + rr() * 0.06, -0.9 + rr() * 1.8, 0.25, (rr() - 0.5) * 0.14, 0x56702f, i, 1, 0.45, MAT.wolle); for (let i = 0; i < 12; i++) { const x = -1 + rr() * 1.9, z = 0.2 + rr() * 0.22, h = 0.06 + rr() * 0.06, r = 0.03 + rr() * 0.03; st.cyl(0.011, 0.015, h, x, h / 2, z, 0xe4d9c0, PLAIN, 6); st.dreh([[0.001, r * 0.8], [r * 0.6, r * 0.6], [r, r * 0.1], [r * 0.85, 0], [0.01, r * 0.12]], x, h, z, i % 3 ? 0xb98a55 : 0xa8402c, PLAIN, 9); }
    const F = []; for (let i = 0; i < 4000 && F.length < 70; i++) { const t = bäume[(R() * bäume.length) | 0]; if (!t) break; const a = R() * 6.28, x = t.x + Math.cos(a) * 1.8, z = t.z + Math.sin(a) * 1.8; if (s.h(x, z) < 0.45 || !frei(x, z) || hang(x, z) > 0.4) continue; F.push([x, z, comp(x, -0.02, z, 0, R() * 6.28, 0, 0.7 + R() * 0.5).clone(), COL.setHSL(0.09, 0.1, 0.8 + R() * 0.2).clone()]); } this.steine.push(streu(st.build(), F));
  }
  waldboden(t) { this.paint(t.x, t.z, 2.1, 2, 95); }

  makeResources() {
    const s = this.sim, R = rng(s.seed + 8), trees = s.res.filter((r) => r.type === 'tree');
    this.slot = new Map();
    // Waldarten bilden große Bestände mit gemischten Rändern: Fichte, Kiefer, Eiche, Birke, Buche
    this.kindAt = (x, z) => { const f = fbm(x * 0.05, z * 0.05, 321) + (R() - 0.5) * 0.09, g = fbm(x * 0.08, z * 0.08, 99) + (R() - 0.5) * 0.1; return f < 0.47 ? (g < 0.5 ? 0 : 1) : g < 0.44 ? 3 : g < 0.53 ? 4 : 2; }; this.R = R;
    this.addTree = (t, k) => { const d = { k, v: (R() * GESTALTEN) | 0, x: t.x + (R() - 0.5) * 0.45, z: t.z + (R() - 0.5) * 0.45, ry: R() * 6.28, s: 0.78 + R() * 0.34, sy: 0.8 + R() * 0.38, c: [0.84 + R() * 0.32, 0.88 + R() * 0.22, 0.8 + R() * 0.3], ph: R() }; d.y = s.h(d.x, d.z) - 0.05; this.slot.set(t.id, d); this.wald.add(t.id, d); return d; };
    trees.forEach((t) => this.addTree(t, this.kindAt(t.x, t.z)));
    const rr = rng(3), mg = new Geo();
    // Silbermine: Felskuppe mit Erzadern, Stollen aus Balken, Gleis mit Hunt
    for (let i = 0; i < 11; i++) { const a = 2.2 + i * 0.52, d = i ? 0.55 + rr() * 0.3 : 0, r = i ? 0.42 + rr() * 0.3 : 0.98; if (i && Math.sin(a) > 0.72 && Math.abs(Math.cos(a)) < 0.6) continue; mg.fels(r, Math.cos(a) * d, r * 0.3, Math.sin(a) * d - 0.12, i % 2 ? 0x8d8478 : 0xa0968a, i + 3, 3, 1.0); }
    for (let i = 0; i < 26; i++) { const a = rr() * 6.28, b = 0.15 + rr() * 1.1, q = 0.93 + rr() * 0.12; mg.fels(0.07 + rr() * 0.07, Math.cos(a) * Math.cos(b) * q, 0.26 + Math.sin(b) * 0.92, Math.sin(a) * Math.cos(b) * q - 0.1, 0xe9ecf0, i + 40, 1, 0.8, EISEN); }
    mg.box(0.5, 0.62, 0.2, 0, 0.3, 0.72, 0x050403); for (const x of [-0.31, 0.31]) mg.kasten(0.11, 0.78, 0.13, x, 0.37, 0.86, 0x7a5a38, HOLZ, 0.02, 0, 0, x * -0.16); mg.kasten(0.88, 0.13, 0.16, 0, 0.8, 0.87, 0x6d4e2f, HOLZ, 0.025); mg.kasten(0.7, 0.05, 0.3, 0, 0.89, 0.82, 0x856543, HOLZ, 0.012);
    for (const x of [-0.13, 0.13]) mg.kasten(0.025, 0.03, 0.85, x, 0.055, 1.12, 0x8a8078, EISEN, 0.006); for (let i = 0; i < 5; i++) mg.kasten(0.42, 0.035, 0.08, 0, 0.02, 0.78 + i * 0.17, 0x5d432b, HOLZ, 0.01);
    for (const x of [-0.15, 0.15]) mg.kasten(0.03, 0.2, 0.36, x, 0.24, 1.22, 0x74532f, PLANK, 0.008); for (const z of [1.05, 1.39]) mg.kasten(0.32, 0.2, 0.03, 0, 0.24, z, 0x74532f, PLANK, 0.008); mg.kasten(0.3, 0.03, 0.34, 0, 0.15, 1.22, 0x5b4129, PLANK, 0.008); for (const x of [-0.13, 0.13]) for (const z of [1.11, 1.33]) mg.cyl(0.055, 0.055, 0.03, x, 0.1, z, 0x5a544e, EISEN, 12, 0, 0, Math.PI / 2); for (let i = 0; i < 8; i++) mg.fels(0.07, (rr() - 0.5) * 0.2, 0.31 + rr() * 0.05, 1.12 + rr() * 0.2, i % 2 ? 0xdfe3e8 : 0x857c70, i, 1, 0.8, i % 2 ? EISEN : BRICK);
    mg.kasten(0.035, 0.75, 0.035, 0.52, 0.34, 1.05, 0x8b6a44, HOLZ, 0.008, -0.25, 0, 0.12); mg.rohr([[0.36, 0.68, 0.95, 0.008], [0.5, 0.72, 0.94, 0.02], [0.66, 0.66, 0.95, 0.006]], 0x77716a, EISEN, 6);
    const cg = new Geo(); for (let i = 0; i < 3; i++) for (const [x, z, w, d] of [[0, 0.27, 0.56, 0.03], [0, -0.27, 0.56, 0.03], [0.27, 0, 0.03, 0.56], [-0.27, 0, 0.03, 0.56]]) cg.kasten(w, 0.145, d, x, 0.09 + i * 0.152, z, i % 2 ? 0xa17a4c : 0x94703f, HOLZ, 0.01); for (const x of [-0.27, 0.27]) for (const z of [-0.29, 0.29]) cg.kasten(0.09, 0.5, 0.035, x, 0.25, z, 0x6b4a2a, HOLZ, 0.01); for (let i = 0; i < 4; i++) cg.kasten(0.14, 0.035, 0.6, -0.225 + i * 0.15, 0.49, 0, i % 2 ? 0xa9824f : 0x9a7646, HOLZ, 0.01); cg.rohr([[-0.31, 0.2, 0, 0.014], [-0.31, 0.51, 0, 0.014], [0.31, 0.51, 0, 0.014], [0.31, 0.2, 0, 0.014]], 0xb9a37a, MAT.stroh, 5);
    const sg = new Geo(); sg.rohr([[0, -0.1, 0, 0.27], [0, 0.03, 0, 0.215], [0, 0.12, 0, 0.17], [0.005, 0.27, 0, 0.158]], 0x8a7358, MAT.borke_eiche, 12, false); for (let i = 0; i < 6; i++) { const a = i * 1.05 + rr() * 0.4; sg.rohr([[Math.cos(a) * 0.1, 0.13, Math.sin(a) * 0.1, 0.06], [Math.cos(a) * 0.24, 0.03, Math.sin(a) * 0.24, 0.05], [Math.cos(a) * 0.42, -0.06, Math.sin(a) * 0.42, 0.018]], 0x7e684f, MAT.borke_eiche, 5); } sg.dreh([[0.158, 0], [0.15, 0.008], [0.1, 0.01], [0.001, 0.012]].reverse(), 0.005, 0.265, 0, 0xd9b680, HOLZ, 14); for (const r of [0.05, 0.095, 0.135]) sg.add(new THREE.TorusGeometry(r, 0.0035, 4, 18), 0x9a7444, HOLZ, 0.005, 0.276, 0, Math.PI / 2); for (let i = 0; i < 14; i++) { const a = rr() * 6.28, d = 0.25 + rr() * 0.35; sg.kasten(0.07, 0.012, 0.04, Math.cos(a) * d, 0.02, Math.sin(a) * d, 0xd8b57c, HOLZ, 0.004, rr() * 0.6, rr() * 6, rr() * 0.6); }
    const mk = (g, n) => { const m = new THREE.InstancedMesh(g.build(), plast({ platz: true, fuss: 0 }), n); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return m; }, pool = (g, n) => new Pool(this.group, g.build(), plast({ fuss: 0.15 }), n), pools = { mine: pool(mg, 60), crate: pool(cg, 200) };
    this.stumps = mk(sg, 1600);
    this.addSmall = (r) => {
      if (r.type === 'berry') { const d = { klein: 'beere', x: r.x, z: r.z, y: s.h(r.x, r.z) - 0.04, ry: R() * 6.28, s: 0.95 + R() * 0.25, sy: 0.95 + R() * 0.25, c: [1, 1, 1], ph: R() }; this.slot.set(r.id, d); this.wald.add(r.id, d); return d; }
      const p = pools[r.type], { m, id } = p.take(), d = { p, m, id, x: r.x, z: r.z, y: s.h(r.x, r.z) - 0.04, ry: r.type === 'mine' ? (R() - 0.5) * 1.1 : R() * 6, s: 0.95 + R() * 0.12, sy: 1 }; d.sy = d.s; m.setMatrixAt(id, comp(d.x, d.y, d.z, 0, d.ry, 0, d.s)); this.slot.set(r.id, d); return d;
    };
    for (const r of s.res) if (pools[r.type] || r.type === 'berry') this.addSmall(r);
    // Schatztruhen
    const tg = new Geo(); tg.kasten(0.6, 0.3, 0.42, 0, 0.17, 0, 0x7d5430, PLANK, 0.02); tg.cyl(0.21, 0.21, 0.6, 0, 0.32, 0, 0x8a5e34, HOLZ, 20, 0, 0, Math.PI / 2);
    for (const x of [-0.22, 0, 0.22]) { tg.kasten(0.05, 0.32, 0.45, x, 0.17, 0, 0xc79a3c, EISEN, 0.01); tg.cyl(0.222, 0.222, 0.05, x, 0.32, 0, 0xc79a3c, EISEN, 20, 0, 0, Math.PI / 2); }
    tg.kasten(0.1, 0.13, 0.04, 0, 0.3, 0.225, 0xe0b850, EISEN, 0.015);
    const chest = tg.build(), cm = plast({ fuss: 0.1 });
    // Handelsplätze: Steinkreis und Wegweiser, bis ein Posten darauf steht
    const sign = new Geo(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; sign.fels(0.19 + (i % 3) * 0.05, Math.sin(a) * 1.45, 0.05, Math.cos(a) * 1.45, 0xb5aa94, i, 2, 0.7); }
    sign.rohr([[0, -0.2, 0, 0.075], [0.01, 0.6, 0, 0.062], [0, 1.85, 0.01, 0.05]], 0x6f5135, HOLZ, 9); sign.kasten(0.95, 0.22, 0.05, 0.25, 1.55, 0.07, 0xa87f4c, HOLZ, 0.015, 0, 0.05); sign.kasten(0.8, 0.2, 0.05, -0.2, 1.2, 0.07, 0x96703f, HOLZ, 0.015, 0, 0.3); sign.cyl(0.11, 0.11, 0.05, 0.3, 1.55, 0.1, 0xe0b850, EISEN, 16, 1.57);
    const sgeo = sign.build(), smat = plast({ platz: true, fuss: 0.2 });
    this.sites = s.sites.map((q) => { const m = new THREE.Mesh(sgeo, smat); m.position.set(q.x, s.h(q.x, q.z), q.z); m.castShadow = m.receiveShadow = true; this.group.add(m); this.paint(q.x, q.z, 2.4, 0, 150); return { q, m }; });
    this.chests = new Map();
    this.addChest = (t) => { if (this.chests.has(t.id)) return; const m = new THREE.Mesh(chest, cm); m.position.set(t.x, s.h(t.x, t.z), t.z); m.rotation.y = t.id; m.scale.setScalar(1.25); m.castShadow = true; this.group.add(m); this.chests.set(t.id, m); }; s.treasures.forEach(this.addChest); this.bridges(); this.bauten();
  }
  addRes(e) { if (!e || this.slot.has(e.id) || e.type === 'deer') return; const d = e.type === 'tree' ? this.addTree(e, this.kindAt(e.x, e.z)) : this.addSmall(e); if (e.type === 'tree') this.waldboden(e); if (!d.m) return; d.m.instanceMatrix.needsUpdate = true; if (d.m.instanceColor) d.m.instanceColor.needsUpdate = true; }
  drop(d) { d.m.setMatrixAt(d.id, ZERO); d.m.instanceMatrix.needsUpdate = true; d.p.free.push({ m: d.m, id: d.id }); }
  removeRes(e, still) {
    const d = this.slot.get(e.id); if (!d) return; this.slot.delete(e.id);
    if (e.type === 'tree' && !still) this.falling.push({ d, id: e.id, t: 0, a: Math.random() * 6.28 });
    else if (d.m) this.drop(d); else this.wald.del(e.id);
  }
  /** Axthieb: der Baum zittert kurz */
  hieb(id) { const d = this.slot.get(id); if (d && !d.m) { d.stoss = 1; d.fa = Math.random() * 6.28; this.wank = 1; this.wald.dirty = true; } }
  update(dt, fx, view) {
    if (this.wank > 0) { this.wank -= dt; for (const d of this.slot.values()) if (d.stoss) d.stoss = Math.max(0, d.stoss - dt * 2.4); this.wald.dirty = true; }
    if (view) { this.wiese.update(view.look); this.wald.update(view.cam, view.frustum, view.r.domElement.height, this.q, SUN); }
    // umstürzende Bäume
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i], d = f.d; f.t += dt;
      const k = Math.min(1, f.t / 1.1), a = k * k * 1.5, sink = Math.max(0, f.t - 3.5) * 0.25;
      if (!f.hit && k >= 1) { f.hit = true; for (let j = 0; j < 8; j++) fx.dust(d.x + Math.sin(f.a) * j * 0.35, d.y + 0.1, d.z + Math.cos(f.a) * j * 0.35, 0.5); }
      d.a = a + (k >= 1 ? Math.max(0, 1.65 - f.t) * 0.06 * Math.sin(f.t * 22) : 0); d.fa = f.a; d.sink = sink; this.wald.dirty = true; if (f.t > 6.5) { this.wald.del(f.id); this.falling.splice(i, 1); }
      if (!f.st) { f.st = true; const m = this.stumps; if (m.count < 1600) { m.setMatrixAt(m.count++, comp(d.x, d.y + 0.04, d.z, 0, d.ry, 0, d.s * 1.1)); m.instanceMatrix.needsUpdate = true; } }
    }
    if (this.rect) { const r = this.rect; this.rect = null; this.reshape(r); }
    // Sichtweite weich nachführen
    const { vis, explored } = this.sim, k = Math.min(1, dt * 5), c = this.fogCur, o = this.fogData;
    for (let i = 0; i < c.length; i++) { const t = vis[i] ? 255 : explored[i] ? 128 : 0; c[i] += (t - c[i]) * k; o[i] = c[i]; }
    this.fogTex.needsUpdate = true;
    if (this.bautenAlt) { this.bautenAlt = false; this.bauten(); }
    if (this.wearDirty) { this.wearTex.needsUpdate = true; this.wearDirty = false; }
  }
}
