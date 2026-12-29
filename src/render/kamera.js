// Strategiekamera: kreist stufenlos um einen Punkt der Welt, mit Schwung, Geländefolge, Hindernissen und Verfolgung.
// Rechnet ohne Bildschirm, damit tests/kamera.test.js sie prüfen kann. x, z, yaw, dist, pitch: gezeigt; t…: gewünscht.
import * as THREE from 'three';

export const GRAD = Math.PI / 180, NEIGUNG = [10 * GRAD, 89 * GRAD], NORMAL = { pitch: 50 * GRAD, dist: 27, yaw: 0, fov: 36 };
const klemm = (v, a, b) => Math.min(b, Math.max(a, v)), weich = (a, b, v) => { const t = klemm((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const UP = new THREE.Vector3(0, 1, 0), RECHTS = new THREE.Vector3(1, 0, 0), QY = new THREE.Quaternion(), QX = new THREE.Quaternion(), V = new THREE.Vector3();
/** Blickrichtung aus Drehung und Neigung; der Horizont bleibt waagerecht, bei 89° kippt nichts */
export const blick = (yaw, pitch, q = new THREE.Quaternion()) => q.copy(QY.setFromAxisAngle(UP, yaw)).multiply(QX.setFromAxisAngle(RECHTS, -pitch));

export class Kamera {
  /** boden(x, z): Höhe; bauten(): [{ x, z, y, size, h }]; N: Kartengröße; weite: [kleinster, größter Abstand] */
  constructor({ boden, bauten = () => [], N, weite = [3, 90] }) {
    Object.assign(this, { boden, bauten, N, weite }); this.gier = 1; this.eifer = 1; // Empfindlichkeit für Drehen und Zoomen
    this.look = { x: N / 2, z: N / 2, tx: N / 2, tz: N / 2, yaw: 0, tyaw: 0, dist: 34, tdist: 34, pitch: NORMAL.pitch, tpitch: NORMAL.pitch, fov: NORMAL.fov, tfov: NORMAL.fov };
    this.v = { x: 0, z: 0, yaw: 0, pitch: 0 }; this.w = { x: 0, z: 0, yaw: 0, pitch: 0 }; // Geschwindigkeit und Wunsch
    this.y = null; this.dy = 0; this.heb = 0; this.ziel = null; this.hinten = false; this.zieht = false; this.fovNorm = NORMAL.fov; this.pos = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.neig = NORMAL.pitch;
  }
  // ---------- Wünsche ----------
  /** Punkt ins Bild holen; hart: ohne Fahrt dorthin */
  focus(x, z, hart) { const l = this.look; this.los(); l.tx = klemm(x, 4, this.N - 4); l.tz = klemm(z, 4, this.N - 4); if (hart) { l.x = l.tx; l.z = l.tz; this.y = null; } }
  /** Ein Weltobjekt wird zum Drehpunkt. ziel(): { x, z, h (Höhe des Drehpunkts über Grund), r (Halbmesser), dir } oder null, wenn es fort ist */
  folge(ziel, dist) { const e = ziel(); if (!e) return false; this.ziel = ziel; this.hinten = false; this.v.x = this.v.z = 0; this.look.tdist = klemm(dist ?? Math.min(this.look.tdist, Math.max(9, (e.r || 0.5) * 6)), this.naechste(e), this.weite[1]); return true; }
  /** Verfolgung beenden: der Drehpunkt sinkt sanft zurück auf den Boden */
  los() { this.ziel = null; this.hinten = false; }
  naechste(e = this.ziel?.()) { return Math.max(this.weite[0], e?.r ? e.r * 1.5 + 1.2 : 0); }
  /** Schub aus Tasten und Bildrand in Blickrichtung (−1 … 1), tempo: 0,35 langsam … 2,6 schnell */
  schub(x, z, tempo = 1) { const l = this.look, n = Math.hypot(x, z) || 1, v = (l.dist * 1.15 + 3) * tempo * Math.min(1, n) / n, c = Math.cos(l.yaw), s = Math.sin(l.yaw); this.w.x = (x * c + z * s) * v; this.w.z = (-x * s + z * c) * v; if (x || z) this.los(); }
  /** Verschieben um Weltmaße in Blickrichtung, etwa beim Ziehen mit der Maus */
  pan(dx, dz) { const l = this.look, c = Math.cos(l.yaw), s = Math.sin(l.yaw); this.los(); l.tx = klemm(l.tx + dx * c + dz * s, 4, this.N - 4); l.tz = klemm(l.tz - dx * s + dz * c, 4, this.N - 4); }
  /** Dauerdrehung über Tasten */
  dreh(yaw, pitch = 0) { this.w.yaw = yaw * 1.7 * this.gier; this.w.pitch = pitch * 0.9 * this.gier; if (yaw || pitch) this.hinten = false; }
  /** Ziehen mit der Maus in Bildpunkten: waagerecht dreht, senkrecht neigt; dt für den Schwung beim Loslassen */
  zieh(dx, dy, dt = 1 / 60) { const l = this.look, a = -dx * 0.0056 * this.gier, b = dy * 0.0042 * this.gier; l.tyaw += a; l.tpitch = klemm(l.tpitch + b, ...NEIGUNG); this.hinten = false; const k = Math.min(1, dt * 14); this.zug = (this.zug || 0) + (a / Math.max(dt, 0.004) - (this.zug || 0)) * k; }
  griff(an) { this.zieht = an; if (an) { this.v.yaw = this.v.pitch = this.zug = 0; } else { this.v.yaw = klemm((this.zug || 0) * 0.45, -1.8, 1.8); this.zug = 0; } }
  /** k < 1: heran. punkt: Weltpunkt unter der Maus, der dort stehen bleibt */
  zoom(k, punkt) { const l = this.look, d = klemm(l.tdist * k ** this.eifer, this.naechste(), this.weite[1]), r = d / l.tdist; l.tdist = d; if (punkt && !this.ziel) { l.tx = klemm(punkt.x + (l.tx - punkt.x) * r, 4, this.N - 4); l.tz = klemm(punkt.z + (l.tz - punkt.z) * r, 4, this.N - 4); } }
  /** Zielwerte setzen; Drehungen nehmen den kurzen Weg */
  stelle({ yaw, pitch, dist, fov }, hart) { const l = this.look; if (yaw != null) { const d = yaw - l.yaw; l.tyaw = l.yaw + Math.atan2(Math.sin(d), Math.cos(d)); } if (pitch != null) l.tpitch = klemm(pitch, ...NEIGUNG); if (dist != null) l.tdist = klemm(dist, this.naechste(), this.weite[1]); if (fov != null) l.tfov = fov; this.v.yaw = this.v.pitch = 0; if (hart) { l.yaw = l.tyaw; l.pitch = l.tpitch; l.dist = l.tdist; l.fov = l.tfov; this.heb = 0; } }
  normal() { this.los(); this.stelle({ ...NORMAL, fov: this.fovNorm }); }

  // ---------- Hindernisse ----------
  /** Oberkante dessen, was an dieser Stelle steht; Gebäude laufen am Rand weich aus, damit nichts springt */
  dach(x, z) { let h = Math.max(0, this.boden(x, z)); for (const b of this.bauten()) { const r = b.size / 2, d = Math.max(Math.abs(b.x - x), Math.abs(b.z - z)) - r; if (d < 1.4) h = Math.max(h, h + (b.y + b.h * 1.05 - h) * (1 - weich(0.2, 1.4, d))); } return h; }
  /** Neigung, ab der kein Hügel zwischen Kamera und Drehpunkt steht und die Kamera über Boden und Dächern bleibt */
  noetig(p) {
    const l = this.look, s = Math.sin(l.yaw), c = Math.cos(l.yaw), D = l.dist, n = 14; let need = 0;
    for (let i = 2; i <= n; i++) { const t = i / n, r = D * t, w = r * Math.cos(p), x = l.x + s * w, z = l.z + c * w, g = i === n ? this.dach(x, z) : Math.max(0, this.boden(x, z)); if (r < 1.2) continue; const q = (g + 0.15 + 0.5 * t - this.y) / r; need = Math.max(need, Math.asin(klemm(q, -1, 1))); }
    return Math.min(need, NEIGUNG[1]);
  }

  // ---------- Bewegung ----------
  update(dt) {
    const l = this.look, v = this.v, w = this.w, N = this.N;
    // Schub mit Anlauf und Auslauf; das Integral ist geschlossen, also unabhängig von der Bildrate
    for (const [k, an, ab] of [['x', 9, 6.5], ['z', 9, 6.5], ['yaw', 10, 5], ['pitch', 10, 7]]) { if (this.zieht && (k === 'yaw' || k === 'pitch')) continue; const r = w[k] ? an : ab, e = Math.exp(-r * dt), s = w[k] * dt + ((v[k] - w[k]) * (1 - e)) / r; v[k] = w[k] + (v[k] - w[k]) * e; if (Math.abs(v[k]) < 1e-4) v[k] = 0; if (k === 'yaw') l.tyaw += s; else if (k === 'pitch') l.tpitch = klemm(l.tpitch + s, ...NEIGUNG); else { const t = 't' + k; l[t] = klemm(l[t] + s, 4, N - 4); } }
    const e = this.ziel?.(); if (this.ziel && !e) this.los(); if (e) { l.tx = e.x; l.tz = e.z; if (this.hinten && e.dir != null) { const d = e.dir + Math.PI - l.tyaw; l.tyaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 2.2)); } }
    const k = 1 - Math.exp(-dt * 12), kd = 1 - Math.exp(-dt * 14); l.x += (l.tx - l.x) * k; l.z += (l.tz - l.z) * k; l.dist += (l.tdist - l.dist) * k; l.fov += (l.tfov - l.fov) * (1 - Math.exp(-dt * 6)); l.yaw += (l.tyaw - l.yaw) * kd; l.pitch += (l.tpitch - l.pitch) * kd;
    if (Math.abs(l.yaw) > 1e4 && !this.zieht) { const T = Math.round(l.yaw / 6.283185307179586) * 6.283185307179586; l.yaw -= T; l.tyaw -= T; } // nach Hunderten Umdrehungen bleibt die Zahl genau
    this.dy += ((e?.h ?? 0) - this.dy) * (1 - Math.exp(-dt * 5)); const g = Math.max(0, this.boden(l.x, l.z)); this.g = this.y == null ? g : this.g + (g - this.g) * (1 - Math.exp(-dt * (e ? 10 : 5.5))); this.y = this.g + this.dy;
    const mehr = Math.max(0, this.noetig(Math.max(l.pitch, this.neig)) - l.pitch, this.noetig(l.pitch) - l.pitch); this.heb += (mehr - this.heb) * (1 - Math.exp(-dt * (mehr > this.heb ? 11 : 1.8))); this.neig = Math.min(NEIGUNG[1], l.pitch + this.heb);
    blick(l.yaw, this.neig, this.q); this.pos.set(0, 0, l.dist).applyQuaternion(this.q); this.pos.x += l.x; this.pos.y += this.y; this.pos.z += l.z; const min = Math.max(0, this.boden(this.pos.x, this.pos.z)) + 0.35; if (this.pos.y < min) this.pos.y = min;
  }
  /** Zustand aus einer freien Kameralage ableiten, damit nach einer Kamerafahrt nichts springt */
  ausLage(pos, q) { const l = this.look, d = V.set(0, 0, -1).applyQuaternion(q), p = klemm(Math.asin(klemm(-d.y, -1, 1)), ...NEIGUNG), yaw = Math.atan2(-d.x, -d.z), g = Math.max(0, this.boden(pos.x, pos.z)), D = klemm((pos.y - g) / Math.sin(p), 5, 60); this.los(); this.stelle({ yaw, pitch: p, dist: D }, true); l.x = l.tx = klemm(pos.x - Math.sin(yaw) * Math.cos(p) * D, 4, this.N - 4); l.z = l.tz = klemm(pos.z - Math.cos(yaw) * Math.cos(p) * D, 4, this.N - 4); this.y = null; this.dy = 0; }
  /** Nahe Schnittebene: dicht am Motiv klein, weit weg groß, damit die Tiefe genau bleibt */
  get nah() { return klemm(this.look.dist * 0.03, 0.08, 0.5); }
}

/** Zwölf Perspektiven. g: braucht ein Gebäude, u: braucht eine Einheit */
export const PERSPEKTIVEN = {
  klassisch: { name: 'Klassisch', pitch: 50, dist: 27 }, iso: { name: 'Isometrisch', pitch: 35.3, dist: 50, fov: 19, eck: true }, vogel: { name: 'Vogelperspektive', pitch: 66, dist: 52 }, oben: { name: 'Draufsicht', pitch: 88, dist: 44 },
  boden: { name: 'Bodennah', pitch: 11, dist: 9 }, front: { name: 'Gebäude von vorn', pitch: 17, g: 0 }, seite: { name: 'Gebäude von der Seite', pitch: 17, g: 1 }, hinten: { name: 'Gebäude von hinten', pitch: 17, g: 2 },
  schlacht: { name: 'Schlachtfeld', pitch: 29, dist: 24, kampf: true }, land: { name: 'Landschaft', pitch: 13, dist: 40, fov: 50 }, verfolger: { name: 'Verfolger', pitch: 21, dist: 7.5, u: true, hinten: true }, detail: { name: 'Einzelne Figur', pitch: 12, dist: 3.4, u: true },
};
