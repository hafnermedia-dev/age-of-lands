// Gebäude im Spiel: Modell, Gerüst, Fahne, Rauch und Schäden. Die Modelle stammen aus gebaeude.js.
import * as THREE from 'three';
import { Geo, HOLZ, EISEN, STOFF } from './geo.js';
import { MAT } from './materialien.js';
import { TEAM, U, lochen } from './shared.js';
import { plast } from './stoff.js';
import { fahnenTuch } from './tuch.js';
import { blenderModell, volksfarben, bewege } from './gebaeude.js';
import { Lagerbild } from './lagerbild.js';
import { ANLAGE, pflanze } from './anlagen.js';

export const buildingMat = (own) => plast({ build: true, own });
let nurTiefe;
/** Erst nur die Tiefe zeichnen: verdeckte Dächer und Wände werden danach nicht mehr beleuchtet. Gilt für fertige, unbeschädigte Häuser, bei denen kein Teil fehlt. */
const vorMat = () => { if (!nurTiefe) { nurTiefe = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }); nurTiefe.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); lochen(s, false, true); }; nurTiefe.customProgramCacheKey = () => 'hausTiefe'; } return nurTiefe; };

let scaffolds = {}, flagGeo, plain;
const simple = () => (plain ||= plast({ fuss: 0, side: THREE.DoubleSide }));
function scaffold(s, h) {
  const k = s + '|' + h; if (scaffolds[k]) return scaffolds[k];
  const g = new Geo(), e = s / 2 + 0.05, n = s, L = Math.ceil(h * 0.7);
  for (let i = 0; i <= n; i++) { const p = -e + (i * 2 * e) / n; for (const q of [-e, e]) { g.rohr([[p, -0.6, q, 0.05], [p + 0.02, h / 2, q, 0.045], [p, h + 0.25, q, 0.036]], g.ton(0x9a7a50, 0.1), MAT.holz, 7); if (i && i < n) g.rohr([[q, -0.6, p, 0.05], [q, h / 2, p + 0.02, 0.045], [q, h + 0.25, p, 0.036]], g.ton(0x9a7a50, 0.1), MAT.holz, 7); } }
  for (let l = 1; l <= L; l++) { const y = (l * h) / L - 0.2; for (const q of [-e, e]) { for (let k = 0; k < 2; k++) { g.kasten(2 * e + 0.2, 0.035, 0.13, 0, y, q - 0.075 + k * 0.15, g.ton(0xb08a55, 0.1), HOLZ, 0.008); g.kasten(0.13, 0.035, 2 * e + 0.2, q - 0.075 + k * 0.15, y + 0.036, 0, g.ton(0xb08a55, 0.1), HOLZ, 0.008); } g.cyl(0.028, 0.028, 2 * e * 1.05, 0, y - h / L / 2, q, 0x8a653a, HOLZ, 6, 0, 0, l % 2 ? 1.2 : -1.2); for (let k = 0; k < 4; k++) g.rohr([[q, y - h / L + 0.1, -e + 0.14, 0.018], [q, y + 0.2, -e + 0.14, 0.018]], 0x93714a, HOLZ, 5); } }
  return (scaffolds[k] = g.build());
}

