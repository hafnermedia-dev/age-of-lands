// Lebendige Welt: Vogelschwärme, Schmetterlinge über Wiesen, fallendes Laub im Herbst, springende Fische. Rein sichtbar, ohne Einfluss auf das Spiel.
import * as THREE from 'three';
import { U } from './shared.js';

const VOGEL = 26, FALTER = 40, LAUB = 110, R = (a, b) => a + Math.random() * (b - a);
/** Flacher Körper mit zwei Flügeln; aF = Anteil des Flügelschlags */
function flieger(spann, lang, leib) {
  const p = [], f = [], t = (...q) => { for (const [x, y, z, k] of q) { p.push(x, y, z); f.push(k); } };
  t([0, 0, lang, 0], [leib, 0, 0, 0], [-leib, 0, 0, 0]); t([leib, 0, 0, 0], [0, 0, -lang * 0.9, 0], [-leib, 0, 0, 0]);
  for (const s of [-1, 1]) { t([0, 0.005, lang * 0.45, 0], [s * spann * 0.5, 0.005, lang * 0.42, 0.5], [0, 0.005, -lang * 0.35, 0]); t([s * spann * 0.5, 0.005, lang * 0.42, 0.5], [s * spann, 0.005, -lang * 0.25, 1], [0, 0.005, -lang * 0.35, 0]); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(f, 1)); return g;
}
const stoff = (hub) => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTime: U.uTime, uHell: U.uHell }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF, aS; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat sg = sin(uTime*aS + aS*9.); transformed.y += aF*sg*${hub.toFixed(3)}; transformed.x *= 1. - aF*abs(sg)*.35;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHell;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= uHell;'); }; m.customProgramCacheKey = () => 'flieger' + hub; return m; };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

