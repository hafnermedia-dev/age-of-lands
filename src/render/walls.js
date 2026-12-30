// Mauern und Tore: instanzierte Pfosten und Verbindungsstücke, Tore mit beweglichen Flügeln.
import * as THREE from 'three';
import { Geo, TEAMC, STOFF } from './geo.js';
import { form } from './asset.js';
import { fahnenTuch } from './tuch.js';
import { TEAM } from './shared.js';
import { plast } from './stoff.js';
import { istHoch, istMauer, hohe } from '../sim/burg.js';

/** Bauteile der Burg: Datei, Platz für so viele Stücke, Name in der Datei, falls er vom Schlüssel abweicht */
const BURGTEIL = { kern: ['burgmauer', 1500], seite: ['burgmauer', 3000], zinne: ['burgmauer', 6000], schraeg: ['burgmauer', 1500], treppe: ['treppe', 200], eckturm: ['burgturm', 300], turmzinne: ['burgturm', 900], rundturm: ['burgturm', 300], rundzinne: ['burgturm', 900], kanonenturm: ['burgturm', 300] };
for (const k of ['kern', 'seite', 'zinne', 'schraeg', 'treppe', 'eckturm', 'turmzinne', 'rundturm', 'rundzinne', 'kanonenturm']) BURGTEIL['h_' + k] = ['hochmauer', BURGTEIL[k][1], k]; // hohe Mauer: dieselben Teile mit höherem Wehrgang
Object.assign(BURGTEIL, { h_stiege: ['hochmauer', 300, 'stiege'], n_pfosten: ['niedermauer', 1500, 'pfosten'], n_stueck: ['niedermauer', 1500, 'stueck'] });
const GRABEN = { rand: ['graben', 4000], eck: ['graben', 3000] };
const FERN = 36; // ab diesem Kameraabstand die einfache Fassung
const N = 160, CAP = 1500, R = new THREE.Matrix4(), M = new THREE.Matrix4(), S = new THREE.Vector3(), C3 = new THREE.Vector3(), C = new THREE.Color();
const make = (f, ...a) => { const g = new Geo(); f(g, ...a); return g.build(); };

