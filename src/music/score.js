// Die Partitur entsteht Takt für Takt: eigene Themen, die ständig abgewandelt werden und der Lage im Spiel folgen.
// Reine Logik ohne Klang. Mood liest die Spielwelt, Composer schreibt daraus Noten.
import { rng } from '../sim/map.js';
import { BAND } from './voices.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ---------- Stimmung ----------
const HITS = { shot: 0.035, bolt: 0.03, clash: 0.03, cannon: 0.14, boom: 0.08, die: 0.05, collapse: 0.3, alert: 0.25 };
export class Mood {
  constructor() { this.reset(); }
  reset(g = 0) { Object.assign(this, { g, goal: g, act: 0, heat: 0, stage: 0, calm: 1, swell: 0, end: null, civ: 'albion', fresh: true, cells: new Set() }); }
  /** Blüte der Siedlung von 0 bis 1: Technik (Zeitalter und Forschung), Bevölkerung, Wohlstand */
  static growth(p) { const rich = p.food + p.wood + p.coin + p.stats.gathered; return clamp(0.32 * (p.age / 4) + 0.08 * clamp(p.techs.size / 12) + 0.35 * clamp((p.pop - 6) / 84) + 0.25 * clamp((Math.log10(Math.max(1, rich)) - 3) / 1.7)); }
  sense(sim) {
    const p = sim.players[sim.me || 0]; this.civ = p.civ; this.goal = Mood.growth(p); if (this.fresh) { this.g = this.goal; this.fresh = false; }
    const c = this.cells; c.clear(); for (const l of [sim.units, sim.buildings]) for (const e of l) if (e.owner === (sim.me || 0)) c.add(((e.z >> 4) << 8) | (e.x >> 4));
  }
  /** Nur Kämpfe bei eigenen Leuten zählen, sonst verriete die Musik Verborgenes. Zuschauer hören, was sie sehen. */
  near(x, z, look) { const a = x >> 4, b = z >> 4; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (this.cells.has(((b + j) << 8) | (a + i))) return true; return !!look && Math.hypot(x - look.x, z - look.z) < 32; }
  event(e, sim, speed = 1, look = null) {
    if (e.e === 'age' && e.p === (sim.me || 0)) this.swell = 8; if (e.e === 'over') { this.end = e.winners?.includes(sim.me || 0) ? 'win' : 'loss'; this.act = 0; this.heat = Math.min(this.heat, 0.2); return; }
    const w = HITS[e.e]; if (!w || (e.e === 'alert' && e.p !== (sim.me || 0))) return;
    if (e.e === 'shot' && e.id && sim.ents.get(e.id)?.def?.tags?.includes('civil')) return; // Jagd ist kein Krieg
    const q = e.u || e.b?.x != null && e.b || e; if (e.e !== 'alert' && !this.near(q.x, q.z, look)) return; this.act = Math.min(1.3, this.act + w / Math.max(1, speed));
  }
  update(dt) {
    this.g += clamp(this.goal - this.g, -dt / 40, dt / 25); this.act *= Math.exp(-dt / 5); const h = Math.min(1, this.act); this.heat += clamp(h - this.heat, -dt / 30, dt / 2.5);
    this.stage = this.heat > 0.5 || (this.stage === 2 && this.heat > 0.3) ? 2 : this.heat > 0.16 || (this.stage && this.heat > 0.07) ? 1 : 0;
    if (this.stage === 2) this.calm = 0; else if (!this.stage) this.calm = Math.min(1, this.calm + dt / 60);
  }
}

