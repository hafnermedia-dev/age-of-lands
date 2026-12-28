// Mauern und Tore: instanzierte Pfosten und Verbindungsstücke, Tore mit beweglichen Flügeln.
import * as THREE from 'three';
import { Geo, TEAMC, STOFF, BRICK, PLANK, HOLZ, QUADER, EISEN } from './geo.js';
import { MAT } from './materialien.js';
import { fahnenTuch } from './tuch.js';
import { laterne } from './parts.js';
import { TEAM } from './shared.js';
import { plast } from './stoff.js';

const CAP = 1500, M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(), WOOD = 0x6b4a2c, STONE = 0xa79a84, DARK = 0x3c2a1b;
const log = (g, x, z, h, r = 0.1) => { g.rohr([[x, -0.6, z, r * 1.08], [x + r * 0.08, h * 0.5, z, r * 1.02], [x, h, z, r * 0.96]], g.ton(0x86684a, 0.12), MAT.borke_kiefer, 9, false); g.cyl(0.012, r * 0.97, 0.22, x, h + 0.105, z, 0xc09a68, HOLZ, 9); };

export function wallPost(g, stone) {
  if (!stone) return log(g, 0, 0, 1.3, 0.14);
  g.kasten(0.56, 2.44, 0.56, 0, 0.16, 0, STONE, BRICK, 0.04); g.kasten(0.64, 0.1, 0.64, 0, 0.1, 0, 0xb9ad96, QUADER, 0.03); g.kasten(0.66, 0.11, 0.66, 0, 1.42, 0, 0xc2b69e, QUADER, 0.03); g.kasten(0.5, 0.1, 0.5, 0, 1.52, 0, 0xc9bda6, QUADER, 0.04);
}
/** Halbes Verbindungsstück entlang +z, Länge 0,5 */
export function wallLink(g, stone) {
  if (!stone) { for (const z of [0.2, 0.39]) log(g, 0, z, 1.12 + (z > 0.3 ? 0.1 : 0)); for (const [x, y] of [[0.115, 0.8], [-0.115, 0.35]]) { g.kasten(0.06, 0.09, 0.52, x, y, 0.25, g.ton(0x94714a, 0.1), HOLZ, 0.015); for (const z of [0.2, 0.39]) g.box(0.13, 0.025, 0.035, x * 0.75, y, z, 0xb9a37a, MAT.stroh); } return; }
  g.kasten(0.38, 2.2, 0.52, 0, 0.05, 0.25, STONE, BRICK, 0.015); g.kasten(0.46, 0.09, 0.5, 0, 0.08, 0.25, 0xb9ad96, QUADER, 0.02); g.kasten(0.48, 0.07, 0.5, 0, 1.13, 0.25, 0xc2b69e, QUADER, 0.02); g.kasten(0.38, 0.22, 0.24, 0, 1.27, 0.38, STONE, BRICK, 0.02); g.kasten(0.44, 0.05, 0.27, 0, 1.4, 0.38, 0xc9bda6, QUADER, 0.018);
}
/** Torbau entlang x mit Länge L; die Flügel werden getrennt gezeichnet. */
export function gateFrame(g, L, stone) {
  const x = L / 2 - 0.4; g.dach = stone ? 'ziegel' : 'schindel';
  for (const s of [-1, 1]) {
    if (stone) { g.kasten(0.8, 3.3, 0.9, s * x, 0.55, 0, STONE, BRICK, 0.05); for (const y of [0.12, 1.5]) g.kasten(0.88, 0.1, 0.98, s * x, y, 0, 0xc2b69e, QUADER, 0.03); for (const z of [-1, 1]) { g.box(0.1, 0.34, 0.04, s * x, 1.85, z * 0.45, 0x100c0a); g.kasten(0.2, 0.05, 0.06, s * x, 2.05, z * 0.455, 0xc2b69e, QUADER, 0.012); } g.hip(0.8, 0.6, 0.9, s * x, 2.2, 0, 0x9a5a40, 0.14); laterne(g, s * (x - 0.3), 1.25, 0.45); }
    else { for (const a of [-0.24, 0.24]) for (const b of [-0.24, 0.24]) log(g, s * x + a, b, 2, 0.12); g.kasten(0.75, 0.06, 0.75, s * x, 1.35, 0, 0x94714a, PLANK, 0.015); g.hip(0.8, 0.45, 0.8, s * x, 2.1, 0, 0x8f7450, 0.14); }
  }
  g.kasten(L - 1.2, 0.34, 0.5, 0, 1.95, 0, stone ? STONE : WOOD, stone ? BRICK : HOLZ, 0.03); if (stone) for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.13; g.kasten((L - 1.2) / 9 - 0.01, 0.24, 0.56, a * (L - 1.2) * 0.85, 1.83 - Math.abs(a) * 0.12, 0, g.ton(0xc2b69e, 0.06), QUADER, 0.02, 0, 0, -a * 0.6); }
  g.at(0, 0, 0, Math.PI / 2, () => g.gable(0.62, 0.22, L - 1.35, 0, 2.12, 0, stone ? 0x9a5a40 : 0x8f7450, stone ? STONE : WOOD, stone ? BRICK : HOLZ, 0.08));
}
/** Torflügel, Angel im Ursprung, Fläche nach +x */
export function gateLeaf(g, w) { const n = Math.max(4, Math.round(w / 0.15)); for (let i = 0; i < n; i++) g.kasten(w / n - 0.008, 1.7, 0.07, (w * (i + 0.5)) / n, 0.88, 0, g.ton(0x86623e, 0.1), HOLZ, 0.012); for (const y of [0.4, 1.35]) { g.kasten(w * 0.92, 0.11, 0.05, w / 2, y, 0.05, 0x74532f, HOLZ, 0.012); for (const z of [-0.045, 0.082]) { g.kasten(w * 0.86, 0.05, 0.016, w * 0.45, y, z, 0x4a4846, EISEN, 0.006); for (let i = 0; i < 4; i++) g.perle(0.016, w * (0.12 + i * 0.22), y, z * 1.15, 0x5a5854, EISEN); } } g.kasten(0.09, 1.32, 0.045, w / 2, 0.88, 0.045, 0x74532f, HOLZ, 0.012, 0, 0, 0.42 * Math.min(1, w / 0.7)); g.add(new THREE.TorusGeometry(0.06, 0.012, 6, 14), 0x4a4846, EISEN, w * 0.86, 0.88, 0.09); }
const make = (f, ...a) => { const g = new Geo(); f(g, ...a); return g.build(); };