export class Walls {
  constructor(view) {
    this.view = view; this.list = new Map(); this.t = 0; this.mat = plast({ build: true });
    const pool = (g, cap = CAP) => { const m = new THREE.InstancedMesh(g, this.mat, cap); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, C.set(0xffffff)); view.scene.add(m); return m; };
    const teil = (n) => ['holz', 'stein'].map((s) => pool(form('gebaeude/wall', `${s}_${n}`))); this.post = teil('pfosten'); this.link = teil('stueck');
    this.burg = {}; for (const k in BURGTEIL) { const [d, n, t = k] = BURGTEIL[k], a = form(`gebaeude/${d}`, `stein_${t}`), m = (this.burg[k] = pool(a, n)); m.userData = { a, b: form(`gebaeude/${d}`, `stein_${t}_b`), n }; }
    for (const k in GRABEN) { const [d, n] = GRABEN[k], a = form(`gebaeude/${d}`, `stein_${k}`), m = (this.burg[k] = pool(a, n)); m.userData = { a, b: a, n }; }
    this.wasser = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x31504c, roughness: 0.12, metalness: 0.1 })); this.wasser.receiveShadow = true; this.wasser.frustumCulled = false; view.scene.add(this.wasser);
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
  /** Drehung eines Tors: innen liegt, wo hinter der Brücke die eigene Mauer steht oder dem Torhaus gegenüber kein Graben ist; sonst entscheidet das Stadtzentrum */
  richtung(b) {
    const s = this.view.sim, grab = !!b.def.grab, ry = Math.atan2(-b.axis[1], b.axis[0]), nx = Math.sin(ry), nz = Math.cos(ry); let q = 0;
    for (let k = 1; k <= 6 && !q; k++) { const a = !!s.wallAt(b.x + Math.round(nx * k), b.z + Math.round(nz * k), b.owner, !grab), c = !!s.wallAt(b.x - Math.round(nx * k), b.z - Math.round(nz * k), b.owner, !grab); if (a !== c) q = a === grab ? 1 : -1; }
    if (!q) { const tc = s.buildings.find((o) => o.owner === b.owner && o.type === 'towncenter'); q = tc && nx * (tc.x - b.x) + nz * (tc.z - b.z) > 0 ? 1 : -1; } return q > 0 ? ry + Math.PI : ry;
  }
  /** Torhaus: die Schildwand zeigt vom Stadtzentrum weg, das Fallgatter läuft in ihrem Schlitz */
  torhaus(e) {
    const b = e.b, r = b.axis[0] && b.axis[1] ? 'schraeg' : 'gerade', datei = istHoch(b) ? 'gebaeude/hochtor' : 'gebaeude/burgtor', g = (e.grp = new THREE.Group()), mesh = (n) => { const m = new THREE.Mesh(form(datei, n), this.mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    mesh(`stein_${r}`); e.gatter = mesh(`gatter_${r}`); e.gatter.position.z = 0.64; g.position.set(b.x, b.y, b.z); g.rotation.y = this.richtung(b); this.view.scene.add(g);
  }
  /** Zugbrücke: Rahmen auf der Stadtseite, Klappe mit Drehpunkt am Ufer, Ketten von den Pfosten zur Spitze der Klappe */
  bruecke(e) {
    const b = e.b, r = b.axis[0] && b.axis[1] ? 'schraeg' : 'gerade', g = (e.grp = new THREE.Group()), mesh = (n) => { const m = new THREE.Mesh(form('gebaeude/zugbruecke', n), this.mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    mesh(`stein_rahmen_${r}`); e.klappe = mesh(`klappe_${r}`); e.klappe.position.set(0, 0.08, -0.62); e.ketten = [-1, 1].map((t) => { const m = mesh('kette'); m.userData.t = t; return m; }); e.breit = r === 'gerade' ? 1.27 : 1.89;
    g.position.set(b.x, b.y, b.z); g.rotation.y = this.richtung(b); this.view.scene.add(g); e.open = 0;
  }
  klappen(e) {
    const a = -1.36 * (1 - e.open), y = 0.08 - Math.sin(a) * 1.2, z = -0.62 + Math.cos(a) * 1.2, dy = y - 1.85, dz = z + 0.7, L = Math.hypot(dy, dz); e.klappe.rotation.x = a;
    for (const m of e.ketten) { m.position.set(m.userData.t * e.breit, 1.85, -0.7); m.rotation.x = -Math.atan2(dy, dz); m.scale.z = L; }
  }
  updateOne(e, dt, fx, vis) {
    const b = e.b; if (e.known !== e.g.visible) { e.known = e.g.visible; this.dirty = true; }
    if (!b.done || b.hp !== e.hp) { e.hp = b.hp; this.dirty = true; }
    if (b.type === 'gate') {
      if (!e.grp || e.st !== this.stone(b)) this.gate(e); e.grp.visible = e.g.visible; e.bar.visible = !!b.locked && (e.open || 0) < 0.15;
      if (vis) { let near = false; const was = e.go; this.view.sim.near(b.x, b.z, 2.7, (u) => { if (this.view.sim.friend(b.owner, u.owner) && Math.hypot(u.x - b.x, u.z - b.z) < 2.7) near = true; }); e.go = near && !b.locked; if (was != null && was !== e.go) this.view.sound?.at('gate', b.x, b.z); e.open = (e.open || 0) + ((near && !b.locked ? 1.5 : 0) - (e.open || 0)) * Math.min(1, dt * 6); e.leaves[0].rotation.y = -e.open; e.leaves[1].rotation.y = Math.PI + e.open; }
    }
    if (b.type === 'burgtor') {
      if (!e.grp) this.torhaus(e); e.grp.visible = e.g.visible;
      if (vis) { let near = false; const was = e.go, s = this.view.sim; s.near(b.x, b.z, 3, (u) => { if (!u.o && s.friend(b.owner, u.owner) && Math.hypot(u.x - b.x, u.z - b.z) < 3) near = true; }); e.go = near && !b.locked; if (was != null && was !== e.go) this.view.sound?.at('gate', b.x, b.z); const ziel = e.go ? 1 : 0, o = e.open || 0; e.open = o + Math.sign(ziel - o) * Math.min(Math.abs(ziel - o), dt * (ziel ? 1.6 : 2.4)); e.gatter.position.y = e.open * (istHoch(b) ? 2.48 : 1.68); }
    }
    if (b.type === 'zugbruecke') {
      if (!e.grp) { this.bruecke(e); this.klappen(e); } e.grp.visible = e.g.visible;
      if (vis) { let near = false; const was = e.go, s = this.view.sim; s.near(b.x, b.z, 3.6, (u) => { if (!u.o && s.friend(b.owner, u.owner) && Math.hypot(u.x - b.x, u.z - b.z) < 3.6) near = true; }); e.go = near && !b.locked; if (was != null && was !== e.go) this.view.sound?.at('gate', b.x, b.z); const o = e.open; e.open = Math.max(0, Math.min(1, o + (e.go ? dt * 2.2 : -dt * 0.9))); if (o !== e.open) this.klappen(e); }
    }
    if (vis && !b.def.grab && b.done && b.hp < b.maxHp * 0.5 && Math.random() < dt * 2) fx.smoke(b.x, b.y + 1, b.z, 0.35, 0.18, 0.4);
  }
  /** Schreibt alle Instanzen neu, sobald sich etwas geändert hat (höchstens zehnmal pro Sekunde). */
  update(dt) {
    if ((this.t -= dt) > 0) return; const s = this.view.sim, sig = s.players.reduce((v, p) => v * 9 + p.age, 0); const fern = this.view.look.dist > FERN + (this.fern ? -3 : 0); if (fern !== this.fern) { this.fern = fern; for (const k in this.burg) { const m = this.burg[k]; m.geometry = m.userData[fern ? 'b' : 'a']; } } if (!this.dirty && sig === this.sig) return; this.t = 0.1; this.dirty = false; this.sig = sig;
    const all = [...this.post, ...this.link, ...Object.values(this.burg)]; for (const m of all) m.count = 0; this.flut = []; this.flutIx = [];
    const put = (m, b, ry, sz) => { if (m.count >= CAP) return; const k = 0.7 * Math.min(1, b.done ? b.hp / b.maxHp : 1) + 0.3; M.makeRotationY(ry).scale(S.set(1, b.done ? 1 : 0.12 + 0.85 * b.prog, sz)).setPosition(b.x, b.y, b.z); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.setRGB(k, k, k)); };
    for (const { b, g } of this.list.values()) {
      if (!g.visible || b.type === 'gate') continue; if (b.def.grab) { this.grabenStueck(b); continue; } if (b.def.gang) { this.burgStueck(b); continue; } const st = this.stone(b) ? 1 : 0, nied = b.type === 'niedermauer', glied = nied ? this.burg.n_stueck : this.link[st], w = (dx, dz) => s.wallAt(b.x + dx, b.z + dz, b.owner); put(nied ? this.burg.n_pfosten : this.post[st], b, 0, 1);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dz) || !w(dx, dz)) continue; const diag = dx && dz; if (diag && (w(dx, 0) || w(0, dz))) continue; put(glied, b, Math.atan2(dx, dz), diag ? 1.414 : 1); }
    }
    for (const m of all) if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    if (this.flut.length || this.wasser.visible) { this.wasser.visible = this.flut.length > 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.flut, 3)); g.setIndex(this.flutIx); g.computeVertexNormals(); this.wasser.geometry.dispose(); this.wasser.geometry = g; }
  }
  /** Wasserfläche und Uferränder eines Grabens; das Wasser folgt dem Boden, damit benachbarte Felder lückenlos anschließen */
  grabenStueck(b) {
    const s = this.view.sim, W = this.flut, w = (x, z) => !!s.wallAt(x, z, b.owner, true), SE = [[0, 1], [1, 0], [0, -1], [-1, 0]], Q = Math.PI / 2, voll = b.done ? 1 : b.prog, tief = 0.02 + 0.05 * voll;
    const put = (n, x, z, ry) => { const m = this.burg[n]; if (m.count >= m.userData.n) return; M.makeRotationY(ry); M.elements[5] *= 0.3 + 0.7 * voll; M.setPosition(x, b.cells.length > 1 ? s.h(x, z) : b.y, z); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.setRGB(1, 1, 1)); };
    for (const [x, z] of b.cells) {
      const h = (dx, dz) => s.h(x + dx, z + dz) + tief, i = W.length / 3; W.push(x - 0.5, h(-0.5, -0.5), z - 0.5, x - 0.5, h(-0.5, 0.5), z + 0.5, x + 0.5, h(0.5, 0.5), z + 0.5, x + 0.5, h(0.5, -0.5), z - 0.5, x, Math.max(h(0, 0), (h(-0.5, -0.5) + h(0.5, 0.5)) / 2), z); for (let k = 0; k < 4; k++) this.flutIx.push(i + k, i + ((k + 1) % 4), i + 4);
      const an = SE.map(([dx, dz]) => w(x + dx, z + dz)), quer = b.type === 'zugbruecke' && !(b.axis[0] && b.axis[1]);
      for (let k = 0; k < 4; k++) {
        const [dx, dz] = SE[k], [ex, ez] = SE[(k + 1) % 4]; if (!an[k] && !(quer && b.axis[0] * dx + b.axis[1] * dz === 0)) put('rand', x, z, k * Q);
        if (!quer && ((!an[k] && !an[(k + 1) % 4]) || (an[k] && an[(k + 1) % 4] && !w(x + dx + ex, z + dz + ez)))) put('eck', x + (dx + ex) * 0.43, z + (dz + ez) * 0.43, 0);
      }
    }
  }
  /** Setzt ein Burgteil zusammen: Zinnen nur an Seiten, an denen weder Mauer noch Treppe anschließt */
  burgStueck(b) {
    const s = this.view.sim, k = 0.7 * Math.min(1, b.done ? b.hp / b.maxHp : 1) + 0.3, hoch = b.done ? 1 : 0.1 + 0.88 * b.prog;
    const put = (n, ry, dx = 0, dz = 0) => { const m = this.burg[n]; if (m.count >= m.userData.n) return; M.makeRotationY(ry); if (dx || dz) M.multiply(R.makeTranslation(dx, 0, dz)); M.elements[1] *= hoch; M.elements[5] *= hoch; M.elements[9] *= hoch; M.setPosition(M.elements[12] + b.x, b.y, M.elements[14] + b.z); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.setRGB(k, k, k)); };
    if (b.type === 'treppe') { const [x, z] = b.cells[0]; return put(istHoch(s.ents.get(s.occ[((z - b.axis[1]) | 0) * N + ((x - b.axis[0]) | 0)])) ? 'h_treppe' : 'treppe', Math.atan2(b.axis[0], b.axis[1])); }
    const H = istHoch(b) ? 'h_' : ''; if (!H && b.done) for (const [x, z] of b.cells) for (const [dx, dz] of hohe(s, x, z)) { const m = this.burg.h_stiege; if (m.count >= m.userData.n) break; M.makeRotationY(Math.atan2(dx, dz)).scale(C3.set(1, 1, dx && dz ? 1.414 : 1)).setPosition(x, b.y, z); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, C.setRGB(k, k, k)); }
    if (b.type === 'burgtor') return;
    const w = (dx, dz) => { const o = s.wallAt(b.x + dx, b.z + dz, b.owner); if (!o?.def.gang) return false; if (o.type !== 'treppe') return true; return o.axis[0] === dx && o.axis[1] === dz && o.cells[0][0] === b.x + dx && o.cells[0][1] === b.z + dz; };
    const S = [[0, 1], [1, 0], [0, -1], [-1, 0]], an = S.map(([x, z]) => w(x, z)), quer = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => !w(x, 0) && !w(0, z) && w(x, z)), Q = Math.PI / 2; // quer[i]: Ecke zwischen Seite i und i + 1
    if (!istMauer(b)) {
      const rund = b.type === 'rundturm', dreh = quer.some(Boolean) && !an.some(Boolean) ? Q / 2 : 0; put(H + (rund ? 'rundturm' : b.type === 'kanonenturm' ? 'kanonenturm' : 'eckturm'), dreh);
      for (let i = 0; i < 4; i++) if (dreh ? !quer[i] : !an[i]) put(H + (rund ? 'rundzinne' : 'turmzinne'), i * Q + dreh); if (dreh) quer.forEach((q, i) => q && put(H + 'schraeg', i * Q + Q / 2)); return;
    }
    put(H + 'kern', 0); for (let i = 0; i < 4; i++) { if (quer[i]) put(H + 'schraeg', i * Q + Q / 2); if (an[i]) continue; put(H + 'seite', i * Q); if (!quer[i]) put(H + 'zinne', i * Q, 0.25); if (!quer[(i + 3) % 4]) put(H + 'zinne', i * Q, -0.25); }
  }
  ghost(cells) {
    const m = this.gm; m.count = 0; if (!cells) return;
    for (const c of cells) { if (m.count >= 200) break; m.setMatrixAt(m.count, M.makeTranslation(c.x, this.view.sim.h(c.x, c.z), c.z)); m.setColorAt(m.count++, C.set(c.ok ? 0x9dffa8 : c.place ? 0xffc34d : 0xff5a45)); }
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}