export class BuildingView {
  constructor(view, b) {
    this.b = b; this.view = view; this.age = (view.sim.players[b.owner] || view.sim.players[0]).age; this.g = new THREE.Group();
    this.g.position.set(b.x, b.y, b.z); this.g.rotation.y = ((b.rot || 0) * Math.PI) / 2;
    this.u = { uBuild: { value: b.done ? 99 : 0 }, uBurn: { value: 0 }, uTeam: { value: TEAM[b.owner] || TEAM[8] }, uPhase: { value: 2 }, uSchad: { value: 0 }, uGr: { value: volksfarben((view.sim.players[b.owner] || view.sim.players[0]).civ) } }; this.mat = buildingMat(this.u);
    this.setModel(); this.t = Math.random() * 9; if (b.def.stapel) this.lager = new Lagerbild(this.g, b);
    if (!b.done) { this.sc = new THREE.Mesh(scaffold(b.size, b.def.h * 0.75), simple()); this.sc.castShadow = true; this.g.add(this.sc); }
    view.scene.add(this.g); view.world.paint(b.x, b.z, b.size * 0.95, 0, 210);
  }
  setModel() {
    const b = this.b, m = (this.m = blenderModell(b.type, this.age, b)); this.u.uGr.value = volksfarben((this.view.sim.players[b.owner] || this.view.sim.players[0]).civ, m.farbe); if (this.k) this.g.remove(this.k); this.k = new THREE.Group(); this.k.scale.set(...m.mass); this.g.add(this.k); // eine Achse mit Minus: gespiegelt
    this.teile = []; if (m.warte) m.warte.then(() => { if (!this.weg) this.setModel(); }, () => setTimeout(() => { if (!this.weg) this.setModel(); }, 5000)); // Leitung weg: später noch einmal
    this.st = b.st;
    for (const q of m.teile) { if (b.type === 'toolsmith') continue; // den Hammer schwingt jetzt der Schmied
      const t = new THREE.Mesh(q.geo, this.mat); t.position.set(...q.ort); t.castShadow = true; this.k.add(t); this.teile.push({ m: t, q, gross: q.weise === 'dreh' || q.geo.boundingSphere.radius > 0.4 }); }
    if (this.mesh) this.g.remove(this.pole, this.flag);
    this.nah = true; this.fernGeo = null; this.mesh = new THREE.Mesh(m.geo, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.k.add(this.mesh); this.vor = new THREE.Mesh(m.geo, vorMat()); this.vor.renderOrder = -1; this.vor.visible = false; this.k.add(this.vor);
    const f = m.flag || [b.size / 2 - 0.15, 1.7, b.size / 2 - 0.15, 0.55], y0 = m.flag ? 0 : -1.7;
    const pg = new Geo(); pg.cyl(0.025, 0.03, 1.2 * f[3] - y0, 0, (1.2 * f[3] + y0) / 2, 0, 0x6a4f35, HOLZ, 8); pg.kugel(0.05, 0, 1.2 * f[3], 0, 0xd9b04c, EISEN);
    this.pole = new THREE.Mesh(pg.build(), simple()); this.pole.position.set(f[0], f[1], f[2]); this.g.add(this.pole);
    flagGeo ||= new THREE.PlaneGeometry(1, 0.6, 8, 2).translate(0.5, 0, 0);
    this.flag = new THREE.Mesh(flagGeo.clone(), fahnenTuch(b.owner)); if (!this.flag.geometry.attributes.aMat) { const n = this.flag.geometry.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c[i * 3] = c[i * 3 + 2] = 1; this.flag.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.flag.geometry.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(n).fill(STOFF), 1)); }
    this.flag.position.set(f[0], f[1] + 1.2 * f[3] - 0.34 * f[3], f[2]); this.flag.scale.setScalar(f[3]); this.flag.castShadow = true; this.g.add(this.flag);
  }
  /** Nah alle Einzelheiten, fern dieselben Umrisse mit einem Bruchteil der Dreiecke */
  stufe() { const v = this.view, b = this.b, d = v.cam.position.distanceTo(this.g.position), nah = d < [17, 27, 44, 70][v.q] * (this.nah ? 1.08 : 1); if (nah === this.nah) return; if (!nah) this.fernGeo ||= blenderModell(b.type, this.age, b, false); this.nah = nah; this.mesh.geometry = this.vor.geometry = nah ? this.m.geo : this.fernGeo.geo; }
  update(dt, fx, visible) {
    const b = this.b, age = b.id < 0 ? this.age : this.view.sim.players[b.owner].age; this.t += dt;
    if (visible && age !== this.age && (this.wait = (this.wait ?? 1.2 + Math.random() * 4.5) - dt) <= 0) { this.wait = undefined; this.age = age; this.setModel(); for (let i = 0; i < 14; i++) fx.dust(b.x + (Math.random() - 0.5) * b.size, b.y + Math.random() * 2, b.z + (Math.random() - 0.5) * b.size, 1); }
    if (b.st !== this.st && visible) { this.setModel(); for (let i = 0; i < 14; i++) fx.dust(b.x + (Math.random() - 0.5) * b.size, b.y + Math.random() * 2, b.z + (Math.random() - 0.5) * b.size, 1); }
    if (visible) { this.u.uBuild.value = b.done || this.m.blender ? 99 : b.prog * b.def.h - 0.3; this.u.uPhase.value = b.done ? 2 : b.prog * 1.02; }
    const ger = !b.done || !!b.umbau || this.wait != null; if (visible && this.sc && !ger) { this.g.remove(this.sc); this.sc = null; } else if (visible && !this.sc && ger && !b.def.wall) { this.sc = new THREE.Mesh(scaffold(b.size, b.def.h * 0.75), simple()); this.sc.castShadow = true; this.g.add(this.sc); }
    if (this.teile.length) { this.lauf = (this.lauf ?? 0) + ((b.done ? (b.def.jobs || b.def.strom || b.def.wasser ? b.eff || 0 : 1) : 0) - (this.lauf ?? 0)) * Math.min(1, dt * 1.5); this.lt = (this.lt || 0) + dt * this.lauf; for (const { m, q, gross } of this.teile) { m.visible = this.nah || gross; if (m.visible) bewege(m, q, this.lt); } }
    this.flag.visible = this.pole.visible = b.done && (b.def.kat !== 'zier' || b.type === 'fahnenmast'); if (b.done && visible && !this.gruen && ANLAGE[b.type]) this.gruen = pflanze(this.view.world.wald, `g${b.id}`, b.type, b.id, b.x, b.y, b.z, this.g.rotation.y);
    if (this.lager && visible) this.lager.zeige(this.view.sim, this.nah); if (!this.g.visible) return; this.stufe();
    const p = this.flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(this.t * 6 - x * 7) * 0.13 * x); } p.needsUpdate = true;
    const dmg = b.done ? 1 - b.hp / b.maxHp : 0; this.u.uBurn.value = Math.max(0, dmg - 0.2) * 0.9; this.u.uSchad.value = dmg > 0.2 ? dmg : 0; this.vor.visible = b.done && dmg <= 0.2 && !b.def.wall && this.u.uBuild.value === 99 && this.u.uPhase.value === 2;
    if (!visible) return;
    if ((this.s = (this.s || 0) - dt) <= 0) {
      this.s = 0.22; if (b.type === 'campfire' && b.done) fx.fire(b.x, b.y + 0.3, b.z, 0.7); const an = b.def.jobs ? b.eff || 0 : 1, fett = (b.def.rauch || 0) > 2 ? 1.7 : 1; const cr = Math.cos(this.g.rotation.y), sr = Math.sin(this.g.rotation.y); if (b.done && Math.random() < an) for (const p of this.m.smoke) { const q = [p[0] * cr + p[2] * sr, p[1], p[2] * cr - p[0] * sr]; if (fett > 1) fx.smoke(b.x + q[0], b.y + q[1], b.z + q[2], 0.5, 0.3, 0.45); else fx.smoke(b.x + q[0], b.y + q[1], b.z + q[2], 0.32, 0.55, 0.35); }
      if (b.brand) { const k = b.brand.k, h = b.def.h, da = b.brand.w && this.view.sim.tick >= b.brand.w; for (let i = 0; i < 2 + k * 9; i++) { const a = (i * 2.4 + b.id) % 6.283, r = b.size * 0.36 * ((i * 0.618) % 1), x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, y = b.y + h * (0.35 + 0.45 * ((i * 0.37 + b.id * 0.13) % 1)); fx.fire(x, y, z); if (i % 3 === 0) fx.smoke(x, y + 0.5, z, 0.5 + k * 0.4, 0.1, 0.35 + k * 0.3); } if (da) fx.smoke(b.x, b.y + h * 0.6, b.z, 0.7, 0.92, 0.45); }
      else if (dmg > 0.35) for (let i = 0; i < dmg * 7; i++) { const x = b.x + (Math.sin(i * 4 + b.id) * b.size) / 3, z = b.z + (Math.cos(i * 7 + b.id) * b.size) / 3; fx.fire(x, b.y + b.def.h * (0.3 + 0.35 * ((i * 0.37) % 1)), z); if (i % 2) fx.smoke(x, b.y + b.def.h * 0.75, z, 0.7, 0.12, 0.6); }
    }
  }
  dispose() { for (const id of this.gruen || []) this.view.world.wald.del(id); this.weg = true; this.view.scene.remove(this.g); this.mat.dispose(); }
}
