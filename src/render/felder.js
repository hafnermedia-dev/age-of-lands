// Felder im Bild: Ackerboden, Pflanzen, Stoppeln, Garben. Ein Streifen im Bild entspricht einem Hieb in sim/feld.js,
// deshalb fällt nur, was die Sense wirklich getroffen hat. Alles liegt in wenigen Instanzpuffern und folgt dem Gelände im Shader.
import * as THREE from 'three';
import { U, FOW, lochen, TEXTUR } from './shared.js';
import { WOLKE, LICHT } from './stoff.js';
import { HOEHE } from './boden.js';
import { WIND } from './wald.js';
import { lade } from './asset.js';
import { ARBEIT, FRUCHT, TOT, BRACHE, GEHACKT, WAECHST, REIF, GARBE, mitte, feldPlan } from '../sim/feld.js';
import { BUILDINGS } from '../sim/data.js';

const STRIDE = 8, TREFF = { sense: 0.3, farm: 0.34, gather: 0.3, hacken: 0.34 }, FALL = 0.3; // Phase des Hiebs, in der die Pflanzen fallen; Dauer des Falls
const HALB = new Set(['korn_j', 'weizen', 'roggen', 'gerste', 'stoppel', 'acker', 'zucker']); // Streifen von einem Viertel statt einem halben Feld
const KORN = new Set(['weizen', 'roggen', 'gerste']), h01 = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
/** Farbe reifender Pflanzen vor der Reife */
const GRUEN = 'vec3(.115,.205,.038)';
const VERT = `attribute vec4 iP, iQ; attribute float aArt; uniform sampler2D uH; uniform sampler2D uNoise; uniform float uTime, uWind, uN; varying vec3 vW, vF; varying float vAO; vec3 gP, gN;\n${HOEHE}\n${WIND}
void form(){ float c = cos(iP.z), s = sin(iP.z); vec3 p = position; float hoch = p.y, heb = floor(iP.w*.25), gr = iP.w - heb*4.; p.y *= gr; if (iQ.z > 0.) { float k = clamp((uTime - iQ.z)/${FALL.toFixed(2)}, 0., 1.); p.x += hoch*k*(1.2 - .3*k)*gr; p.y *= 1. - .93*k*k; if (k >= 1.) p *= 0.; }
  vec3 q = vec3(iP.x + p.x*c + p.z*s, 0., iP.y - p.x*s + p.z*c); float g = ht(q.xz) + heb*.01; q.y = g + p.y; if (iQ.y > 0.) q += wehen(q, vec3(q.x, g, q.z), iQ.y*min(1., hoch*1.4), iQ.w)*vec3(1.6,1.,1.6);
  gP = q; gN = normalize(vec3(normal.x*c + normal.z*s, normal.y, -normal.x*s + normal.z*c)); vW = q; vAO = color.a; float art = aArt > .5 ? iQ.x : 1.; vec3 f = color.rgb; if (iQ.y <= 0.) f *= aArt > .5 ? 1. : iQ.x; else f = mix(${GRUEN}*(.35 + 2.6*dot(f, vec3(.3,.6,.1))), f, art); vF = f*(.88 + .24*iQ.w); }`;
const material = (uH) => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uH }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color;\n' + VERT).replace('#include <beginnormal_vertex>', 'form(); vec3 objectNormal = gN;').replace('#include <begin_vertex>', 'vec3 transformed = gP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW, vF; varying float vAO; uniform sampler2D uFog, uNoise; uniform float uN, uFow, uWet, uSnow, uTime, uWolke; float gSn;\n${WOLKE}`)
      .replace('#include <color_fragment>', 'gSn = uSnow*.55*smoothstep(.3,.7, texture2D(uNoise, vW.xz*.4).g + vAO*.2); diffuseColor.rgb = mix(vF*(.8 + .4*texture2D(uNoise, vW.xz*.31 + vW.y*.2).r), vec3(.72,.77,.84), gSn)*(1. - uWet*.25);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .9 - uWet*.3;')
      // Weiche Beleuchtung: Halme sind dünn, ihre Normalen zeigen halb nach oben; Gegenlicht scheint durch
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix*vec4(0.,.9,0.,0.)).xyz);')
      .replace('#include <aomap_fragment>', LICHT('vAO')).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FOW); lochen(s);
  }; m.customProgramCacheKey = () => 'feld' + TEXTUR.fein; return m;
};
const tiefe = (uH) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, { uH }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 color;\n' + VERT).replace('#include <begin_vertex>', 'form(); vec3 transformed = gP;'); }; m.customProgramCacheKey = () => 'feldtiefe'; return m; };