export class Leben {
  constructor(view) {
    this.v = view; const mk = (geo, mat, n, farben, schlag) => { geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, () => R(...schlag))), 1)); const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, C.set(farben[i % farben.length])); m.count = 0; view.scene.add(m); return m; };
    this.vm = mk(flieger(0.36, 0.17, 0.035), stoff(0.2), VOGEL, [0x1d1b1a, 0x2a2622, 0x3a332c], [9, 13]); this.fm = mk(flieger(0.055, 0.04, 0.004), stoff(0.06), FALTER, [0xe8e2cf, 0xd99a2e, 0x7fa3cf, 0xc9622c], [15, 22]);
    const blatt = new THREE.InstancedBufferGeometry(); blatt.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.06, 0.035, 0.012, 0, 0, 0, -0.06, 0, 0, 0.06, 0, 0, -0.06, -0.035, 0.012, 0], 3)); blatt.setAttribute('aF', new THREE.Float32BufferAttribute(new Float32Array(6), 1)); this.bm = mk(blatt, this.fm.material, LAUB, [0xb5651d, 0xd0912a, 0x9a3c1a, 0x8a7a2a], [1, 2]);
    this.schwarm = null; this.pause = R(4, 14); this.falter = []; this.laub = []; this.fisch = R(3, 8);
  }
  setz(m, i, x, y, z, yaw, roll = 0, pitch = 0, k = 1) { m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.setScalar(k))); }
  update(dt, time) {
    const v = this.v, s = v.sim, l = v.look, ruhig = U.uNacht.value < 0.4 && U.uWet.value < 0.4, warm = U.uSnow.value < 0.3, viel = [0.4, 0.7, 1, 1][v.q ?? 2];
    // Vögel ziehen als lockerer Schwarm quer durch das Bild
    if (!this.schwarm && (this.pause -= dt) < 0) { if (!ruhig) this.pause = 10; else { const a = R(0, 6.283), r = l.dist * 0.9 + 12; this.schwarm = { x: l.x - Math.sin(a) * r, z: l.z - Math.cos(a) * r, a, da: R(-0.05, 0.05), t: 0, h: R(6, 9), n: Math.round(R(5, VOGEL) * viel) + 2, o: Array.from({ length: VOGEL }, () => [R(-2.6, 2.6), R(-0.7, 0.7), R(-3.2, 3.2), R(0, 6.28)]) }; } }
    const w = this.schwarm; this.vm.count = 0; if (w) { w.t += dt; w.a += w.da * dt; const vx = Math.sin(w.a), vz = Math.cos(w.a); w.x += vx * 5.2 * dt; w.z += vz * 5.2 * dt; if (w.t > (l.dist * 2 + 40) / 5.2) { this.schwarm = null; this.pause = R(12, 35); } else { const y = Math.max(0, s.h(w.x, w.z)) + w.h; w.o.slice(0, w.n).forEach(([ox, oy, oz, p], i) => { const q = Math.sin(time * 0.7 + p); this.setz(this.vm, i, w.x + ox * vz + oz * vx + q * 0.4, y + oy + Math.sin(time * 1.1 + p) * 0.35, w.z - ox * vx + oz * vz, w.a + q * 0.12, -q * 0.25); }); this.vm.count = w.n; this.vm.instanceMatrix.needsUpdate = true; } }
    // Schmetterlinge nur in der Nähe
    const nf = ruhig && warm && U.uFall.value < 0.5 && l.dist < 26 ? Math.round(FALTER * viel) : 0; this.fm.count = nf; for (let i = 0; i < nf; i++) { let f = this.falter[i]; if (!f || Math.hypot(f.x - l.x, f.z - l.z) > 16) { const x = l.x + R(-14, 14), z = l.z + R(-12, 12); f = this.falter[i] = { x, z, a: R(0, 6.28), p: R(0, 6.28), ok: s.h(x, z) > 0.5 }; } f.a += Math.sin(time * 1.7 + f.p * 5) * dt * 3.2; f.x += Math.sin(f.a) * dt * 0.55; f.z += Math.cos(f.a) * dt * 0.55; this.setz(this.fm, i, f.x, s.h(f.x, f.z) + 0.38 + Math.sin(time * 2.3 + f.p) * 0.14 + Math.sin(time * 7 + f.p) * 0.03, f.z, f.a, 0, 0, f.ok && s.seen(f.x, f.z) ? 1 : 0); } if (nf) this.fm.instanceMatrix.needsUpdate = true;
    // Laub fällt im Herbst dicht, sonst vereinzelt aus den Kronen
    const nl = warm && l.dist < 34 ? Math.round(LAUB * viel * (0.12 + 0.88 * U.uFall.value)) : 0; this.bm.count = nl; if (nl && (!this.bl || time - this.bt > 3)) { this.bt = time; this.bl = []; for (const d of v.world.wald.d.values()) if (!d.klein && d.k > 1 && Math.hypot(d.x - l.x, d.z - l.z) < 18) this.bl.push(d); }
    for (let i = 0; i < nl; i++) { let b = this.laub[i]; if ((!b || b.y < b.b) && this.bl.length) { const d = this.bl[(Math.random() * this.bl.length) | 0]; b = this.laub[i] = { x: d.x + R(-0.9, 0.9), z: d.z + R(-0.9, 0.9), b: d.y, y: d.y + (b ? R(1.6, 2.6) : R(0, 2.6)) * d.s, p: R(0, 6.28) }; } if (!b || !s.seen(b.x, b.z)) { this.setz(this.bm, i, 0, -99, 0, 0); continue; } b.y -= dt * 0.42; b.x += (Math.sin(time * 1.9 + b.p) * 0.35 + 0.22 * U.uWind.value) * dt; b.z += Math.cos(time * 1.6 + b.p) * 0.3 * dt; this.setz(this.bm, i, b.x, b.y, b.z, b.p + time, Math.sin(time * 2.6 + b.p) * 0.9, Math.cos(time * 2.1 + b.p) * 0.7); } if (nl) this.bm.instanceMatrix.needsUpdate = true;
    // Fische springen: Ringe und Spritzer auf tiefem Wasser
    if ((this.fisch -= dt) < 0) { this.fisch = R(2, 7); const x = l.x + R(-14, 14), z = l.z + R(-12, 12); if (warm && s.h(x, z) < -0.7 && s.seen(x, z)) for (let i = 0; i < 7; i++) v.fx.add(x, 0.05, z, R(-0.5, 0.5), R(0.9, 1.7), R(-0.5, 0.5), 0.5, 0.08, 0.2, 0.8, 0.86, 0.88, 0.7, 5); }
  }
}