// ---------- Themen ----------
// Stufe/Dauer in Schlägen, r ist eine Pause. Alle Melodien sind für dieses Spiel geschrieben.
const line = (s) => s.split('|').map((b) => b.trim().split(/\s+/).map((n) => { const [d, l] = n.split('/'); return [d === 'r' ? null : +d, +l]; }));
const MAJOR = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10];
export const PIECES = [
  { name: 'Neues Ufer', key: 62, scale: MAJOR, beats: 3, bpm: 82, A: { ch: [0, 4, 5, 3, 0, 3, 4, 0], mel: line('4/1 7/1.5 6/.5|6/1 4/2|5/1 7/1 9/1|8/1 7/2|9/1.5 8/.5 7/1|5/1 7/1 5/1|4/1 6/1 8/1|7/3') }, B: { ch: [5, 2, 3, 0, 1, 3, 4, 4], mel: line('9/2 7/1|6/1.5 7/.5 8/1|7/2 5/1|4/3|5/1 3/1 5/1|7/1.5 8/.5 9/1|8/2 6/1|4/2 r/1') } },
  { name: 'Holz und Herd', key: 55, scale: MAJOR, beats: 4, bpm: 92, A: { ch: [0, 0, 3, 0, 5, 3, 4, 0], mel: line('0/1 2/.5 4/.5 5/1 4/1|2/1 1/.5 2/.5 0/2|3/1 5/.5 7/.5 5/1 3/1|4/3 2/1|5/1 7/.5 9/.5 8/.5 7/.5 5/1|7/1 5/1 3/2|4/1 3/.5 2/.5 1/2|0/3 r/1') }, B: { ch: [3, 0, 3, 4, 5, 2, 3, 4], mel: line('7/1.5 8/.5 7/1 5/1|4/2 2/2|5/1 7/1 10/1 9/1|8/3 r/1|9/1.5 8/.5 7/1 5/1|6/1 4/1 2/2|3/1 5/1 7/1 5/1|6/2 4/2') } },
  { name: 'Nebel über dem Fluss', key: 62, scale: DORIAN, beats: 4, bpm: 68, A: { ch: [0, 6, 0, 3, 2, 6, 3, 0], mel: line('4/2 2/1 3/1|3/1.5 2/.5 1/2|2/1 4/1 7/2|7/1 6/.5 5/.5 5/2|6/2 4/1 5/1|3/1 4/.5 3/.5 1/2|3/1 5/1 4/1 3/1|0/3 r/1') }, B: { ch: [2, 6, 3, 0, 2, 6, 4, 4], mel: line('9/2 8/1 6/1|8/2 6/2|7/1 5/1 7/1 9/1|7/1 4/3|6/1 7/.5 6/.5 4/2|6/1 3/1 1/2|4/1 6/1 8/1 6/1|4/3 r/1') } },
  { name: 'Kaufmannstanz', key: 60, scale: MAJOR, beats: 3, bpm: 104, A: { ch: [0, 5, 3, 4, 0, 3, 4, 0], mel: line('2/1 4/.5 3/.5 2/1|5/1 7/1.5 6/.5|5/1 3/.5 4/.5 5/1|6/1 4/2|7/1 9/.5 8/.5 7/1|5/1 7/.5 5/.5 3/1|4/1 6/.5 5/.5 1/1|0/3') }, B: { ch: [5, 2, 3, 0, 1, 5, 3, 4], mel: line('9/1 7/.5 8/.5 9/1|6/1 4/1 6/1|5/1 7/1 5/1|4/2 2/1|3/1 5/.5 3/.5 1/1|2/1 0/1 2/1|3/1 5/1 7/1|6/2 r/1') } },
];
const WAR = { A: { ch: [0, 0, 5, 6, 0, 3, 4, 4], mel: line('0/1.5 1/.5 2/1 4/1|4/3 2/1|5/1.5 4/.5 2/2|3/1 1/1 3/2|4/1 4/.5 5/.5 7/2|7/1 5/1 3/2|4/1 6/1 8/2|4/3 r/1') }, B: { ch: [5, 6, 0, 0, 3, 0, 4, 4], mel: line('7/2 5/1 7/1|8/2 6/2|9/1.5 8/.5 7/2|4/4|5/1 3/1 5/1 7/1|7/1 4/1 2/2|6/1.5 4/.5 6/1 8/1|4/3 r/1') } };
const LAMENT = { A: { ch: [0, 5, 3, 4, 0, 3, 4, 0], mel: line('4/3 3/1|2/2 0/2|3/2 5/1 3/1|4/3 r/1|7/2 6/1 4/1|5/2 3/2|4/2 1/2|0/4') } };

