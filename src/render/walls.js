// Mauern und Tore: instanzierte Pfosten und Verbindungsstücke, Tore mit beweglichen Flügeln.
import * as THREE from 'three';
import { Geo, TEAMC, STOFF } from './geo.js';
import { form } from './asset.js';
import { fahnenTuch } from './tuch.js';
import { TEAM } from './shared.js';
import { plast } from './stoff.js';

const CAP = 1500, M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color();
const make = (f, ...a) => { const g = new Geo(); f(g, ...a); return g.build(); };

export class Walls {
  constructor(view) {
    this.view = view; this.list = new Map(); this.t = 0; this.mat = plast({ build: true });
    const pool = (g) => { const m = new THREE.InstancedMesh(g, this.mat, CAP); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, C.set(0xffffff)); view.scene.add(m); return m; };
    const teil = (n) => ['holz', 'stein'].map((s) => pool(form('gebaeude/wall', `${s}_${n}`))); this.post = teil('pfosten'); this.link = teil('stueck');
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
    const b = e.b, st = this.stone(b), diag = b.axis[0] && b.axis[1], L = diag ? 4.243 : 3, w = (L - 1.6) / 2, r = diag ? 'schraeg' : 'gerade', k = r + st;
    const q = (this.geo[k] ||= { f: form('gebaeude/gate', `${st ? 'stein' : 'holz'}_${r}`), l: form('gebaeude/gate', `fluegel_${r}`), b: make((g) => { const n = 6, P = (i, k) => [k * 0.25, 0.3 - 0.6 * i / n, Math.sin(i * 1.1) * 0.015]; for (let i = 0; i < n; i++) g.quad(P(i + 1, -1), P(i + 1, 1), P(i, 1), P(i, -1), TEAMC, STOFF); g.quad(P(n, -1), [0, -0.42, 0], P(n, 1), null, TEAMC, STOFF); }) });
    if (e.grp) this.view.scene.remove(e.grp);
    const g = (e.grp = new THREE.Group()), mesh = (geo, x, ry = 0) => { const m = new THREE.Mesh(geo, this.mat); m.position.x = x; m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    mesh(q.f, 0); e.leaves = [mesh(q.l, -w), mesh(q.l, w, Math.PI)];
    e.bar = mesh(form('gebaeude/gate', 'riegel'), 0);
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
