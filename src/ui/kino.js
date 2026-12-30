// Kinokamera: freier Flug, Drohne, Umkreisen, Schiene, Pfad, Überflug, Zielverfolgung, Aufzeichnung und automatische Regie.
// Läuft über view.ride. Beim Verlassen übernimmt die Strategiekamera die Lage, deshalb springt nichts.
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { NEIGUNG, blick } from '../render/kamera.js';

const V = new THREE.Vector3(), W = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), klemm = (v, a, b) => Math.min(b, Math.max(a, v)), weich = (t) => { t = klemm(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
export const ARTEN = { regie: 'Automatische Regie', frei: 'Freier Flug', drohne: 'Drohne', orbit: 'Umkreisen', ziel: 'Ziel verfolgen', flug: 'Überflug', schiene: 'Kameraschiene', pfad: 'Kamerapfad', band: 'Aufnahme abspielen' };
/** Wie sehenswert ein Ereignis ist und wie lange es das bleibt (Sekunden) */
const WERT = { meteor: [12, 12], quake: [11, 10], flames: [8, 14], lightning: [5, 5], collapse: [9, 9], age: [9, 14], war: [7, 12], built: [4, 12], cannon: [2.2, 8], boom: [2, 8], clash: [0.9, 8], shot: [0.5, 7], alert: [6, 14], treasure: [4, 9], ship: [6, 12], natur: [7, 14], hill: [6, 12], out: [6, 12] };

/** Merkt sich, wo etwas geschieht. Kämpfe sammeln sich in Feldern von zehn Metern. */
export class Regie {
  constructor(sim) { this.sim = sim; this.o = new Map(); this.t = 0; this.letzte = []; }
  sieht(x, z) { return this.sim.sb || this.sim.visible(x, z); }
  zentrum(p) { return this.sim.buildings.find((b) => b.owner === p && b.type === 'towncenter'); }
  event(e) {
    let w = WERT[e.e]; if (!w) return; let { x, z } = e; if (x == null && e.id != null) { const t = this.sim.get(e.id); if (t) ({ x, z } = t); } if (e.e === 'built' && e.wall) return; if (e.e === 'collapse') ({ x, z } = e.b); if (x == null) { const b = this.zentrum(e.p ?? this.sim.me); if (!b) return; ({ x, z } = b); } if (!this.sieht(x, z)) return;
    const b = e.e === 'built' && this.sim.get(e.id ?? e.b); if (b?.type === 'towncenter') w = [10, 16]; const k = `${(x / 10) | 0},${(z / 10) | 0}`, a = this.o.get(k); if (a && a.w > 0.3) { const q = w[0] / (a.w + w[0]); a.x += (x - a.x) * q; a.z += (z - a.z) * q; a.w = Math.min(26, a.w + w[0]); a.dauer = Math.max(a.dauer, w[1]); a.art = w[0] >= 4 ? e.e : a.art; } else this.o.set(k, { x, z, w: w[0], dauer: w[1], art: e.e });
  }
  update(dt) { for (const [k, a] of this.o) if ((a.w *= Math.exp(-dt / a.dauer)) < 0.15) this.o.delete(k); }
  /** Züge ganzer Heere, die gerade unterwegs sind */
  heere() { const c = new Map(); for (const u of this.sim.units) { if (u.anim !== 'walk' || u.def.tags.includes('civil') || !this.sieht(u.x, u.z)) continue; const k = `${(u.x / 12) | 0},${(u.z / 12) | 0}`, a = c.get(k) || { x: 0, z: 0, n: 0, r: 0, dir: u.dir, ids: [] }; a.x += u.x; a.z += u.z; a.n++; if (u.def.mounted) a.r++; a.ids.push(u.id); c.set(k, a); } return [...c.values()].filter((a) => a.n >= 5).map((a) => ({ x: a.x / a.n, z: a.z / a.n, w: Math.min(9, 2 + a.n * 0.22 + a.r * 0.3), dir: a.dir, ids: a.ids, art: a.r > a.n / 2 ? 'reiter' : 'heer' })); }
  /** Sehenswerte Orte, wenn nichts geschieht: Städte, Posten, arbeitende Siedler, Mühlen */
  orte() {
    const s = this.sim, L = []; for (const b of s.buildings) if (!b.cells && b.done && this.sieht(b.x, b.z)) L.push({ x: b.x, z: b.z, w: { towncenter: 2.6, mill: 1.9, market: 1.7, foundry: 1.7, tower: 1.4, plantation: 1.6, post: 1.5, barracks: 1.4, stable: 1.5, house: 1 }[b.type] || 1.2, art: 'bau', ids: [b.id] });
    let i = 0; for (const u of s.units) if (this.sieht(u.x, u.z) && ['chop', 'asten', 'saegen', 'brechen', 'schaufeln', 'schmieden', 'loeschen', 'mine', 'build', 'gather', 'sense', 'farm', 'saeen', 'pflueck'].includes(u.anim) && i++ % 5 === 0) L.push({ x: u.x, z: u.z, w: 1.5, art: 'arbeit', ids: [u.id], dir: u.dir });
    if (s.hill && this.sieht(s.hill.x, s.hill.z)) L.push({ x: s.hill.x, z: s.hill.z, w: 2, art: 'bau' }); return L.length ? L : [{ x: N / 2, z: N / 2, w: 1, art: 'land' }];
  }
  /** Nächstes Motiv; zuletzt Gezeigtes zählt weniger, Nahes etwas mehr */
  motiv(x, z, zufall = Math.random) {
    const L = [...this.o.values(), ...this.heere(), ...this.orte()]; let b = null, bs = -1; for (const o of L) { let w = o.w * (0.75 + zufall() * 0.5) * (1 - Math.min(0.35, Math.hypot(o.x - x, o.z - z) / 400)); this.letzte.forEach((q, i) => { if (Math.hypot(q.x - o.x, q.z - o.z) < 9) w *= o.w > 5 ? 0.55 : 0.12 + 0.12 * (this.letzte.length - i); }); if (w > bs) { bs = w; b = o; } }
    this.letzte.push({ x: b.x, z: b.z }); if (this.letzte.length > 6) this.letzte.shift(); return b;
  }
  /** Der belebteste Kampf oder das jüngste Ereignis */
  brennpunkt() { let b = null; for (const o of this.o.values()) if (!b || o.w > b.w) b = o; return b; }
}

/** Glatte Fahrt durch Schlüsselstellen; a: { p, q, fov, t? } */
export class Fahrt {
  constructor(L, kreis = false) { this.L = kreis ? [...L, L[0]] : L; this.c = new THREE.CatmullRomCurve3(this.L.map((k) => k.p.clone()), false, 'centripetal'); this.c.arcLengthDivisions = 40 * this.L.length; this.lang = this.c.getLength(); }
  /** s: 0 bis 1 nach zurückgelegtem Weg; schreibt Ort, Richtung und Blickfeld nach z */
  bei(s, z) { const n = this.L.length - 1, t = this.lang > 0.01 ? this.c.getUtoTmapping(klemm(s, 0, 1)) : klemm(s, 0, 1), i = Math.min(n - 1, (t * n) | 0), f = weich(t * n - i), a = this.L[i], b = this.L[i + 1]; if (this.lang > 0.01) this.c.getPoint(t, z.p); else z.p.copy(a.p); z.q.copy(a.q).slerp(b.q, f); z.fov = a.fov + (b.fov - a.fov) * f; }
}

export class Kino {
  constructor(g) { this.g = g; this.v = g.view; this.sim = g.sim; this.regie = new Regie(g.sim); this.an = null; this.weg = []; this.aufnahme = null; this.band = null; this.fov = 40; this.tiefe = true; this.z = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 40 }; this.a = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 36 }; this.vel = new THREE.Vector3(); this.scharf = 20; this.t = 0; }
  // ---------- Ein und aus ----------
  start(art = 'regie') {
    if (art === 'pfad' && this.weg.length < 2) return this.g.log('Für einen Pfad braucht es mindestens zwei Stellen. Fügt sie im freien Flug hinzu.', 1); if (art === 'schiene' && this.weg.length < 2) return this.g.log('Für eine Schiene braucht es zwei Stellen. Fügt sie im freien Flug hinzu.', 1); if (art === 'band' && !(this.band?.length > 1)) return this.g.log('Es gibt noch keine Aufnahme.', 1);
    const c = this.v.cam, l = this.v.look; this.merke(); if (!this.an) { this.fov0 = l.tfov; this.pitch = this.v.k.neig; this.yaw = l.yaw; } else { const d = V.set(0, 0, -1).applyQuaternion(c.quaternion); this.pitch = Math.asin(klemm(-d.y, -1, 1)); this.yaw = Math.atan2(-d.x, -d.z); }
    if (this.g.sb) this.g.sb.cam = 'frei'; this.an = art; this.t = this.zt = 0; this.vel.set(0, 0, 0); this.ty = this.yaw; this.tp = this.pitch; this.dreht = this.nick = 0; this.shot = this.bahn = null; this.z.p.copy(c.position); this.z.q.copy(c.quaternion); this.ids = this.g.sel.filter((i) => this.sim.get(i)); this.mitte = { x: l.x, z: l.z, y: this.v.gy + 1, r: Math.max(7, l.dist) }; this.v.ride = (dt) => this.schritt(dt); this.g.nurBild(true); this.zeige(); return true;
  }
  /** Übergabe an die Strategiekamera genau an der Stelle, an der die Kinokamera steht */
  stop() { if (!this.an) return; this.an = null; this.v.ride = null; this.lupe(false); const c = this.v.cam, k = this.v.k; k.ausLage(c.position, c.quaternion); k.look.fov = c.fov; k.look.tfov = this.fov0 || k.fovNorm; if (k.look.tpitch < 0.5) k.look.tpitch = 0.6; if (this.aufnahme) this.rec(); this.v.post.fokus = null; this.g.nurBild(false); this.zeige(); }
  merke() { const c = this.v.cam; this.a.p.copy(c.position); this.a.q.copy(c.quaternion); this.a.fov = c.fov; this.ue = 0; this.ud = 2.2; }
  /** Zeitlupe nur dort, wo das Spiel allein den Takt bestimmt */
  lupe(an) { const g = this.g; if (g.netz || !!this.lup === an) return; this.lup = an; if (an) { this.tempo = g.speed; g.speed = this.tempo * 0.25; } else g.speed = this.tempo; }
  stelle() { const c = this.v.cam; this.weg.push({ p: c.position.clone(), q: c.quaternion.clone(), fov: c.fov }); this.zeige(); }
  rec() { if (this.aufnahme) { if (this.aufnahme.length > 1) this.band = this.aufnahme; this.aufnahme = null; } else { this.aufnahme = []; this.rt = 0; } this.zeige(); }

  // ---------- Bild für Bild ----------
  schritt(dt) {
    const c = this.v.cam, z = this.z; this.t += dt; this['m_' + this.an](dt); // jede Art schreibt ihren Wunsch nach z
    if (this.an !== 'band') { const min = this.dach(z.p.x, z.p.z) + 0.45; if (z.p.y < min) z.p.y = min; } this.ue = Math.min(1, (this.ue ?? 1) + dt / this.ud); const s = weich(this.ue);
    if (s < 1) { c.position.lerpVectors(this.a.p, z.p, s); c.position.y += Math.sin(s * Math.PI) * Math.min(16, this.a.p.distanceTo(z.p) * 0.16); c.quaternion.slerpQuaternions(this.a.q, z.q, s); const b = this.dach(c.position.x, c.position.z) + 0.45; if (c.position.y < b) c.position.y = b; } else { c.position.copy(z.p); c.quaternion.copy(z.q); }
    const f = this.a.fov + (z.fov - this.a.fov) * s; c.updateMatrixWorld(); this.v.linse(f, 0.12); this.v.k.ausLage(c.position, c.quaternion);
    if (this.aufnahme && (this.rt -= dt) <= 0) { this.rt = 0.1; this.aufnahme.push({ p: c.position.clone(), q: c.quaternion.clone(), fov: f }); if (this.aufnahme.length > 3000) this.rec(); }
    if (this.tiefe) { const m = this.motivTiefe(); this.scharf += (m - this.scharf) * (1 - Math.exp(-dt * 3)); this.v.post.fokus = this.scharf; } else this.v.post.fokus = null;
  }
  dach(x, z) { return this.v.k.dach(x, z); }
  /** Entfernung zum Motiv: Ziel, sonst der Boden in der Bildmitte */
  motivTiefe() { const c = this.v.cam.position; if (this.auf) return this.auf.distanceTo(c); const g = this.v.ground(innerWidth / 2, innerHeight * 0.55); return g ? Math.hypot(g.x - c.x, g.z - c.z, c.y - this.sim.h(g.x, g.z)) : 60; }
  schau(p, ziel) { this.z.p.copy(p); M.lookAt(p, ziel, UP); this.z.q.setFromRotationMatrix(M); this.auf = (this.auf0 ||= new THREE.Vector3()).copy(ziel); }
  m_frei(dt) {
    const g = this.g, k = g.keys, x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), z = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0), y = (k.has('PageUp') ? 1 : 0) - (k.has('PageDown') ? 1 : 0), q = (k.has('KeyQ') ? 1 : 0) - (k.has('KeyE') ? 1 : 0), tempo = g.tempoTaste(); this.auf = null;
    this.dreht += (q * 1.2 - this.dreht) * (1 - Math.exp(-dt * 5)); this.ty += this.dreht * dt; const e = 1 - Math.exp(-dt * 9); this.yaw += (this.ty - this.yaw) * e; this.pitch += (this.tp - this.pitch) * e; blick(this.yaw, this.pitch, this.z.q);
    const h = Math.max(1, this.z.p.y - Math.max(0, this.sim.h(this.z.p.x, this.z.p.z))); V.set(x, 0, z).applyQuaternion(this.z.q); V.y += y * 0.8; if (V.lengthSq() > 1) V.normalize(); V.multiplyScalar((4 + h * 0.7) * tempo); if (this.stoss) { V.addScaledVector(W.set(0, 0, -1).applyQuaternion(this.z.q), this.stoss); this.stoss *= Math.exp(-dt * 4); if (Math.abs(this.stoss) < 0.1) this.stoss = 0; }
    this.vel.lerp(V, 1 - Math.exp(-dt * 3.5)); this.z.p.addScaledVector(this.vel, dt); this.rahmen(); this.z.fov = this.fov;
  }
  rahmen() { const p = this.z.p; p.x = klemm(p.x, 2, N - 2); p.z = klemm(p.z, 2, N - 2); p.y = Math.min(p.y, 70); }
  /** Schwebt ruhig über das Land und hält auf Sehenswertes zu */
  m_drohne(dt) {
    if (!this.shot || Math.hypot(this.shot.x - this.z.p.x, this.shot.z - this.z.p.z) < 7 || this.t - this.zt > 26) { this.shot = this.regie.motiv(this.z.p.x, this.z.p.z); this.zt = this.t; } const p = this.z.p, d = Math.atan2(-(this.shot.x - p.x), -(this.shot.z - p.z)) - this.yaw, soll = klemm(Math.atan2(Math.sin(d), Math.cos(d)), -1, 1) * 0.42; this.dreht += (soll - this.dreht) * (1 - Math.exp(-dt * 0.9)); this.yaw += this.dreht * dt; this.pitch += (0.36 - this.pitch) * (1 - Math.exp(-dt * 0.8)); blick(this.yaw, this.pitch, this.z.q);
    let g = 0; for (const s of [0, 4, 8]) g = Math.max(g, this.dach(p.x - Math.sin(this.yaw) * s, p.z - Math.cos(this.yaw) * s)); const y = g + 7.5 + Math.sin(this.t * 0.35) * 0.8; p.x -= Math.sin(this.yaw) * dt * 4.6; p.z -= Math.cos(this.yaw) * dt * 4.6; p.y += (y - p.y) * (1 - Math.exp(-dt * 0.9)); this.rahmen(); this.z.fov = this.fov + 6; this.auf = null;
  }
  punkt() { const e = this.ids?.length ? this.v.ziel(this.ids) : null; if (e) return { x: e.x, z: e.z, y: Math.max(0, this.sim.h(e.x, e.z)) + e.h, r: klemm(e.r * 4.2 + 3, 5, 40), dir: e.dir }; if (this.ids?.length) this.ids = null; return this.mitte; }
  m_orbit(dt) { const m = this.punkt(); this.yaw += dt * 0.14; const p = klemm(this.pitch, 0.2, 1.1); this.schau(V.set(m.x + Math.sin(this.yaw) * Math.cos(p) * m.r, m.y + Math.sin(p) * m.r, m.z + Math.cos(this.yaw) * Math.cos(p) * m.r).clone(), W.set(m.x, m.y, m.z)); this.z.fov = this.fov; }
  /** Schulterblick, der dem Ziel nachläuft; ohne Auswahl folgt sie dem auffälligsten Heer */
  m_ziel(dt) { if (!this.ids?.length) { const h = this.regie.heere().sort((a, b) => b.w - a.w)[0], u = h ? h.ids[0] : this.sim.units.find((q) => q.owner === this.sim.me)?.id; if (!u) return this.m_orbit(dt); this.ids = [u]; this.merke(); } const m = this.punkt(), soll = (m.dir ?? this.yaw - Math.PI) + Math.PI, d = soll - this.yaw; this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 1.4)); this.schau(V.set(m.x + Math.sin(this.yaw + 0.35) * m.r, m.y + m.r * 0.32, m.z + Math.cos(this.yaw + 0.35) * m.r).clone(), W.set(m.x, m.y + 0.2, m.z)); this.z.fov = this.fov; }
  m_schiene(dt) { const f = (this.bahn = this.bahnZu(this.weg.slice(0, 2), false)); f.bei(weich(0.5 - 0.5 * Math.cos((this.t * Math.PI) / Math.max(6, f.lang / 3))), this.z); this.auf = null; }
  m_pfad() { const f = (this.bahn = this.bahnZu(this.weg, this.weg.length > 2)); f.bei((this.t / Math.max(8, f.lang / 4.5)) % 1, this.z); this.auf = null; }
  bahnZu(L, kreis) { if (this.bahn && this.bahn.von === this.an + L.length) return this.bahn; const f = new Fahrt(L, kreis); f.von = this.an + L.length; return f; }
  m_band() { const L = this.band, t = (this.t * 10) % (L.length - 1), i = t | 0, f = t - i; this.z.p.lerpVectors(L[i].p, L[i + 1].p, f); this.z.q.slerpQuaternions(L[i].q, L[i + 1].q, f); this.z.fov = L[i].fov + (L[i + 1].fov - L[i].fov) * f; this.auf = null; }
  /** Rundflug über alle sehenswerten Orte, kürzeste Reihenfolge von Ort zu Ort */
  m_flug() {
    if (!this.bahn || this.bahn.von !== 'flug' || this.t > this.dauer) { const L = this.regie.orte().sort((a, b) => b.w - a.w).filter((o, i, A) => A.findIndex((q) => Math.hypot(q.x - o.x, q.z - o.z) < 14) === i).slice(0, 8), T = []; let x = this.z.p.x, z = this.z.p.z; while (L.length) { let i = 0; L.forEach((o, j) => { if (Math.hypot(o.x - x, o.z - z) < Math.hypot(L[i].x - x, L[i].z - z)) i = j; }); const [o] = L.splice(i, 1); T.push(o); ({ x, z } = o); }
      const K = [this.z.p.clone()]; T.forEach((o, i) => { const n = T[i + 1] || T[i - 1] || { x: o.x + 20, z: o.z }, d = Math.hypot(n.x - o.x, n.z - o.z) || 1, s = i % 2 ? 1 : -1, a = o.x + ((n.z - o.z) / d) * 9 * s, b = o.z - ((n.x - o.x) / d) * 9 * s; K.push(new THREE.Vector3(klemm(a, 4, N - 4), this.dach(a, b) + 8 + (i % 3) * 2, klemm(b, 4, N - 4))); }); if (K.length < 3) K.push(K[1].clone().add(V.set(24, 6, 10))); const c = new THREE.CatmullRomCurve3(K, false, 'centripetal'); this.bahn = { von: 'flug', c, ziele: T }; this.t = 0; this.dauer = Math.max(12, c.getLength() / 7); this.merke(); }
    const c = this.bahn.c, s = this.t / this.dauer, p = c.getPointAt(Math.min(1, s)), T = this.bahn.ziele; let wx = 0, wz = 0, w = 0; for (const o of T) { const q = 1 / (1 + ((o.x - p.x) ** 2 + (o.z - p.z) ** 2) / 90) ** 2; wx += o.x * q; wz += o.z * q; w += q; } c.getTangentAt(Math.min(1, s), V); W.set(wx / w, 0, wz / w).multiplyScalar(0.7).add(new THREE.Vector3(p.x + V.x * 16, 0, p.z + V.z * 16).multiplyScalar(0.3)); W.y = Math.max(0, this.sim.h(W.x, W.z)) + 1.2; if (!this.blk || this.t < 0.05) this.blk = W.clone(); else this.blk.lerp(W, 0.03); this.schau(p, this.blk); this.z.fov = this.fov + 4;
  }
  /** Schnittfolge: sucht das sehenswerteste Motiv und wählt dazu passende Einstellungen */
  m_regie(dt) {
    let S = this.shot; const heiß = this.regie.brennpunkt(); if (S && heiß && heiß.w > 8 && heiß.w > S.w * 2 && this.t - this.zt > 4 && Math.hypot(heiß.x - S.x, heiß.z - S.z) > 12) S = null;
    if (!S || this.t - this.zt > S.dauer) { const m = this.regie.motiv(this.z.p.x, this.z.p.z), kampf = ['clash', 'shot', 'cannon', 'boom', 'alert', 'collapse'].includes(m.art), groß = ['meteor', 'quake', 'flames', 'age', 'built'].includes(m.art), L = m.art === 'arbeit' ? ['nah', 'kreis'] : m.art === 'heer' || m.art === 'reiter' ? ['mit', 'kran', 'boden'] : kampf ? ['boden', 'kreis', 'kran'] : groß ? ['kreis', 'kran'] : ['kreis', 'kran', 'vorbei', 'boden'], a = L[(Math.random() * L.length) | 0], r = { nah: 5.5, mit: 9, boden: 11, kreis: 17, kran: 20, vorbei: 18 }[a] * (m.art === 'bau' ? 0.85 : 1);
      this.shot = S = { ...m, a, r, yaw: a === 'mit' ? (m.dir ?? 0) + Math.PI + 0.6 : this.yaw + (Math.random() - 0.5) * 2.4, s: Math.random() < 0.5 ? 1 : -1, dauer: { nah: 8, mit: 10, boden: 9, kreis: 13, kran: 12, vorbei: 11 }[a] }; this.zt = this.t; const weit = Math.hypot(m.x - this.v.cam.position.x, m.z - this.v.cam.position.z); this.merke(); this.ud = klemm(1.8 + weit / 22, 2, 6); S.dauer += this.ud; this.freieSicht(S); }
    const t = this.t - this.zt, u = t / S.dauer; if (S.ids?.length) { const e = this.v.ziel(S.ids); if (e) { const k = 1 - Math.exp(-dt * 3); S.x += (e.x - S.x) * k; S.z += (e.z - S.z) * k; } } const g = Math.max(0, this.sim.h(S.x, S.z)); let y = S.yaw, r = S.r, h = 0.45, oy = 1;
    if (S.a === 'kreis') { y += S.s * t * 0.075; h = 0.42; oy = 1.3; } else if (S.a === 'kran') { h = 0.22 + 0.6 * weich(u); r *= 0.8 + 0.35 * u; } else if (S.a === 'vorbei') { y += S.s * (u - 0.5) * 0.9; h = 0.3; r *= 1 + 0.25 * Math.abs(u - 0.5); } else if (S.a === 'boden') { h = 0.13; r *= 1.08 - 0.22 * u; oy = 1.1; } else if (S.a === 'nah') { y += S.s * t * 0.05; h = 0.24; oy = 0.95; } else if (S.a === 'mit') { h = 0.27; y += S.s * u * 0.5; }
    this.yaw = y; this.schau(V.set(S.x + Math.sin(y) * Math.cos(h) * r, g + oy + Math.sin(h) * r, S.z + Math.cos(y) * Math.cos(h) * r).clone(), W.set(S.x, g + oy, S.z)); this.z.fov = this.fov - (S.a === 'nah' ? 6 : 0);
  }
  /** Drehung wählen, bei der weder Haus noch Baum im Weg steht */
  freieSicht(S) { let b = S.yaw, bs = 1e9; const p0 = this.v.cam.position.clone(), g = Math.max(0, this.sim.h(S.x, S.z)); for (let i = 0; i < 12; i++) { const y = S.yaw + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 6, x = S.x + Math.sin(y) * S.r, z = S.z + Math.cos(y) * S.r; let w = Math.abs(i) * 0.12 + (x < 4 || z < 4 || x > N - 4 || z > N - 4 ? 3 : 0); this.v.cam.position.set(x, Math.max(g + S.r * 0.32, this.sim.h(x, z) + 1), z); if (this.v.verdeckt(S.x, g + 1, S.z)) w += 4; if (this.sim.h(x, z) > g + S.r * 0.3) w += 2; if (w < bs) { bs = w; b = y; } } this.v.cam.position.copy(p0); S.yaw = b; }

  // ---------- Eingaben ----------
  /** Maus zieht: im freien Flug umsehen, beim Umkreisen drehen, sonst übernimmt der Spieler */
  zieh(dx, dy) { const k = this.v.k.gier; if (this.an === 'orbit') { this.yaw -= dx * 0.005 * k; this.pitch = klemm(this.pitch + dy * 0.004 * k, 0.15, 1.3); return; } if (this.an !== 'frei') this.start('frei'); this.ty -= dx * 0.0036 * k; this.tp = klemm(this.tp + dy * 0.003 * k, -0.7, NEIGUNG[1]); }
  rad(d) { if (this.an === 'orbit') { this.mitte.r = klemm(this.mitte.r * Math.exp(d * 0.12), 4, 60); return; } if (this.an !== 'frei') this.start('frei'); this.stoss = klemm((this.stoss || 0) - d * 14, -50, 50); }
  taste(c) { if (this.an !== 'frei' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE'].includes(c)) this.start('frei'); }
  event(e) { this.regie.event(e); }
  frame(dt) { this.regie.update(dt); if (this.an && this.el && (this.leise = (this.leise ?? 3) - dt) < 0) this.el.classList.add('leise'); }
  wach() { this.leise = 3; this.el?.classList.remove('leise'); }

  // ---------- Bedienleiste ----------
  zeige() {
    if (!this.an) { this.el?.remove(); this.el = null; return; } if (!this.el) { this.el = document.createElement('div'); this.el.id = 'kino'; this.el.className = 'wood on'; document.body.append(this.el); this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (ARTEN[k]) this.start(k); else if (k === 'ende') this.stop(); else if (k === 'stelle') this.stelle(); else if (k === 'leer') { this.weg = []; this.zeige(); } else if (k === 'rec') this.rec(); else if (k === 'lupe') { this.lupe(!this.lup); this.zeige(); } else if (k === 'tiefe') { this.tiefe = !this.tiefe; this.zeige(); } this.wach(); }); this.el.addEventListener('input', (e) => { this.fov = +e.target.value; this.el.querySelector('output').textContent = `${this.fov}°`; this.wach(); }); this.el.addEventListener('pointermove', () => this.wach()); }
    const B = (k, t, an, aus) => `<button class="mini ${an ? 'act' : ''}" data-k="${k}" ${aus ? 'disabled' : ''}>${t}</button>`; this.el.innerHTML = `<div>${Object.entries(ARTEN).map(([k, t]) => B(k, t, this.an === k, (['pfad', 'schiene'].includes(k) && this.weg.length < 2) || (k === 'band' && !this.band))).join('')}</div><div>${B('stelle', 'Stelle merken')}${this.weg.length ? `<span class="num">${this.weg.length}</span>${B('leer', 'Stellen löschen')}` : ''}${B('rec', this.aufnahme ? 'Aufnahme beenden' : 'Aufnehmen', !!this.aufnahme)}${B('tiefe', 'Tiefenschärfe', this.tiefe)}${this.g.netz ? '' : B('lupe', 'Zeitlupe', !!this.lup)}<label><span>Blickfeld</span><input type="range" min="18" max="75" value="${this.fov}" aria-label="Blickfeld"><output class="num">${this.fov}°</output></label>${B('ende', 'Beenden (Esc)')}</div>`; this.wach();
  }
  destroy() { this.an = null; this.el?.remove(); this.el = null; if (this.lup) this.g.speed = this.tempo; this.v.post.fokus = null; }
}