const geometrie = (mesh) => {
  const A = mesh.geometry.attributes, n = A.position.count, p = new Float32Array(n * 3), N = new Int8Array(n * 4), c = new Uint16Array(n * 4), a = new Uint8Array(n), g = new THREE.InstancedBufferGeometry();
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { p[i * 3 + j] = A.position.getComponent(i, j); N[i * 4 + j] = Math.round(A.normal.getComponent(i, j) * 127); } for (let j = 0; j < 4; j++) c[i * 4 + j] = Math.round(Math.min(1, Math.max(0, j < A.color.itemSize ? A.color.getComponent(i, j) : 1)) * 65535); a[i] = Math.round(A._art.getX(i)); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aArt', new THREE.BufferAttribute(a, 1)); g.setIndex(mesh.geometry.index); g.tri = mesh.geometry.index.count / 3; return g;
};

export class Felder {
  constructor(view) { this.v = view; this.netze = null; this.gr = new Map(); this.zeit = 0; this.fall = new Map(); this.mat = material(view.world.uH); this.tief = tiefe(view.world.uH); this.kam = new THREE.Vector3(1e9, 0, 0); this.blick = new THREE.Quaternion(); this.kugel = new THREE.Sphere(); this.tri = 0; lade('felder/pflanzen').then((o) => { this.netze = o; this.neu = true; }, () => {}); }
  gruppe(name) {
    let g = this.gr.get(name); if (g) return g; const m = this.netze[name]; if (!m) throw new Error(`Feldform fehlt: ${name}`); const geo = geometrie(m), mesh = new THREE.Mesh(geo, this.mat), boden = name.startsWith('acker') || name.startsWith('stoppel');
    mesh.customDepthMaterial = this.tief; mesh.receiveShadow = true; mesh.castShadow = !boden; mesh.frustumCulled = false; this.v.scene.add(mesh); g = { geo, mesh, n: 0, cap: 0, tri: geo.tri }; this.wachse(g, 64); this.gr.set(name, g); return g;
  }
  wachse(g, cap) { const a = new Float32Array(cap * STRIDE); if (g.a) a.set(g.a); g.a = a; g.cap = cap; g.buf = new THREE.InstancedInterleavedBuffer(a, STRIDE); g.buf.setUsage(THREE.DynamicDrawUsage); g.geo.setAttribute('iP', new THREE.InterleavedBufferAttribute(g.buf, 4, 0)); g.geo.setAttribute('iQ', new THREE.InterleavedBufferAttribute(g.buf, 4, 4)); delete g.geo._maxInstanceCount; }
  /** Eine Form setzen: Ort, Drehung, Höhe, Reife oder Helligkeit, Biegsamkeit, Beginn des Falls, Zufall */
  setze(name, x, z, w, h, reif, flex, fall, zu) { const g = this.gruppe(name); if (g.n >= g.cap) this.wachse(g, g.cap * 2); const o = g.n++ * STRIDE, a = g.a; a[o] = x; a[o + 1] = z; a[o + 2] = w; a[o + 3] = h; a[o + 4] = reif; a[o + 5] = flex; a[o + 6] = fall; a[o + 7] = zu; }
  /** Streifen einer Form über die Teilfläche; ab: so viele sind schon geschnitten, d: von welcher Seite */
  streifen(name, stufe, lod, f, i, h, reif, flex, ab = 0, d = 1, t = 0) {
    const n = HALB.has(name) ? 4 : 2, [x, z] = mitte(f, i), w = Math.atan2(f.vx, f.vz);
    for (let k = 0; k < n; k++) { const q = d > 0 ? k : n - 1 - k; let fall = 0; if (q < ab) { fall = t; if (!t || q < ab - this.letzte) continue; } const m = (k + 0.5) / n - 0.5, zu = h01(i * 7.3 + k * 3.1 + f.x + f.z * 1.7); this.setze(`${name}_${stufe}_${lod}`, x + f.vx * m, z + f.vz * m, w + (zu > 0.5 ? Math.PI : 0), h * (0.94 + 0.12 * zu), reif, flex, fall, zu); }
  }
  /** Wie viele Streifen der laufende Handgriff schon getroffen hat */
  getroffen(w, a, n) { const A = ARBEIT[w].takte, h = a * A, k = Math.floor(h), z = k + (h - k >= TREFF[w] ? 1 : 0); this.letzte = n / A; return Math.min(n, (z * n) / A); }
  zelle(b, f, i, lod, time) {
    const z = f.s[i]; if (z === TOT) return; const art = f.c[i], F = FRUCHT[art], d = f.q?.[i] || 1, a = f.a[i], korn = KORN.has(art), sense = F.ernte === 'sense', key = b.id * 1000 + i;
    if (!b.done) { const k = b.prog * f.s.length * 1.05 - (i % f.w) * f.d - ((i / f.w) | 0); if (k > 0) this.streifen('acker', 'r', lod, f, i, Math.min(1, k), 1, 0); return; } // beim Bau wird Bahn für Bahn aufgebrochen
    let ab = 0; const nass = z === WAECHST ? 1 - 0.1 * f.p[i] : 1.08;
    if (F.dauer && z === GEHACKT) return this.streifen('acker', 'r', lod, f, i, 1, 1.08, 0);
    if (F.dauer) { // Reben und Sträucher bleiben stehen, nur die Früchte verschwinden
      this.streifen('acker', 'r', lod, f, i, 0.6, nass, 0); const n = 2; if (z === REIF && a > 0) ab = this.getroffen(F.ernte, a, n);
      if (z === REIF) { this.streifen(art, 'r', lod, f, i, 1, 1, 0.35, ab, d); if (ab) this.rest(art, lod, f, i, ab, d); } else this.streifen(art, 'h', lod, f, i, 0.9 + (z === WAECHST ? 0.1 * f.g[i] : 0), 1, 0.35); if (z === GARBE) this.garbe(b, f, i, lod); return;
    }
    if (z === BRACHE) { const n = 4; if (a > 0) ab = this.getroffen('hacken', a, n); if (ab) this.teil('acker', 'r', lod, f, i, 1, 1.1, ab, d); if (sense) this.streifen('stoppel', 'r', lod, f, i, 1, 1, 0.05, ab, d); return; }
    this.streifen('acker', 'r', lod, f, i, 1, nass, 0); if (z === GEHACKT) return;
    if (z === GARBE) { if (sense) this.streifen('stoppel', 'r', lod, f, i, 1, 1, 0.05); this.garbe(b, f, i, lod); return; }
    const g = z === REIF ? 1 : f.g[i]; if (g < 0.1) return;
    if (g < 0.35) { this.streifen(korn ? 'korn' : 'blatt', 'j', lod, f, i, 0.25 + 0.75 * ((g - 0.1) / 0.25), 1, 0.5); return; }
    const h = 0.42 + 0.58 * Math.min(1, (g - 0.35) / 0.45), reif = korn ? Math.min(1, Math.max(0, (g - 0.72) / 0.26)) : 1, st = korn || g > 0.88 ? 'r' : 'h', n = HALB.has(art) ? 4 : 2; let t = 0;
    if (z === REIF && a > 0) { ab = this.getroffen(F.ernte, a, n); const m = this.fall.get(key); if (!m || m.ab !== ab) { this.fall.set(key, { ab, t: m || a < 0.3 ? time : time - 9 }); } t = this.fall.get(key).t; if (sense && ab) this.teil('stoppel', 'r', lod, f, i, 1, 1, ab, d); } else this.fall.delete(key);
    this.streifen(art, st, lod, f, i, h, reif, 0.5, ab, d, t);
  }
  /** Nur die schon bearbeiteten Streifen, etwa Stoppeln hinter dem Schnitter */
  teil(name, stufe, lod, f, i, h, reif, ab, d) { const n = 4, [x, z] = mitte(f, i), w = Math.atan2(f.vx, f.vz); for (let q = 0; q < ab; q++) { const k = d > 0 ? q : n - 1 - q, m = (k + 0.5) / n - 0.5; this.setze(`${name}_${stufe}_${lod}`, x + f.vx * m, z + f.vz * m, w, h, reif, name === 'acker' ? 0 : 0.05, 0, h01(i + k)); } }
  rest(art, lod, f, i, ab, d) { const n = 2, [x, z] = mitte(f, i), w = Math.atan2(f.vx, f.vz); for (let q = 0; q < ab; q++) { const k = d > 0 ? q : n - 1 - q, m = (k + 0.5) / n - 0.5, zu = h01(i * 7.3 + k * 3.1 + f.x + f.z * 1.7); this.setze(`${art}_h_${lod}`, x + f.vx * m, z + f.vz * m, w + (zu > 0.5 ? Math.PI : 0), 0.9, 1, 0.35, 0, zu); } }
  garbe(b, f, i, lod) { if (f.a[i] > 0.46) return; const [x, z] = mitte(f, i), zu = h01(i * 3.7 + b.id), art = f.c[i]; this.setze(`garbe_${KORN.has(art) ? 'korn' : art}_${lod}`, x + (zu - 0.5) * 0.12, z, zu * 6.28, 1, 1, 0.001, 0, zu); }

