// Figuren: gebackene Modelle mit Skelett, auf der Grafikkarte verformt. Alle Bewegungen liegen als Knochenmatrizen in einer Textur,
// jede Einheit ist eine Instanz mit zwei Bildzeilen und Übergang. Drei Detailstufen je Variante.
import * as THREE from 'three';
import { CLIPS, pose, matrizen, bildzeit, cl } from './bewegung.js';
import { skelett, MASS } from './skelett.js';
import { U, TEAM, TEXTUR } from './shared.js';
import { S, WOLKE, LICHT } from './stoff.js';
import { shaderTeile, pbrTeile } from './figurshader.js';
import { FOW, licht } from './shared.js';
import { lade, gestalten } from './asset.js';
import { index } from './skelett.js';

const STRIDE = 20, D = { typen: null, anim: null, uAnimS: { value: new THREE.Vector2(1, 1) }, uAnim: { value: null }, clips: {} }; let warten = null;
const KOPFGROSS = { kopf: 1.07, r_kopf: 1.07, handR: 1.1, handL: 1.1, fingerR: 1.1, fingerL: 1.1, r_handR: 1.1, r_handL: 1.1, r_fingerR: 1.1, r_fingerL: 1.1 };

/** Alle Bewegungen vorausberechnen. Gleiche Clips verschiedener Typen teilen sich die Zeilen. */
export function backeBewegungen() {
  const teile = [], da = new Map(), clips = {}; let H = 0, B = 0; for (const t in CLIPS) { const sk = skelett(t); B = Math.max(B, sk.length); clips[t] = {}; for (const n in CLIPS[t]) { const c = CLIPS[t][n], key = c; let e = da.get(key); if (!e || e.sk !== sk) { e = { sk, t, n, c, y: H, n: c.n, rows: c.offen ? c.n : c.n + 1, name: n }; da.set(key, e); teile.push(e); H += e.rows; } clips[t][n] = { y: e.y, n: c.offen ? c.n - 1 : c.n, d: c.d, offen: !!c.offen, weg: c.weg ? c.f.schritt : 0, hieb: c.hieb || 0, fest: c.fest || 0 }; } }
  const W = B * 3, d = new Uint16Array(W * H * 4), h = THREE.DataUtils.toHalfFloat, mensch = (t) => !['deer', 'wolf', 'falconet', 'mortar'].includes(t);
  for (const e of teile) for (let i = 0; i < e.rows; i++) { const M = matrizen(e.sk, pose(e.t, e.name, bildzeit(e.c, i % e.n)), mensch(e.t) ? (e.t === 'hussar' || e.t === 'dragoon' || e.t === 'wagon' ? REITERGROSS : KOPFGROSS) : undefined); M.forEach((m, b) => { const o = ((e.y + i) * W + b * 3) * 4; for (let k = 0; k < 12; k++) d[o + k] = h(m[k]); }); }
  return { d, W, H, clips };
}
const REITERGROSS = Object.fromEntries(Object.entries(KOPFGROSS).filter(([k]) => k.startsWith('r_')));

export const lesen = (buf) => { const dv = new DataView(buf), n = dv.getUint32(0, true), k = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), v0 = 4 + n, i0 = v0 + k.nv * 24; return { k, buf, v0, i0 }; };
function geometrie(m, l) {
  const n = l.nv, src = m.v0 + l.v * 24, i16 = new Int16Array(m.buf.slice(src, src + n * 24)), i8 = new Int8Array(i16.buffer), u8 = new Uint8Array(i16.buffer), P = new Int16Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), K = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { P[i * 4 + k] = i16[i * 12 + k]; N[i * 4 + k] = i8[i * 24 + 8 + k]; C[i * 4 + k] = u8[i * 24 + 12 + k]; K[i * 4 + k] = u8[i * 24 + 16 + k]; W[i * 4 + k] = u8[i * 24 + 20 + k]; }
  const g = new THREE.BufferGeometry(), a = (name, arr, no) => g.setAttribute(name, new THREE.BufferAttribute(arr, 4, no)); a('position', P, true); a('aN', N, true); g.setAttribute('normal', g.attributes.aN); /* ohne „normal“ schaltet three.js auf kantige Flächen um */ a('aC', C, true); a('aB', K, false); a('aW', W, true); const s = m.i0 + l.i * 2; g.setIndex(new THREE.BufferAttribute(new Uint16Array(m.buf.slice(s, s + l.ni * 2)), 1)); return g;
}
/** Diese Typen kommen aus Blender (tools/blender/generate_characters.py), die übrigen noch aus tools/backen.mjs */
export const AUS_BLENDER = ['settler', 'buerger', 'musketeer'];
/** Lädt Modelle und berechnet die Bewegungen; nur einmal je Seite */
export function ladeFiguren() {
  return (warten ||= (async () => { const T = Object.keys(CLIPS), M = await Promise.all(T.map(async (t) => AUS_BLENDER.includes(t) ? gestalten(await lade(`figuren/${t}`), index(skelett(t))) : lesen(await (await fetch(`${import.meta.env.BASE_URL}modelle/${t}.bin`)).arrayBuffer()))); D.typen = {}; T.forEach((t, i) => { D.typen[t] = Array.isArray(M[i]) ? { gross: MASS, varianten: M[i] } : { gross: M[i].k.gross * MASS, varianten: M[i].k.varianten.map((v) => ({ civ: v.civ, lods: v.lods.map((l) => ({ tri: l.ni / 3, geo: geometrie(M[i], l) })) })) }; });
    const b = backeBewegungen(); D.clips = b.clips; D.roh = b; })());
}
export const bereit = () => !!D.typen;

