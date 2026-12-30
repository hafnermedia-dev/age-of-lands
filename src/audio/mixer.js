// Regeln des Mischpults ohne Web Audio: Hörperspektive der Kamera, Bündelung, Stimmgrenzen und Abwechslung.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** Gleichzeitig hörbare Klänge je Gruppe */
export const LIMITS = { ui: 4, warn: 3, voice: 4, step: 10, horse: 8, musket: 16, cannon: 8, boom: 8, melee: 12, work: 10, build: 10, animal: 6, world: 8 }, TOTAL = 72;
const DEF = {}, def = (cat, prio, list) => { for (const n in list) { const [vol, far, lod = 400, jit = 0.07] = list[n]; DEF[n] = { cat, prio, vol, far, lod, jit }; } };
// Name: [Lautstärke, Reichweite, größter Kameraabstand, Tonhöhenstreuung]
def('ui', 9, { ui_wood: [0.3, 1], ui_hover: [0.05, 1], ui_brass: [0.25, 1], ui_paper: [0.35, 1], ui_quill: [0.3, 1], ui_deny: [0.45, 1], coin: [0.3, 1], coins: [0.4, 1], seal: [0.45, 1], lock: [0.4, 1] });
def('warn', 10, { sig_alert: [0.6, 1, 400, 0], sig_age: [0.75, 1, 400, 0], sig_win: [0.8, 1, 400, 0], sig_loss: [0.8, 1, 400, 0], sig_ready: [0.4, 1, 400, 0], sig_drum: [0.45, 1, 400, 0.01], sig_ship: [0.35, 1, 400, 0.01], chime: [0.22, 1, 400, 0.01], bless: [0.35, 1.5, 400, 0.02] });
def('musket', 5, { musket: [1, 2], pistol: [0.8, 1.8], volley: [1.3, 2.4], musket_far: [0.8, 5], volley_far: [1, 5], ricochet: [0.25, 0.8, 34], ramrod: [0.3, 0.6, 30], bow: [0.55, 1, 70] });
def('cannon', 8, { cannon: [2.6, 3.4], mortar: [2.4, 3.2], cannon_far: [2, 8], whistle: [0.22, 1.4, 90] });
def('boom', 8, { boom: [2.4, 3.4], nade: [1.3, 2.2], bolt: [2.6, 5], thunder: [1.2, 12], quake: [1.7, 7], meteor: [1.3, 6], ignite: [0.8, 1.6] });
def('melee', 4, { clash: [0.45, 1.2, 90, 0.1], stab: [0.4, 0.8, 50], swing: [0.22, 0.6, 32], hit_dirt: [0.28, 0.7, 45], hit_wood: [0.5, 1, 90], hit_stone: [0.5, 1, 90], body: [0.35, 0.7, 45] });
def('work', 3, { chop: [0.55, 1.1, 80], pick: [0.5, 1.1, 80], hammer: [0.45, 1.1, 80], saw: [0.3, 0.9, 50], rustle: [0.3, 0.6, 38], sichel: [0.36, 0.7, 45], pour_can: [0.2, 0.6, 32], hoe: [0.35, 0.7, 42], anvil: [0.35, 1.2, 75], zisch: [0.35, 0.9, 50], logs: [0.4, 0.8, 50] });
def('build', 6, { place: [0.7, 1.3, 120], door: [0.3, 0.7, 42], gate: [0.55, 1.2, 80], creak: [0.25, 0.7, 45, 0.15], crack: [0.6, 1.2, 90], glass: [0.4, 1.1, 70], fall_wood: [1.4, 2.8], fall_stone: [2.4, 3], debris: [0.5, 1.2, 90], tree: [0.8, 1.7, 110], crate: [0.35, 0.8, 50], flag: [0.25, 0.6, 38], earth: [0.7, 1.6], pour: [0.5, 1.5], grow: [0.35, 1.2] });
def('step', 1, Object.fromEntries(['grass', 'dirt', 'stone', 'snow', 'sand', 'wood', 'water'].map((k) => ['step_' + k, [k === 'water' ? 0.3 : 0.2, 0.5, 30, 0.12]]))); def('step', 1, { gear: [0.09, 0.4, 24, 0.12] });
def('horse', 2, { hoof: [0.4, 0.8, 44, 0.1], hoof_hard: [0.4, 0.9, 44, 0.1], snort: [0.25, 0.6, 38, 0.1], wheel: [0.35, 0.8, 46, 0.1] });
def('animal', 2, { bird: [0.2, 1.2, 75, 0.14], pecker: [0.25, 1.4, 60], owl: [0.28, 1.5, 70, 0.04], gull: [0.22, 1.6, 90, 0.1], eagle: [0.13, 2, 90], frog: [0.2, 0.9, 42, 0.12], howl: [0.3, 4, 130, 0.04], growl: [0.4, 1, 55], deer: [0.25, 1, 55, 0.1], neigh: [0.32, 1.1, 60, 0.08], dog: [0.25, 1.2, 65, 0.1], chicken: [0.18, 0.7, 40, 0.1], rooster: [0.26, 1.6, 75, 0.05], sheep: [0.2, 0.9, 50, 0.1], cow: [0.25, 1, 55, 0.07] });
def('world', 2, { bell: [0.45, 3, 140, 0.004], talk: [0.3, 0.7, 45, 0.06], hawker: [0.18, 0.8, 48, 0.06], kids: [0.14, 0.8, 45, 0.06], splash: [0.35, 0.9, 50, 0.1], order: [0.22, 1, 55, 0.05] });
def('voice', 6, { pain: [0.28, 0.8, 48, 0.08], death: [0.35, 1, 60, 0.08], yell: [0.6, 1.8, 130, 0.05], cheer: [0.6, 2, 150, 0.04] });
for (const c of ['albion', 'nordmark', 'sahran']) for (const [k, v] of [['sel', 0.3], ['go', 0.32], ['atk', 0.4], ['work', 0.3]]) def('voice', 8, { [`v_${c}_${k}`]: [v, 1, 400, 0.03] });
export { DEF };