export class Walls {
  constructor(view) {
    this.view = view; this.list = new Map(); this.t = 0; this.mat = plast({ build: true });
    const pool = (g) => { const m = new THREE.InstancedMesh(g, this.mat, CAP); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, C.set(0xffffff)); view.scene.add(m); return m; };
    this.post = [false, true].map((s) => pool(make(wallPost, s))); this.link = [false, true].map((s) => { const m = pool(make(wallLink, s)); return m; });
    this.geo = {};
    this.gm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 1.1, 0.9).translate(0, 0.55, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }), 200); this.gm.count = 0; this.gm.frustumCulled = false; this.gm.setColorAt(0, C.set(0xffffff)); view.scene.add(this.gm);
  }
  /** Eintrag mit derselben Schnittstelle wie BuildingView */
  add(b) {
    const e = { b, g: { visible: this.view.sim.friend(this.view.sim.me, b.owner) }, stage: 0, update: (dt, fx, vis) => this.updateOne(e, dt, fx, vis), dispose: () => this.remove(e) };
    this.list.set(b.id, e); this.dirty = true; for (const [x, z] of b.cells) this.view.world.paint(x, z, 0.95, 0, 130);
    return e;
  }
  remove(e) { this.list.delete(e.b.id); if (e.grp) this.view.scene.remove(e.grp); this.dirty = true; }
  stone(b) { return this.view.sim.players[b.owner].age >= 2; }
  gate(e) {
    const b = e.b, st = this.stone(b), diag = b.axis[0] && b.axis[1], L = diag ? 4.243 : 3, w = (L - 1.6) / 2, k = L + '|' + st;
    const q = (this.geo[k] ||= { f: make(gateFrame, L, st), l: make(gateLeaf, w), b: make((g) => { const n = 6, P = (i, k) => [k * 0.25, 0.3 - 0.6 * i / n, Math.sin(i * 1.1) * 0.015]; for (let i = 0; i < n; i++) g.quad(P(i + 1, -1), P(i + 1, 1), P(i, 1), P(i, -1), TEAMC, STOFF); g.quad(P(n, -1), [0, -0.42, 0], P(n, 1), null, TEAMC, STOFF); }) });
    if (e.grp) this.view.scene.remove(e.grp);
    const g = (e.grp = new THREE.Group()), mesh = (geo, x, ry = 0) => { const m = new THREE.Mesh(geo, this.mat); m.position.x = x; m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    mesh(q.f, 0); e.leaves = [mesh(q.l, -w), mesh(q.l, w, Math.PI)];
    e.bar = mesh((this.barGeo ||= make((g) => { for (const s of [-1, 1]) g.box(1.7, 0.16, 0.12, 0, 0.95, s * 0.14, 0x34343a); })), 0);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(q.b, fahnenTuch(b.owner)); f.position.set(0, 1.85, s * 0.33); g.add(f); }
    g.position.set(b.x, b.y, b.z); g.rotation.y = Math.atan2(-b.axis[1], b.axis[0]); this.view.scene.add(g); e.st = st;
  }
  updateOne(e, dt, fx, vis) {
    const b = e.b; if (e.known !== e.g.visible) { e.known = e.g.visible; this.dirty = true; }
    if (!b.done || b.hp !== e.hp) { e.hp = b.hp; this.dirty = true; }
    if (b.type === 'gate') {
      if (!e.grp || e.st !== this.stone(b)) this.gate(e); e.grp.visible = e.g.visible; e.bar.visible = !!b.locked && (e.open || 0) < 0.15;
      if (vis) { let near = false; const was = e.go; this.view.sim.near(b.x, b.z, 2.7, (u) => { if (this.view.sim.friend(b.owner, u.owner) && Math.hypot(u.x - b.x, u.z - b.z) < 2.7) near = true; }); e.go = near && !b.locked; if (was != null && was !== e.go) this.view.sound?.at('gate', b.x, b.z); e.open = (e.open || 0) + ((near && !b.locked ? 1.5 : 0) - (e.open || 0)) * Math.min(1, dt * 6); e.leaves[0].rotation.y = -e.open; e.leaves[1].rotation.y = Math.PI + e.open; }
    }
    if (vis && b.done && b.hp < b.maxHp * 0.5 && Math.random() < dt * 2) fx.smoke(b.x, b.y + 1, b.z, 0.35, 0.18, 0.4);
  }
  /** Schreibt alle Instanzen neu, sobald sich etwas geändert hat (höchstens zehnmal pro Sekunde). */
  update(dt) {
    if ((this.t -= dt) > 0) return; const s = this.view.sim, sig = s.players.reduce((v, p) => v * 9 + p.age, 0); if (!this.dirty && sig === this.sig) return; this.t = 0.1; this.dirty = false; this.sig = sig;
    const all = [...this.post, ...this.link]; for (const m of all) m.count = 0;
    const put = (m, b, ry, sz) => { if (m.count >= CAP) return; const k = 0.7 * Math.min(1, b.done ? b.hp / b.maxHp : 1) + 0.3; M.makeRotationY(ry).scale(S.set(1, b.done ? 1 : 0.12 + 0.85 * b.prog, sz)).setPosition(b.x, b.y, b.z); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.setRGB(k, k, k)); };
    for (const { b, g } of this.list.values()) {
      if (!g.visible || b.type === 'gate') continue; const st = this.stone(b) ? 1 : 0, w = (dx, dz) => s.wallAt(b.x + dx, b.z + dz, b.owner); put(this.post[st], b, 0, 1);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dz) || !w(dx, dz)) continue; const diag = dx && dz; if (diag && (w(dx, 0) || w(0, dz))) continue; put(this.link[st], b, Math.atan2(dx, dz), diag ? 1.414 : 1); }
    }
    for (const m of all) if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  ghost(cells) {
    const m = this.gm; m.count = 0; if (!cells) return;
    for (const c of cells) { if (m.count >= 200) break; m.setMatrixAt(m.count, M.makeTranslation(c.x, this.view.sim.h(c.x, c.z), c.z)); m.setColorAt(m.count++, C.set(c.ok ? 0x9dffa8 : c.place ? 0xffc34d : 0xff5a45)); }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}