const tiefe = (ein) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uAnim: D.uAnim, uAnimS: D.uAnimS }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (ein ? '#define EIN_KNOCHEN\n' : '') + shaderTeile.figurVert.replace(/varying.*;/, '')).replace('#include <begin_vertex>', 'haut(); vec3 transformed = gP;'); }; m.customProgramCacheKey = () => 'figtiefe' + ein; return m; };
function material(ein, relief) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, S, { uAnim: D.uAnim, uAnimS: D.uAnimS });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (ein ? '#define EIN_KNOCHEN\n' : '') + shaderTeile.figurVert + shaderTeile.toene)
      .replace('#include <beginnormal_vertex>', 'haut(); vec3 objectNormal = gN;')
      .replace('#include <begin_vertex>', `vec3 transformed = gP; vP = position*4.095875; vNo = aN.xyz; vMat = floor(aC.w*255. + .5); vAO = aN.w; vW = gP; { vec3 t = ton(int(aB.w + .5)); int art = int(aB.w + .5); vec3 c = art == 0 ? aC.rgb : aC.rgb*2.*t; vC = iA.w < 0. ? mix(c, vec3(dot(c, vec3(.3,.5,.2)))*vec3(.42,.36,.22), -iA.w) : c*(1. - iA.w*.5) + vec3(.5,.05,.02)*iA.w; /* unter 0: Verfall */ }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${relief ? '' : '#define OHNE_RELIEF\n'}varying vec3 vP, vNo, vC, vW; varying float vMat, vAO; uniform sampler2D uFog; uniform float uN, uFow, uWet, uSnow, uTime, uWolke; uniform sampler2D uNoise;\n${WOLKE}\n`).replace('void main() {', pbrTeile.kopf + '\nvoid main() {')
      .replace('#include <color_fragment>', `stoff(vP, vNo, vMat); { vec3 c = vC * mix(vec3(1.), gTex, uStoffK); diffuseColor.rgb = pow(max(c, vec3(0.)), vec3(2.2)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRau + (.5 - gHoch)*.35 - uWet*.25, .12, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet * smoothstep(.12, .4, gHoch);')
      .replace('#include <normal_fragment_maps>', 'normal = stoffNormale(normal, .75);')
      .replace('#include <aomap_fragment>', LICHT('clamp(vAO, 0., 1.) * mix(.75, 1.05, gHoch)'))
      .replace('#include <emissivemap_fragment>', 'if (vC.r > .97 && vC.b < .12 && vC.g < .55) totalEmissiveRadiance += vec3(2.6, .62, .07);') // glühendes Eisen in der Zange
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FOW); licht(s);
  }; m.customProgramCacheKey = () => `fig${ein}${relief}${TEXTUR.fein}`; return m;
}
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// ---------- Zustand je Einheit ----------
const LANGSAM = { mensch: [2.9], reit: [2.6, 5.2], wild: [1.6, 3.6] };
/** Wählt Clip und Bildzeile. st = { clip, ph, … } gehört der Einheit, weg = zurückgelegte Strecke in Spieleinheiten */
export function bewege(st, typ, anim, t, seed, weg, dt, time, trag = null) {
  const C = D.clips[typ], gr = D.typen[typ].gross; let n = anim;
  if (anim === 'walk') { const v = weg / Math.max(1e-3, dt) / gr; st.v = st.v == null ? v : st.v + (v - st.v) * Math.min(1, dt * 6); const w = st.v; if (C.gang) n = 'gang'; else if (C.galopp) { const [a, b] = C.idle2 ? LANGSAM.wild : LANGSAM.reit; n = w < a ? 'schritt' : w < b ? 'trab' : 'galopp'; if (st.clip === 'trab' && n === 'schritt' && w > a * 0.85) n = 'trab'; if (st.clip === 'galopp' && n === 'trab' && w > b * 0.9) n = 'galopp'; } else if (trag && C[trag]) n = trag; else n = w < LANGSAM.mensch[0] && !(st.clip === 'lauf' && w > 2.5) ? 'geh' : 'lauf'; } else st.v = null;
  if (n === 'idle' && C.idle2) { const h = hash(seed * 7 + Math.floor((time + seed * 9) / 21)); n = h < 0.3 ? 'idle2' : h < 0.5 ? (C.idle3 ? 'idle3' : 'idle2') : n; }
  if (!C[n]) n = C.aim && anim === 'aim' ? 'aim' : 'idle';
  let c = C[n], neu = 0; if (c.offen && t > c.d + 0.02 && !n.startsWith('tod')) { n = n.startsWith('heben') ? 'idle' : n === 'melee' || n === 'deploy' ? (C.aim && typ !== 'settler' ? 'aim' : 'idle') : C.aim ? 'aim' : 'idle'; c = C[n]; }
  if (st.clip !== n || (c.offen && t < (st.t ?? 0) - 0.05)) { if (st.clip) { st.von = st.zeile; st.u = 1; st.ud = n === 'fire' || n === 'melee' || n.startsWith('tod') ? 0.09 : c.weg && C[st.clip]?.weg ? 0.28 : 0.22; } if (c.weg && C[st.clip]?.weg) neu = 1; st.clip = n; } st.t = t; void neu;
  if (c.weg) { st.ph = ((st.ph ?? seed) + weg / (c.weg * gr)) % 1000; st.zeile = c.y + (st.ph % 1) * c.n; } else if (c.hieb) st.zeile = c.y + ((Math.max(0, t) * c.hieb + (c.fest ? 0 : c.hieb < 0.6 ? seed / 6.283 : seed)) % 1) * c.n; // Phase wie der Klang in audio/world.js
   else if (c.offen) st.zeile = c.y + cl(t / c.d) * c.n; else st.zeile = c.y + ((time / c.d + seed * 0.618) % 1) * c.n;
  if (st.u > 0) st.u = Math.max(0, st.u - dt / st.ud); return st;
}

export class Figuren {
  constructor(scene) { this.scene = scene; this.gr = new Map(); this.st = new Map(); this.H = 800; this.fak = 700; this.stufe = 2; this.time = 0; this.dt = 0.016; this.tri = 0; this.n = 0; this.civ = []; this.alter = []; this.auge = new THREE.Vector3(); }
  /** Detailstufe der Grafik: 0 niedrig bis 3 ultra */
  setStufe(q) { this.stufe = q; for (const g of this.gr.values()) g.mesh.material = this.mat(g.l); }
  mat(l) { const k = (l > 1 ? 'e' : 'v') + (this.stufe > 0 && l < 2 ? 'r' : ''); this.mats ||= {}; return (this.mats[k] ||= material(l > 1, this.stufe > 0 && l < 2)); }
  gruppe(typ, v, l) {
    const k = typ + v + '|' + l; let g = this.gr.get(k); if (g) return g; if (!D.anim) { const b = D.roh, t = (D.anim = new THREE.DataTexture(b.d, b.W, b.H, THREE.RGBAFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; D.uAnim.value = t; D.uAnimS.value.set(1 / b.W, 1 / b.H); }
    const L = D.typen[typ].varianten[v].lods[l], geo = new THREE.InstancedBufferGeometry(); geo.index = L.geo.index; for (const a in L.geo.attributes) geo.setAttribute(a, L.geo.attributes[a]); const mesh = new THREE.Mesh(geo, this.mat(l)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.tief ||= [tiefe(false), tiefe(true)]; mesh.customDepthMaterial = this.tief[l > 1 ? 1 : 0]; g = { l, mesh, geo, n: 0, cap: 0, tri: L.tri }; this.wachse(g, 16); this.scene.add(mesh); this.gr.set(k, g); return g;
  }
  wachse(g, cap) { const a = new Float32Array(cap * STRIDE); if (g.a) a.set(g.a); g.a = a; g.cap = cap; g.buf = new THREE.InstancedInterleavedBuffer(a, STRIDE); g.buf.setUsage(THREE.DynamicDrawUsage); ['iM0', 'iM1', 'iM2', 'iA', 'iC'].forEach((n, i) => g.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(g.buf, 4, i * 4))); g.geo._maxInstanceCount = undefined; }
  begin(cam, H = 800, dt = 0.016, time = 0) { this.menge = 1 + Math.min(1.6, Math.max(0, this.n - 180) / 320); /* viele Figuren: früher auf einfachere Netze */ for (const g of this.gr.values()) g.n = 0; if (cam) { this.auge.setFromMatrixPosition(cam.matrixWorld); this.fak = H / (2 * Math.tan((cam.fov * Math.PI) / 360)); } this.dt = dt; this.time = time; this.tri = this.n = 0; if (++this.bild % 600 === 0) for (const [k, s] of this.st) if (this.bild - s.b > 300) this.st.delete(k); }
  bild = 0;
  hat(typ, clip) { return !!D.clips[typ]?.[clip]; }
  zustand(id) { let s = this.st.get(id); if (!s) this.st.set(id, (s = {})); if (s.b < this.bild - 2) { s.u = 0; s.x = null; } s.b = this.bild; return s; }
  /** Gestalt nach Volk und Zeitalter des Besitzers; innerhalb der passenden entscheidet die Person */
  variante(typ, seed, owner) { const V = D.typen[typ].varianten, c = this.civ[owner], a = this.alter[owner] || 0, passt = (civ) => V.map((v, i) => ((v.civ || '') === civ && a >= (v.ab ?? 0) && a <= (v.bis ?? 9) ? i : -1)).filter((i) => i >= 0), own = c ? passt(c) : [], L = own.length ? own : passt(''); return L[Math.floor(hash(seed + 3) * L.length)]; }
  /** Eine Figur zeichnen: M = Weltmatrix ohne Maßstab der Figur, st = Zustand aus bewege() */
  setze(typ, M, st, seed, owner, treffer = 0) {
    const T = D.typen[typ], e = M.elements, d = Math.hypot(e[12] - this.auge.x, e[13] - this.auge.y, e[14] - this.auge.z), px = (T.gross * (typ === 'wagon' || typ === 'hussar' || typ === 'dragoon' ? 2.5 : typ === 'falconet' || typ === 'mortar' ? 2 : 1.8) * this.fak) / d, q = [1.5, 1, 0.8, 0.6][this.stufe] * (this.menge || 1), l = this.lod ?? (px > 230 * q ? 0 : px > 74 * q ? 1 : 2), al = this.alter[owner] || 0, v = st.va != null && st.al === al ? st.va : ((st.al = al), (st.va = this.variante(typ, seed, owner))), g = this.gruppe(typ, v, l); if (g.n >= g.cap) this.wachse(g, g.cap * 2);
    const a = g.a, o = g.n++ * STRIDE, k = T.gross * (1 + (typ === 'falconet' || typ === 'mortar' || typ === 'wagon' ? 0 : (hash(seed + 5) - 0.5) * 0.09)), b = k * (1 + (hash(seed + 6) - 0.5) * 0.07); a[o] = e[0] * b; a[o + 1] = e[4] * k; a[o + 2] = e[8] * b; a[o + 3] = e[12]; a[o + 4] = e[1] * b; a[o + 5] = e[5] * k; a[o + 6] = e[9] * b; a[o + 7] = e[13]; a[o + 8] = e[2] * b; a[o + 9] = e[6] * k; a[o + 10] = e[10] * b; a[o + 11] = e[14];
    a[o + 12] = st.zeile + 0.5; a[o + 13] = (st.von ?? st.zeile) + 0.5; a[o + 14] = st.u || 0; a[o + 15] = treffer; const c = TEAM[owner] || TEAM[8]; a[o + 16] = c.r; a[o + 17] = c.g; a[o + 18] = c.b; a[o + 19] = hash(seed + 1); this.tri += g.tri; this.n++;
  }
  /** Bequemer Weg für Einheiten: berechnet Strecke, Bewegung und zeichnet; Geschütze und Wagen bringen ihre Leute mit */
  zeige(id, typ, anim, t, seed, M, owner, treffer = 0, trag = null) {
    if (!D.typen) return null; const st = this.zustand(id), e = M.elements, x = e[12], z = e[14], s = Math.hypot(e[0], e[1], e[2]) || 1; let weg = st.x == null ? 0 : Math.hypot(x - st.x, z - st.z) / s; if (weg > 3) weg = 0; st.x = x; st.z = z; bewege(st, typ, anim, t, seed, weg, this.dt, this.time, trag); this.setze(typ, M, st, seed, owner, treffer); if (typ === 'falconet' || typ === 'mortar') this.mannschaft(id, typ, anim, t, seed, M, owner, weg); else if (typ === 'wagon' && !anim.startsWith('tod')) this.kutscher(id, seed, M, owner); return st;
  }
  mannschaft(id, typ, anim, t, seed, M, owner, weg) {
    const w = anim === 'walk', f = anim === 'fire', m = typ === 'mortar', tot = anim.startsWith('tod'), P = anim === 'bord' ? [[-0.62, 0.15, 0], [0.62, 0.15, 0], [0.62, -0.6, 0]] : w ? [[-0.42, -0.98, 0], [0.42, -0.98, 0], [0, -1.62, 0]] : [[-0.86, 1.22, f && t > 1.3 ? 0 : 0], [0.98, -0.3, -1.35], [-0.95, -0.75, 0.85]];
    P.forEach(([px, pz, ry], i) => { const st = this.zustand(id + 0.1 * (i + 1)), sd = seed + i * 1.7 + 0.31; let a = w ? 'walk' : 'idle', X = px, Z = pz, Y = ry, tt = this.time; if (!w && !tot) { if (f && t < 0.75) a = 'ohren'; else if (i === 0 && f && t > 1.5 && t < 3.9) { a = 'stopfen'; X = m ? 0 : 0.03; Z = m ? 1.35 : 1.62; Y = Math.PI; } else if (anim === 'deploy') a = i ? 'walk' : 'idle'; if (i === 0 && a !== 'stopfen') Y = 0.5; }
      if (tot) a = ['tod', 'tod2', 'tod3'][i]; st.px ??= X; st.pz ??= Z; st.py ??= Y; const k = Math.min(1, this.dt * 5), dx = X - st.px, dz = Z - st.pz; st.px += dx * k; st.pz += dz * k; st.py += (Y - st.py) * k; N.makeRotationY(st.py).setPosition(st.px, 0, st.pz).premultiply(M); bewege(st, 'gunner', a, tot ? t : tt, sd, weg || (a === 'walk' ? this.dt * 1.2 : 0), this.dt, this.time); this.setze('gunner', N, st, sd, owner); });
  }
  kutscher(id, seed, M, owner) { const st = this.zustand(id + 0.5); st.clip = 'sitz'; const c = D.clips.settler.sitz; st.zeile = c.y + ((this.time / c.d + seed) % 1) * c.n; N.makeTranslation(0, 0.42, 0.06).premultiply(M); st.al = this.alter[owner] || 0; st.va = D.typen.settler.varianten.findIndex((v) => v.name === (this.civ[owner] === 'sahran' ? 'sahran_m' : 'mann2')); this.setze('settler', N, st, seed, owner); }
  /** Einwohner: die Gestalt folgt der Schicht statt dem Zeitalter. Mit Korb geht er beladen. */
  einwohner(id, rang, seed, M, owner, anim, korb = false, t = this.time) {
    if (!D.typen) return null; const st = this.zustand(id); st.al = this.alter[owner] || 0; if (st.rg !== rang) { st.rg = rang; const V = D.typen.buerger.varianten, c = this.civ[owner], f = (z) => V.map((v, i) => ((v.civ || '') === z && rang >= v.ab && rang <= v.bis ? i : -1)).filter((i) => i >= 0), e = c ? f(c) : [], L = e.length ? e : f(''); st.va = L[Math.floor(hash(seed + 3) * L.length)]; }
    return this.zeige(id, 'buerger', anim, t, seed, M, owner, 0, korb ? 'tragk' : null);
  }
  /** Ruderer im Beiboot: ein Siedler des Volks, Schlagphase ph 0..1 */
  ruderer(id, seed, M, owner, ph, i, clip) { if (!D.typen) return; const st = this.zustand(id), c = D.clips.settler[clip]; st.clip = clip; st.zeile = c.y + ph * c.n; st.al = this.alter[owner] || 0; st.va = Math.max(0, D.typen.settler.varianten.findIndex((v) => v.name === (this.civ[owner] === 'sahran' ? 'sahran_m' : i % 2 ? 'mann1' : 'mann2'))); this.setze('settler', M, st, seed, owner); }
  end() { for (const g of this.gr.values()) { g.mesh.visible = g.n > 0; g.geo.instanceCount = g.n; if (g.n) { g.buf.clearUpdateRanges(); g.buf.addUpdateRange(0, g.n * STRIDE); g.buf.needsUpdate = true; } } }
}
const N = new THREE.Matrix4();
export { D as FIGURDATEN };
