// Zeigt die Warentransporte der Simulation: ein Träger mit Karren auf dem kürzesten freien Weg. Nur Bild, ohne Einfluss auf das Spiel.
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { route } from '../sim/strasse.js';
import { Geo, HOLZ, PLANK } from './geo.js';
import { plast } from './stoff.js';
import { form } from './asset.js';

const FARBE = { grain: 0xd2ae5a, flour: 0xeee6d2, bread: 0xb97a3c, stone: 0xa9a294, planks: 0xc99f63, wood: 0x7d6248, furniture: 0x7a4d2a, wool: 0xebe5d6, yarn: 0xc77f5a, cloth: 0x44698a, clothes: 0x7b2f3a, beer: 0x8a6238, ore: 0x9a5a3c, coal: 0x1b1a1a, iron: 0x6b6e72, tools: 0x8d9094, steel: 0x9aa0a6, machines: 0x3f5a4c, oil: 0x15130f, fuel: 0x8a2a22, cars: 0x223c5a, clay: 0xa9683f, bricks: 0xa8513a, sand: 0xdcc48c, glass: 0x86b7c4, milk: 0xc9ccca, cheese: 0xe0ac45, grapes: 0x5a2a57, wine: 0x6d3a2c, jewelry: 0x6b4326, food: 0xc9a552, coin: 0xe0b548, bows: 0x8a6238, pikes: 0x8d7a5a, swords: 0xa3a9ae, armor: 0x8f969c, muskets: 0x6b4a30, ammo: 0x3a3a3c, uniforms: 0x2f4f86, horses: 0x7a4a2a, cannons: 0xa8823c, hops: 0x7f9a4a, cattle: 0x8a5a38, meat: 0xa8463c, smoked: 0x6e3328, hides: 0xb08a62, leather: 0x7a4726, hemp: 0x9aa060, ropes: 0xc0a472, barrels: 0x8a6238, paper: 0xeee8d6, books: 0x6a2a2a, saddles: 0x5d3418 };
const M = new THREE.Matrix4(), C = new THREE.Color(), MAX = 160;
/** Leerer Handkarren; die Ladung wird getrennt gezeichnet */
function karren(g) {
  for (const k of [-1, 1]) {
    g.at(k * 0.3, 0.24, 0, Math.PI / 2, () => { const r = 0.24; g.add(new THREE.TorusGeometry(r * 0.93, r * 0.075, 5, 18), 0x7c5c3c, HOLZ); g.cyl(r * 0.15, r * 0.15, r * 0.3, 0, 0, 0, 0x6d4e30, HOLZ, 8, Math.PI / 2); for (let i = 0; i < 4; i++) g.box(r * 0.09, r * 1.75, r * 0.07, 0, 0, 0, 0x86643f, HOLZ, 0, 0, (i * Math.PI) / 4); });
    g.kasten(0.04, 0.045, 0.76, k * 0.19, 0.315, -0.05, 0x7d5d3c, HOLZ, 0.01); g.kasten(0.036, 0.04, 0.66, k * 0.195, 0.42, 0.59, 0x7d5d3c, HOLZ, 0.01, -0.35); /* Holme steigen bis zu den Händen */ g.box(0.022, 0.18, 0.7, k * 0.22, 0.43, -0.05, 0x94714a, PLANK);
  }
  g.box(0.44, 0.03, 0.72, 0, 0.34, -0.05, 0x86643f, PLANK); g.box(0.44, 0.18, 0.022, 0, 0.43, -0.4, 0x94714a, PLANK);
}
export class Fuhren {
  constructor(view) {
    this.v = view; const g = new Geo(); karren(g); const l = new Geo(); l.fels(0.24, 0, 0.47, -0.05, 0xffffff, 3, 1, 0.7, 0);
    this.fest = new Map(); this.p = new THREE.InstancedMesh(form('landschaft/stadtteile', 'festplatz'), plast({ fuss: 0, side: THREE.DoubleSide }), 8); this.z = new THREE.InstancedMesh(form('landschaft/stadtteile', 'spritze'), plast({ fuss: 0, side: THREE.DoubleSide }), 12); this.k = new THREE.InstancedMesh(g.build(), plast({ fuss: 0, side: THREE.DoubleSide }), MAX); this.l = new THREE.InstancedMesh(l.build(), new THREE.MeshStandardMaterial({ roughness: 0.9 }), MAX); for (const m of [this.k, this.l, this.z, this.p]) { m.castShadow = true; m.frustumCulled = false; m.count = 0; view.scene.add(m); } this.wege = new Map(); this.rekruten = [];
  }
  /** Ein Einberufener geht vom nächsten Wohnhaus zur Kaserne, ein Entlassener zurück; mehrere verteilen sich auf die nächsten drei Häuser */
  rekrut(p, id, heim) {
    const s = this.v.sim, b = s.ents.get(id), L = this.rekruten; if (!b || L.length >= 40) return; const H = s.buildings.filter((q) => q.owner === p && q.done && (q.type === 'house' || q.type === 'towncenter') && q !== b).sort((x, y) => Math.hypot(x.x - b.x, x.z - b.z) - Math.hypot(y.x - b.x, y.z - b.z)).slice(0, 3);
    if (H.length) L.push({ p, k: b, a: heim ? b : H[L.length % H.length], b: heim ? H[L.length % H.length] : b, id: (this.nr = (this.nr || 0) + 1), von: Math.max(s.tick, ...L.filter((q) => q.k === b).map((q) => q.von + 14)) });
  }
  /** Derselbe Weg wie in der Simulation: über Straßen, wo es welche gibt */
  weg(a, b) {
    const s = this.v.sim, key = `${a.id}|${b.id}`, alt = this.wege.get(key); if (alt && s.tick - alt.t < 600) return alt.w; if (this.zeit <= 0) return alt?.w || null; this.zeit--;
    let w = null; const F = route(s, a, b);
    if (F) { const P = F.map((c) => [(c % N) + 0.5, ((c / N) | 0) + 0.5]); if (P.length < 3) P.push([b.x, b.z]); let R = P; for (let k = 0; k < 3; k++) R = R.map((p, i) => (i && i < R.length - 1 ? [(R[i - 1][0] + p[0] * 2 + R[i + 1][0]) / 4, (R[i - 1][1] + p[1] * 2 + R[i + 1][1]) / 4] : p)); w = { P: R, u: 0.6, e: 0 }; }
    this.wege.set(key, { t: s.tick, w }); if (this.wege.size > 400) this.wege.clear(); return w;
  }
  /** Spritzenwagen mit drei Leuten: rückt von der Feuerwache aus und spritzt, bis das Feuer aus ist */
  loeschzug(alpha, R) {
    const s = this.v.sim, fx = this.v.fx; let n = 0;
    for (const b of s.buildings) {
      const f = b.brand; if (!f?.a || n >= 12) continue; const a = s.ents.get(f.a), T = s.tick + alpha; if (!a || T < f.l) continue; const w = this.weg(a, b); if (!w || w.P.length < 3) continue;
      const L = w.P.length - 1, k = Math.min(1, (T - f.l) / Math.max(1, f.w - f.l)), q = Math.min(L - 0.01, w.u + (Math.max(w.u + 0.1, L - 0.8) - w.u) * k), i = Math.floor(q), t = q - i, x = w.P[i][0] + (w.P[i + 1][0] - w.P[i][0]) * t, z = w.P[i][1] + (w.P[i + 1][1] - w.P[i][1]) * t; if (!s.friend(s.me, b.owner) && !s.visible(x, z)) continue;
      const da = k >= 1, j = Math.min(L, i + 2), d = da ? Math.atan2(b.x - x, b.z - z) : Math.atan2(w.P[j][0] - w.P[i][0], w.P[j][1] - w.P[i][1]), dx = Math.sin(d), dz = Math.cos(d), y = s.h(x, z); M.makeRotationY(d).setPosition(x, y - 0.05, z); this.z.setMatrixAt(n++, M);
      for (const [e, [v, o, clip]] of [[0.95, 0, da ? 'giessen' : 'zieh'], [-0.75, 0.3, da ? 'build' : 'walk'], [-0.75, -0.3, da ? 'build' : 'walk']].entries()) { const X = x + dx * v + dz * o, Z = z + dz * v - dx * o; M.makeRotationY(d).setPosition(X, s.h(X, Z), Z); R.zeige(`l${b.id}_${e}`, 'settler', clip, 0, e * 2.1 + b.id, M, b.owner); }
      if (da && Math.random() < 0.7) { const H = b.y + b.def.h * 0.55, e = Math.hypot(b.x - x, b.z - z), r = Math.random(); for (let q2 = 0; q2 < 3; q2++) fx.add(x + dx * 0.3, y + 0.8, z + dz * 0.3, dx * e * 1.15 + (Math.random() - 0.5) * 0.7, 2.6 + (H - y) * 0.7 + r * 0.6, dz * e * 1.15 + (Math.random() - 0.5) * 0.7, 0.95, 0.09, 0.2, 0.72, 0.86, 0.95, 0.6, 5.2, 0); }
    }
    this.z.count = n; this.z.instanceMatrix.needsUpdate = true;
  }
  /** Freier Platz für das Fest in der Nähe des Stadtzentrums */
  platz(p) {
    const s = this.v.sim, c = s.buildings.find((b) => b.owner === p && b.type === 'towncenter' && b.done); if (!c) return null;
    for (let r = c.size / 2 + 3; r < c.size / 2 + 12; r++) for (let i = 0; i < 20; i++) { const w = i * 0.3142 + 0.8, x = Math.round(c.x + Math.sin(w) * r) + 0.5, z = Math.round(c.z + Math.cos(w) * r) + 0.5, h = s.h(x, z); let ok = h > 0.3; for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2 && ok; b++) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; ok = X > 1 && Z > 1 && X < N - 2 && Z < N - 2 && !s.occ[Z * N + X] && Math.abs(s.h(X + 0.5, Z + 0.5) - h) < 0.45; } if (ok) return [x, z]; }
    return null;
  }
  /** Volksfest und Erntedank: Maibaum mit Wimpeln, ein Reigen und Zuschauer */
  feiern(alpha, R) {
    const s = this.v.sim, T = (s.tick + alpha) / 20; let n = 0;
    for (const p of s.players) {
      const e = !p.out && p.w?.er?.aktiv.find((q) => q.k === 'fest' || q.k === 'erntedank'); if (!e) { this.fest.delete(p.id); continue; } let f = this.fest.get(p.id); if (!f || f.von !== e.von) this.fest.set(p.id, (f = { von: e.von, o: this.platz(p.id) })); if (!f.o || n >= 8) continue; const [x, z] = f.o; if (!s.friend(s.me, p.id) && !s.visible(x, z)) continue;
      M.makeRotationY(0.4).setPosition(x, s.h(x, z) - 0.03, z); this.p.setMatrixAt(n++, M); this.v.sound?.every('fest', 11, () => this.v.sound.at('cheer', x, z, 0.5));
      for (let i = 0; i < 12; i++) { const tanz = i < 7, w = tanz ? (i / 7) * 6.283 + T * 0.75 : i * 1.257 + 0.3, r = tanz ? 1.15 : 2.35, X = x + Math.sin(w) * r, Z = z + Math.cos(w) * r; M.makeRotationY(tanz ? w + 1.571 : w + 3.1416).setPosition(X, s.h(X, Z), Z); R.zeige(`t${p.id}_${i}`, 'settler', tanz ? 'walk' : 'jubel', 0, i * 1.7 + p.id, M, p.id); }
    }
    this.p.count = n; this.p.instanceMatrix.needsUpdate = true;
  }
  update(alpha, R) {
    const s = this.v.sim; this.zeit = 2; let n = 0;
    for (const f of s.fuhren) {
      if (n >= MAX) break; const b = s.ents.get(f.b), l = s.ents.get(f.l); if (!b || !l) continue; const w = f.hin ? this.weg(l, b) : this.weg(b, l); if (!w || w.P.length < 2) continue;
      const L = w.P.length - 1, k = Math.min(1, Math.max(0, (s.tick - f.von + alpha) / (f.bis - f.von))), q = Math.min(L - 0.01, Math.max(0, w.u + (L - w.u - w.e) * k)), i = Math.floor(q), t = q - i, x = w.P[i][0] + (w.P[i + 1][0] - w.P[i][0]) * t, z = w.P[i][1] + (w.P[i + 1][1] - w.P[i][1]) * t; if (!s.friend(s.me, f.p) && !s.visible(x, z)) continue;
      const j = Math.min(L, i + 2), d = Math.atan2(w.P[j][0] - w.P[i][0], w.P[j][1] - w.P[i][1]), dx = Math.sin(d), dz = Math.cos(d), y = s.h(x, z);
      M.makeRotationY(d).setPosition(x - dx * 0.35, y, z - dz * 0.35); this.k.setMatrixAt(n, M); this.l.setMatrixAt(n, M); this.l.setColorAt(n++, C.set(FARBE[f.g] ?? 0xb09468));
      M.makeRotationY(d).setPosition(x + dx * 0.62, y, z + dz * 0.62); R.zeige(`f${f.von}_${f.b}_${f.g}`, 'settler', 'zieh', 0, (f.b * 1.7) % 6.28, M, f.p);
    }
    this.loeschzug(alpha, R); this.feiern(alpha, R);
    for (let i = this.rekruten.length; i--;) {
      const q = this.rekruten[i], T = (s.tick - q.von + alpha) / 20; if (T < 0) continue; const w = this.weg(q.a, q.b), S = w && w.P.length - 1; if (T > 60 || !s.ents.get(q.b.id) || (w && w.u + T * 2.4 > S - w.e)) { this.rekruten.splice(i, 1); continue; } if (!w) continue;
      const k = Math.min(S - 0.01, w.u + T * 2.4), j = Math.floor(k), t = k - j, x = w.P[j][0] + (w.P[j + 1][0] - w.P[j][0]) * t, z = w.P[j][1] + (w.P[j + 1][1] - w.P[j][1]) * t; if (!s.friend(s.me, q.p) && !s.visible(x, z)) continue; const e = w.P[Math.min(S, j + 2)];
      M.makeRotationY(Math.atan2(e[0] - w.P[j][0], e[1] - w.P[j][1])).setPosition(x, s.h(x, z), z); R.zeige(`r${q.id}`, 'settler', 'walk', 0, q.id * 1.3, M, q.p);
    }
    for (const m of [this.k, this.l]) { m.count = n; m.instanceMatrix.needsUpdate = true; } if (this.l.instanceColor) this.l.instanceColor.needsUpdate = true;
  }
}