/** Ferne Fassung und Salve ersetzen viele einzelne Schüsse */
const FAR = { musket: ['musket_far', 58, 'volley', 'volley_far'], pistol: ['musket_far', 50, 'volley', 'volley_far'], cannon: ['cannon_far', 72], mortar: ['cannon_far', 72], boom: ['cannon_far', 85] };

/** Wie die Kamera einen Ort hört: Lautstärke, Höhenverlust, Richtung, Laufzeit und Hallanteil */
export function hear(d, x, z, l) {
  const dx = x - l.x, dz = z - l.z, side = dx * Math.cos(l.yaw) - dz * Math.sin(l.yaw), flat = Math.hypot(dx, dz), D = Math.hypot(flat, l.dist * 0.85), over = Math.max(0, D - 9), R = 20 * d.far;
  const lod = clamp((d.lod * 1.25 - l.dist) / (d.lod * 0.3));
  return { D, g: d.vol * (R / (R + over)) ** 1.6 * lod, lp: Math.max(420, 15000 * Math.exp(-Math.max(0, D - 14) / (38 + 22 * d.far))), pan: clamp(side / (l.dist * 0.75 + 6), -0.85, 0.85), delay: Math.min(1.4, Math.max(0, flat - l.dist * 0.6) / 150), wet: 0.05 + 0.4 * clamp(D / 110) };
}

/** Sammelt Ereignisse eines Bildes. Gleiches am gleichen Ort wird ein Klang; die Bündel wachsen mit der Entfernung. */
export class Bundler {
  constructor() { this.m = new Map(); this.last = new Map(); }
  add(n, x, z, v, dist) { const s = dist < 20 ? 1.5 : dist < 45 ? 4 : 12, k = `${n}|${Math.floor(x / s)}|${Math.floor(z / s)}`, b = this.m.get(k); if (b) { b.c++; b.x += (x - b.x) / b.c; b.z += (z - b.z) / b.c; b.v = Math.max(b.v, v); } else if (this.m.size < 400) this.m.set(k, { k, n, x, z, v, c: 1 }); }
  /** Liefert die Klänge, lauteste zuerst: { n, x, z, v, h, off } */
  flush(now, l) {
    const out = []; for (const b of this.m.values()) {
      let n = b.n, d = DEF[n], h = hear(d, b.x, b.z, l); const f = FAR[n], wait = l.dist < 30 ? 0.035 : 0.08; if (now - (this.last.get(b.k) ?? -9) < wait) continue; let c = b.c;
      if (f) { const far = h.D > f[1]; if (f[2] && c >= 4) { n = far ? f[3] : f[2]; c = 1; } else if (far) n = f[0]; if (n !== b.n) { d = DEF[n]; h = hear(d, b.x, b.z, l); } }
      const v = b.v * Math.min(2, Math.sqrt(b.c / Math.min(b.c, 3))); if (h.g * v < 0.006) continue; this.last.set(b.k, now);
      for (let i = 0; i < Math.min(c, 3); i++) out.push({ n, x: b.x, z: b.z, v, h, off: i ? 0.02 + Math.random() * 0.09 * i : 0 });
    }
    this.m.clear(); if (this.last.size > 900) for (const [k, t] of this.last) if (now - t > 1) this.last.delete(k); return out.sort((a, q) => q.h.g * q.v * DEF[q.n].prio - a.h.g * a.v * DEF[a.n].prio);
  }
}
/** Vergibt Stimmen. Ist eine Gruppe voll, weicht ihre leiseste Stimme, aber nur für etwas Wichtigeres. */
export class Voices {
  constructor() { this.on = []; }
  count(cat) { let n = 0; for (const v of this.on) if (v.cat === cat) n++; return n; }
  /** null: abgelehnt; sonst { v, out } mit der verdrängten Stimme */
  ask(cat, score, end, now) {
    this.on = this.on.filter((v) => v.end > now); const same = this.on.filter((v) => v.cat === cat), full = same.length >= LIMITS[cat], pool = full ? same : this.on.length >= TOTAL ? this.on : null; let out = null;
    if (pool) { out = pool.reduce((a, b) => (b.score < a.score ? b : a)); if (out.score >= score) return null; this.on.splice(this.on.indexOf(out), 1); } const v = { cat, score, end }; this.on.push(v); return { v, out };
  }
}
/** Gemischter Stapel: jede Fassung kommt einmal dran, nie zweimal dieselbe hintereinander */
export class Bag {
  constructor() { this.b = {}; }
  next(n, len) { const s = (this.b[n] ||= { l: [], last: -1 }); if (!s.l.length) { s.l = Array.from({ length: len }, (_, i) => i); for (let i = len - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [s.l[i], s.l[j]] = [s.l[j], s.l[i]]; } if (len > 1 && s.l.at(-1) === s.last) s.l.unshift(s.l.pop()); } return (s.last = s.l.pop()); }
}