/** Bevorzugte Solisten je Volk; sie verändern nur die Reihenfolge, nicht die Besetzung */
const FIRST = { albion: ['flute', 'mandolin', 'oboe'], nordmark: ['cello', 'flute', 'horn'], sahran: ['mandolin', 'oboe', 'dulcimer'] };
/** Ab welcher Blüte ein Instrument mitspielt */
export const ENTRY = { guitar: 0, flute: 0, cello: 0.1, mandolin: 0.14, dulcimer: 0.22, pizz: 0.28, oboe: 0.34, violins: 0.4, low: 0.48, horn: 0.6, timpani: 0.74 };

export class Composer {
  constructor(seed = 1) { this.R = rng(seed || 1); this.mode = 'peace'; this.last = -1; this.voice = {}; this.n = 0; this.newPiece(); }
  pick(l) { return l[(this.R() * l.length) | 0]; }
  newPiece() { let i; do i = (this.R() * PIECES.length) | 0; while (i === this.last); this.last = i; this.piece = PIECES[i]; this.bpm ??= this.piece.bpm; this.plan = ['intro', 'A', 'A', 'B', this.R() < 0.6 ? 'A' : 'B', 'rest']; this.open(); }
  open() { this.sec = this.plan.shift() || 'rest'; this.k = 0; this.len = this.sec === 'intro' ? 4 : this.sec === 'rest' ? 4 : 8; this.lead = null; this.vary = this.R(); this.pat = (this.R() * 3) | 0; }
  pitch(d, scale = this.scale, up = 0) { return this.key + 12 * Math.floor(d / 7) + scale[((d % 7) + 7) % 7] + up; }
  /** Akkordtöne im Tonraum lo–hi, möglichst nah an der vorigen Lage */
  chord(name, root, lo, hi, n) {
    const l = []; for (let o = -21; o < 28; o += 7) for (const t of [0, 2, 4]) { const p = this.pitch(root + t + o, this.scale, this.sharp(root + t)); if (p >= lo && p <= hi) l.push(p); } l.sort((a, b) => a - b);
    const prev = this.voice[name], mid = prev ? prev.reduce((a, b) => a + b, 0) / prev.length : (lo + hi) / 2; let best = 0, cost = 1e9;
    for (let i = 0; i + n <= l.length; i++) { const m = l.slice(i, i + n), c = Math.abs(m.reduce((a, b) => a + b, 0) / n - mid) + 0.15 * Math.abs(mid - (lo + hi) / 2); if (c < cost) { cost = c; best = i; } } return (this.voice[name] = l.slice(best, best + n));
  }
  /** Leitton in Moll über der Dominante */
  sharp(d) { return this.scale === MINOR && this.root === 4 && ((d % 7) + 7) % 7 === 6 ? 1 : 0; }
  bass(root, lo) { let p = this.pitch(root); while (p >= lo + 12) p -= 12; while (p < lo) p += 12; return p; }
  add(i, p, t, d, v, o = 0) { const b = BAND[i]; if (p < b.lo || p > b.hi) return; this.out.push({ i, p, t: Math.max(0, t + (this.R() - 0.5) * 0.028), d, v: clamp(v * (0.92 + this.R() * 0.16), 0.03, 1), o }); }
  /** Melodietakt abwandeln: Verzierung, Vereinfachung oder Durchgangsnote */
  turn(bar, much) {
    const out = []; for (let i = 0; i < bar.length; i++) { const [d, l] = bar[i], r = this.R(); if (d == null) out.push([d, l]); else if (l >= 1.5 && r < much * 0.6) out.push([d, l - 0.5], [bar[i + 1]?.[0] != null ? Math.round((d + bar[i + 1][0]) / 2) : d + 1, 0.5]); else if (l === 1 && r < much * 0.35) out.push([d, 0.5], [d + (this.R() < 0.5 ? 1 : -1), 0.5]); else if (l <= 0.5 && r > 1 - much * 0.3 && out.length && out.at(-1)[0] != null) out.at(-1)[1] += l; else out.push([d, l]); } return out;
  }
  sing(i, bar, v, much = 0, third = 0) {
    const b = BAND[i], c = (b.lo + b.hi) / 2 + ({ cello: 3, horn: 1, flute: 4 }[i] ?? -3); if (!this.shift || this.shift.i !== i || this.shift.key !== this.key) this.shift = { i, key: this.key, o: Math.round((c - this.key - 9) / 12) * 12 };
    let t = 0; const l = much ? this.turn(bar, much) : bar, arc = 0.82 + 0.3 * Math.sin(((this.k + 0.5) / this.len) * Math.PI);
    for (const [d, n] of l) { if (d != null) { const p = this.pitch(d - third, this.scale, this.sharp(d - third)) + this.shift.o; if (i === 'mandolin' && n >= 2) for (let q = 0; q < n * 4 - 1; q++) this.add(i, p, t + q / 4, 0.3, v * arc * (q ? 0.5 : 0.9)); else this.add(i, p, t, b.held ? n * 1.03 : n + 0.6, v * arc * (t === 0 ? 1.05 : 0.95)); } t += n; }
  }
  soloist(g, civ) { const can = Object.keys(ENTRY).filter((i) => g >= ENTRY[i] && !['guitar', 'pizz', 'low', 'timpani'].includes(i)), first = (FIRST[civ] || []).filter((i) => can.includes(i)), l = [...can, ...first, ...first].filter((i) => i !== this.prev); return (this.prev = this.pick(l.length ? l : can)); }