  /** Neu aufbauen, wenn die Kamera weiterzieht, ein Hieb trifft oder das Wachstum sichtbar wird */
  update(dt, time) {
    if (!this.netze) return; const v = this.v, s = v.sim, c = v.cam; let hieb = 0; for (const u of s.units) { const j = u.order?.f; if (j?.i != null && j.da) { const b = s.ents.get(u.order.id); if (b?.feld) hieb += Math.floor((b.feld.a[j.i] || 0) * 16 + 0.001) * (u.id % 97); } }
    this.zeit -= dt; if (!this.neu && this.zeit > 0 && hieb === this.hieb && c.position.distanceToSquared(this.kam) < 0.8 && Math.abs(c.quaternion.dot(this.blick)) > 0.9997) return;
    this.neu = false; this.zeit = 0.5; this.hieb = hieb; this.kam.copy(c.position); this.blick.copy(c.quaternion); for (const g of this.gr.values()) g.n = 0; const N1 = [11, 15, 26, 40][v.q]; let near = 0;
    for (const w of v.b.values()) {
      const b = w.b, f = b.feld; if (!f || !w.g.visible) continue; const mx = f.x + (f.ux * (f.w - 1) + f.vx * (f.d - 1)) / 2, mz = f.z + (f.uz * (f.w - 1) + f.vz * (f.d - 1)) / 2; this.kugel.center.set(mx, s.h(mx, mz) + 0.5, mz); this.kugel.radius = Math.hypot(f.w, f.d) / 2 + 3; if (!v.frustum.intersectsSphere(this.kugel)) continue;
      if (b.done) for (const [name, gx, gz] of w.m.garten) { const a = w.g.rotation.y, x = b.x + gx * Math.cos(a) + gz * Math.sin(a), z = b.z - gx * Math.sin(a) + gz * Math.cos(a), heb = Math.round(Math.max(0, b.y - s.h(x, z)) * 100) * 4 /* über dem Gelände, in Hundertsteln */, e = Math.hypot(x - c.position.x, b.y - c.position.y, z - c.position.z); if (e < 60) for (const k of [-0.25, 0.25]) this.setze(`${name}_${e < N1 ? 'a' : 'b'}`, x + k * Math.sin(a), z + k * Math.cos(a), a, 0.75 + heb, 1, 0.3, 0, h01(b.id + gx + k)); }
      for (let i = 0; i < f.s.length; i++) { const [x, z] = mitte(f, i), e = Math.hypot(x - c.position.x, s.h(x, z) - c.position.y, z - c.position.z); if (e > 95) continue; near += e < N1; this.zelle(b, f, i, e < N1 ? 'a' : 'b', time); }
    }
    if (this.fall.size > 400) this.fall.clear(); this.tri = 0; this.nah = near; for (const g of this.gr.values()) { g.mesh.visible = g.n > 0; g.geo.instanceCount = g.n; this.tri += g.n * g.tri; if (g.n) { g.buf.clearUpdateRanges(); g.buf.addUpdateRange(0, g.n * STRIDE); g.buf.needsUpdate = true; } }
  }
  /** Raster des geplanten Felds neben dem Bauplatz: grün nutzbar, rot belegt */
  plan(type, x, z, rot, ok) {
    const an = type && BUILDINGS[type].feld; if (!an) { if (this.gitter) this.gitter.visible = false; return; } this.gitter ||= (() => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false, depthTest: false }), 60); m.frustumCulled = false; m.renderOrder = 4; this.v.scene.add(m); return m; })();
    const f = feldPlan(this.v.sim, type, x, z, rot), g = this.gitter, C = new THREE.Color(), M = new THREE.Matrix4(); g.visible = true; g.count = f.ok.length; f.ok.forEach((o, i) => { const [a, b] = mitte(f, i); g.setMatrixAt(i, M.makeTranslation(a, this.v.sim.h(a, b) + 0.1, b)); g.setColorAt(i, C.set(o && ok ? 0xb9e07a : 0xff5a45)); }); g.instanceMatrix.needsUpdate = true; g.instanceColor.needsUpdate = true;
  }
}