  /** Nächster Takt für die Stimmung m: { beats, bpm, notes, mode, sec } */
  bar(m) {
    this.out = []; this.n++; const want = m.stage === 2 ? 'war' : this.mode === 'war' || m.end === 'loss' ? 'lament' : this.mode === 'lament' && this.k < this.len ? 'lament' : 'peace';
    if (want !== this.mode) { // Wechsel am Takt, der Grundton bleibt: so geht eines ins andere über
      if (want === 'war') { this.k = 0; this.len = 8; this.sec = 'A'; } else if (want === 'lament') { this.k = 0; this.len = 8; m.end = null; } else { this.newPiece(); } this.mode = want;
    } else if (this.k >= this.len) { if (want === 'peace') this.plan.length ? this.open() : this.newPiece(); else { this.k = 0; if (want === 'war') this.sec = this.sec === 'A' ? 'B' : 'A'; if (want === 'lament') m.end = null; } }
    if (m.end === 'win') { m.swell = 16; m.end = null; }
    this.key = this.piece.key; const f = this[want](m), notes = this.out; this.k++; if (m.swell > 0) m.swell--;
    this.bpm += (f.bpm - this.bpm) * (want === 'war' ? 0.6 : 0.3); return { beats: f.beats, bpm: this.bpm * (1 + (this.R() - 0.5) * 0.02) * (want !== 'war' && this.k === this.len ? 0.95 : 1), notes, mode: want, sec: this.sec, piece: this.piece.name };
  }
  peace(m) {
    const P = this.piece, B = P.beats, swell = m.swell > 0, back = 0.25 + 0.75 * m.calm, g = Math.min(1, m.g * back + (swell ? 0.25 : 0)), has = (i) => g >= ENTRY[i], into = (i) => clamp((g - ENTRY[i]) / 0.12, 0.25, 1); // neue Instrumente kommen leise hinzu
    const quiet = this.sec === 'intro' || this.sec === 'rest', part = P[this.sec] || P.A, k = this.k % 8, late = this.plan.length <= 2 && !quiet; this.scale = P.scale; const root = (this.root = part.ch[k]), v0 = (0.5 + 0.2 * g) * (swell ? 1.25 : 1);
    // Gitarre: gezupfte Begleitung, die immer trägt
    const c = this.chord('guitar', root, 52, 72, 4), bs = this.bass(root, 40), pat = (B === 3 ? [[0, 1, 2, 3, 2, 1], [0, 2, 1, 3, 2, 3], [0, -1, 2, 3, 2, -1]] : [[0, 1, 2, 3, 0, 2, 3, 1], [0, 2, 1, 3, 0, 3, 2, 1], [0, -1, 2, 1, 0, 3, 2, -1]])[this.pat], thin = late && g > 0.6 ? 0.35 : 0.1;
    this.add('guitar', bs, 0, B, v0 * 0.85); if (B === 4) this.add('guitar', bs + 7 <= 52 ? bs + 7 : bs, 2, 2, v0 * 0.6); pat.forEach((q, i) => { if (q >= 0 && i && this.R() > thin) this.add('guitar', c[q], i / 2, 1.8, v0 * (i % 2 ? 0.45 : 0.55)); });
    if (this.sec === 'intro' && this.k === 0 && g < 0.1) this.add('guitar', c[3], 0, 3, v0 * 0.5);
    // Melodie: Solist je Abschnitt, bei der Wiederholung abgewandelt
    if (!quiet) { this.lead ||= swell && has('horn') ? 'horn' : swell && has('violins') ? 'violins' : this.soloist(g, m.civ); this.sing(this.lead, part.mel[k], v0 * 1.12, late || this.vary > 0.5 ? 0.5 : 0.12);
      if ((late || swell) && has('violins') && this.lead !== 'violins') this.sing2('violins', part.mel[k], v0 * 0.5 * into('violins'), 2); }
    // Tiefe Stimmen
    if (has('cello') && this.lead !== 'cello' && !(this.sec === 'intro' && this.k < 2)) this.add('cello', this.bass(root, 38), 0, B * 1.02, v0 * 0.5 * into('cello'));
    if (has('low') && !quiet) this.add('low', this.bass(root, 28), 0, B * 1.03, v0 * 0.55 * into('low'));
    if (has('pizz') && !quiet && (this.vary < 0.6 || late)) { const z = this.chord('pizz', root, 50, 70, 3); this.add('pizz', this.bass(root, 38), 0, 1, v0 * 0.6 * into('pizz')); for (let b = 1; b < B; b++) this.add('pizz', z[(b + this.k) % 3], b, 0.8, v0 * 0.42 * into('pizz')); }
    // Hackbrett: Glanzlichter an ruhigen Stellen
    if (has('dulcimer') && this.lead !== 'dulcimer' && (quiet || this.k % 4 === 3 || late)) { const z = this.chord('dulcimer', root, 67, 86, 4); z.forEach((p, i) => this.R() < 0.8 && this.add('dulcimer', p, B - 2 + i / 2, 2, v0 * 0.4 * into('dulcimer'))); }
    // Streicherfläche, Hörner und Pauke schwellen über die Periode an
    const arc = 0.6 + 0.4 * Math.sin(((this.k + 1) / this.len) * Math.PI); if (has('violins') && (!quiet || g > 0.6)) for (const p of this.chord('violins', root, 57, 76, 3)) this.add('violins', p, 0, B * 1.04, v0 * 0.4 * arc * into('violins'));
    if (has('oboe') && !quiet && late && this.lead !== 'oboe' && k % 2) this.add('oboe', this.chord('oboe', root, 65, 79, 1)[0], 1, B - 1, v0 * 0.4 * into('oboe'));
    if (has('horn') && !quiet && (late || swell) && this.lead !== 'horn') for (const p of this.chord('horn', root, 48, 65, 2)) this.add('horn', p, 0, B, v0 * 0.45 * arc * into('horn'));
    if ((has('timpani') || (swell && m.g > 0.3)) && !quiet && (k === 0 || k === 7)) { const p = this.bass(root, 38); this.add('timpani', p, 0, 2, v0 * 0.5); if (k === 7) for (let i = 0; i < 4; i++) this.add('timpani', p, B - 1 + i / 4, 1, v0 * (0.18 + i * 0.07)); }
    // Unruhe: ein Puls aus der Tiefe, noch bevor es ernst wird
    if (m.stage === 1) { const p = this.bass(root, 38); for (let b = 0; b < B; b++) { this.add('drum', 60, b, 1, 0.24 + (b ? 0 : 0.14)); this.add(g > 0.48 ? 'low' : 'cello', p, b + 0.5, 0.35, 0.34, 0.08); } }
    return { beats: B, bpm: P.bpm * (0.9 + 0.1 * m.calm) * (m.stage === 1 ? 1.07 : 1) * (swell ? 0.94 : 1) };
  }
  /** Zweite Stimme eine Terz unter der Melodie, ohne deren Lage zu verstellen */
  sing2(i, bar, v, third) { const s = this.shift; this.shift = null; this.sing(i, bar, v, 0, third); this.shift = s; }
  /** Kampf: dasselbe Dorf klingt mit Trommel, Cello und Gitarre, das Reich mit Pauken, Hörnern und vollen Streichern. */
  war(m) {
    const g = m.g, h = m.heat, k = this.k % 8, part = WAR[this.sec] || WAR.A, B = 4; this.scale = MINOR; const root = (this.root = part.ch[k]), v = 0.5 + 0.28 * h, b0 = this.bass(root, 38), fifth = this.bass(root + 4, b0), low = g >= 0.4;
    [0, 1, 2, 2.5, 3].forEach((t, i) => this.add('drum', 60, t, 1, v * (i ? 0.55 : 0.95))); if (h > 0.6) [0.75, 1.5, 3.5, 3.75].forEach((t) => this.add('drum', 60, t, 1, v * 0.32));
    for (let i = 0; i < 8; i++) { const p = [b0, b0, fifth, b0, b0 + 12, b0, fifth, b0][i]; this.add('cello', p, i / 2, 0.36, v * (i % 4 ? 0.62 : 0.9), 0.08); if (low) this.add('low', p - 12 >= 28 ? p - 12 : p, i / 2, 0.36, v * (i % 4 ? 0.5 : 0.85), 0.1); }
    const c = this.chord('guitar', root, 48, 70, 4); for (const t of g < 0.5 ? [0, 1.5, 2, 3, 3.5] : [0, 2]) c.forEach((p, i) => this.add('guitar', p, t + i * 0.02, 0.8, v * 0.5));
    if (g >= 0.3) { this.add('timpani', b0, 0, 2, v * 0.95); this.add('timpani', b0, 2.5, 1, v * 0.5); this.add('timpani', fifth <= 53 ? fifth : b0, 3, 1, v * 0.65); if (k === 7) for (let i = 0; i < 4; i++) this.add('timpani', b0, 3 + i / 4, 1, v * (0.35 + i * 0.13)); }
    if (g >= 0.28) { const z = this.chord('violins', root, 57, 77, 3); for (let i = 0; i < 8; i++) if (i % 4 !== 1) this.add('violins', z[i % 3], i / 2, 0.34, v * (i % 4 ? 0.42 : 0.65), 0.12); }
    if (this.k || this.n % 2) { const lead = g >= 0.45 ? 'horn' : g >= 0.15 ? 'cello' : 'flute'; this.sing(lead, part.mel[k], v * 1.05); if (g >= 0.6) this.sing2('violins', part.mel[k], v * 0.6, 0); }
    return { beats: B, bpm: 104 + 14 * h };
  }
  /** Nach der Schlacht: ein einzelnes Cello, darunter fast nichts; danach wächst die Besetzung mit calm zurück. */
  lament(m) {
    const k = this.k % 8, part = LAMENT.A, B = 4; this.scale = MINOR; const root = (this.root = part.ch[k]), c = this.chord('guitar', root, 50, 70, 3); this.sing('cello', part.mel[k], 0.56);
    this.add('guitar', this.bass(root, 40), 0, 4, 0.4); if (this.k > 1) c.forEach((p, i) => this.add('guitar', p, 1 + i * 0.5, 2, 0.26)); if (m.g >= 0.4) for (const p of this.chord('violins', root, 57, 74, 2)) this.add('violins', p, 0, B * 1.03, 0.17); if (this.k < 3) this.add('drum', 60, 0, 1, 0.3 - this.k * 0.08); if (this.k === 7) this.add('flute', this.pitch(4) + 12, 2, 2, 0.32);
    return { beats: B, bpm: 62 };
  }
}
