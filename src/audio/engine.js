// Klang-Engine: Busse, Stimmenvorrat, Raumklang der Kamera, laufende Klangflächen und Sprachantworten.
import { RATE } from './foley.js';
import { DEF, hear, Bundler, Voices, Bag } from './mixer.js';

const KEY = 'aol-klang', BUS = { ui: 'ui', warn: 'ui', voice: 'voice', animal: 'amb', world: 'amb' }, FIGHT = { musket: 0.05, cannon: 0.22, boom: 0.2, melee: 0.04 };
/** Alte Kurznamen der Oberfläche */
const ALIAS = { click: 'ui_wood', order: 'ui_hover', error: 'ui_deny', done: 'chime', ship: 'sig_ship', alert: 'sig_alert', age: 'sig_age', build: 'place' };
const now = () => performance.now() / 1000;

export class Sound {
  constructor() {
    this.lib = {}; this.beds = {}; this.free = []; this.bag = new Bag(); this.pack = new Bundler(); this.voices = new Voices(); this.look = { x: 80, z: 80, yaw: 0, dist: 30 }; this.fight = 0; this.said = {}; this.once = {};
    this.set = { sfx: 0.5, voice: 0.5, amb: 0.5 }; try { Object.assign(this.set, JSON.parse(localStorage.getItem(KEY))); } catch { /* ohne Speicher gelten die Grundwerte */ }
    // Rechnet schon beim Laden der Seite, damit zum Spielbeginn alles bereitliegt
    const w = new Worker(new URL('./bake.js', import.meta.url), { type: 'module' }); w.onerror = () => console.warn('Die Geräusche ließen sich nicht vorbereiten.');
    w.onmessage = ({ data: d }) => { if (d.done) { this.ready = true; if (this.c) this.recordings(); return; } this.lib[d.name] = d.l.map((x) => { const b = new AudioBuffer({ length: x.length, numberOfChannels: 1, sampleRate: RATE }); b.copyToChannel(x, 0); return b; }); };
  }
  get vol() { return this.set.sfx; }
  start() {
    if (this.c) return this.c.resume(); const c = (this.c = new AudioContext({ latencyHint: 'interactive' }));
    // Alle Busse laufen über einen sanften Kompressor und einen Begrenzer
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -4; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.12; lim.knee.value = 3; const glue = c.createDynamicsCompressor(); glue.threshold.value = -20; glue.ratio.value = 3; glue.attack.value = 0.012; glue.release.value = 0.28; this.out = c.createGain(); this.out.gain.value = 0.82; glue.connect(lim).connect(this.out).connect(c.destination); // Reserve für die Musik
    this.bus = {}; for (const b of ['ui', 'voice', 'amb', 'sfx']) { const g = c.createGain(); g.gain.value = this.level(b); g.connect(glue); this.bus[b] = g; } this.duck = c.createGain(); this.duck.connect(this.bus.amb);
    this.room = c.createConvolver(); this.room.buffer = this.outdoor(1.5); this.wet = c.createGain(); this.wet.gain.value = 0.7; this.room.connect(this.wet).connect(this.bus.sfx);
    if (this.ready) this.recordings();
  }
  /** Eigene Aufnahmen ersetzen berechnete Klänge: public/klang/liste.json, z. B. { "musket": ["musket1.ogg"] } */
  async recordings() { const base = import.meta.env.BASE_URL + 'klang/'; try { const l = await (await fetch(base + 'liste.json')).json(); for (const n in l) { const b = await Promise.all(l[n].map(async (f) => this.c.decodeAudioData(await (await fetch(base + f)).arrayBuffer()))); if (b.length) this.lib[n] = b; } } catch (e) { console.warn('Aufnahmen in public/klang nicht lesbar:', e.message); } }
  /** Freiluft: wenige verstreute Echos statt eines Saals */
  outdoor(sec) { const c = this.c, n = Math.floor(sec * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate); for (const q of [0, 1]) { const d = b.getChannelData(q); let a = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; a += (Math.random() * 2 - 1 - a) * (0.35 * Math.exp(-t * 2.4) + 0.03); d[i] = t < 0.03 ? 0 : a * Math.exp(-t * 4.2) * (0.6 + 0.4 * Math.sin(t * 21 + q)); e += d[i] * d[i]; } const g = 0.8 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g; } return b; }
  level(b) { const v = this.set[b === 'ui' ? 'sfx' : b]; return v * v * 2.6; }
  setLevel(k, v) { this.set[k] = v; try { localStorage.setItem(KEY, JSON.stringify(this.set)); } catch { /* gilt bis zum Neuladen */ } if (this.c) for (const b in this.bus) this.bus[b].gain.setTargetAtTime(this.level(b), this.c.currentTime, 0.08); }
  setVol(v) { this.setLevel('sfx', v); }

  // ---------- Einzelne Klänge ----------
  /** Filter, Richtung und Hallanteil werden wiederverwendet; nur die Quelle ist jedes Mal neu */
  chain() { const f = this.free.pop(); if (f) return f; const c = this.c, q = { f: c.createBiquadFilter(), g: c.createGain(), p: c.createStereoPanner(), s: c.createGain() }; q.f.type = 'lowpass'; q.f.Q.value = 0.3; q.f.connect(q.g).connect(q.p); q.g.connect(q.s).connect(this.room); return q; }
  fire(n, h, v, off = 0) {
    const l = this.lib[n], c = this.c; if (!l || c.state !== 'running') return; const d = DEF[n], bus = BUS[d.cat] || 'sfx'; if (!this.set[bus === 'ui' ? 'sfx' : bus]) return; const b = l[this.bag.next(n, l.length)], rate = 1 + (Math.random() - 0.5) * 2 * d.jit, t = c.currentTime + h.delay + off, g = h.g * v * (0.85 + Math.random() * 0.3), slot = this.voices.ask(d.cat, d.prio * g, t + b.duration / rate, c.currentTime); if (!slot) return;
    if (slot.out?.q) { const { q, src } = slot.out; q.g.gain.cancelScheduledValues(c.currentTime); q.g.gain.setTargetAtTime(0, c.currentTime, 0.012); src.stop(c.currentTime + 0.06); }
    const q = this.chain(), src = c.createBufferSource(); src.buffer = b; src.playbackRate.value = rate; q.f.frequency.cancelScheduledValues(0); q.f.frequency.value = h.lp; q.g.gain.cancelScheduledValues(0); q.g.gain.value = g; q.p.pan.value = h.pan; q.s.gain.value = h.wet; const target = bus === 'amb' ? this.duck : this.bus[bus]; q.p.connect(target); src.connect(q.f); src.start(t); slot.v.q = q; slot.v.src = src;
    src.onended = () => { src.disconnect(); q.p.disconnect(); const i = this.voices.on.indexOf(slot.v); if (i >= 0) this.voices.on.splice(i, 1); if (this.free.length < 90) this.free.push(q); }; if (FIGHT[d.cat]) this.fight = Math.min(1.5, this.fight + FIGHT[d.cat] * Math.min(1, g * 1.5)); return true;
  }
  /** Klang an einem Ort der Karte; wird bis zum nächsten Bild gesammelt und gebündelt */
  at(n, x, z, v = 1) { if (this.c && DEF[n] && this.look.dist < DEF[n].lod * 1.25) this.pack.add(n, x, z, v, this.look.dist); }
  /** Klang der Oberfläche, ohne Ort */
  play(n, v = 1) { n = ALIAS[n] || n; if (!this.c || !DEF[n]) return; const t = now(); if (t - (this.once[n] || 0) < (n === 'ui_hover' ? 0.07 : n.startsWith('sig') ? 0.6 : 0.05)) return; this.once[n] = t; this.fire(n, { g: DEF[n].vol, lp: 15000, pan: 0, delay: 0, wet: DEF[n].cat === 'warn' ? 0.2 : 0 }, v); }
  /** Antwort einer Einheit: sel, go, atk, work. Höchstens eine zur Zeit, bei schnellem Klicken bleibt sie stumm. */
  say(kind, civ, x, z) { if (!this.c) return; const t = now(); if (t < (this.quiet || 0) || t - (this.said[kind] || 0) < (kind === 'sel' ? 1.6 : 1.1)) return; this.said[kind] = t; this.quiet = t + 0.7; const n = `v_${civ}_${kind}`; if (!DEF[n]) return; const h = x == null ? { pan: 0 } : hear(DEF[n], x, z, this.look); this.fire(n, { g: DEF[n].vol, lp: 9000, pan: h.pan * 0.5, delay: 0.04, wet: 0.06 }, 1); }
  /** Klang mit Wiederholsperre, z. B. für Pinselstriche */
  every(key, sec, fn) { const t = now(); if (t - (this.once[key] || 0) >= sec) { this.once[key] = t; fn(); } }

  // ---------- Klangflächen ----------
  bed(n, g, lp = 14000, pan = 0) {
    const c = this.c, l = this.lib[n]; let b = this.beds[n]; if (!l || (!b && g < 0.004)) return;
    if (!b) { const f = c.createBiquadFilter(), o = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = lp; o.gain.value = 0; f.connect(o).connect(this.duck); const s = [-1, 1].map((k, i) => { const q = c.createBufferSource(), p = c.createStereoPanner(); q.buffer = l[0]; q.loop = true; q.playbackRate.value = i ? 0.97 : 1.02; q.connect(p).connect(f); q.start(0, i * l[0].duration * 0.5); return { q, p, k }; }); b = this.beds[n] = { f, o, s }; }
    const t = c.currentTime; b.o.gain.setTargetAtTime(g, t, 0.7); b.f.frequency.setTargetAtTime(lp, t, 0.5); for (const q of b.s) q.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan + q.k * 0.6 * (1 - Math.abs(pan)))), t, 0.4); b.rest = g < 0.004 ? (b.rest || t) : 0; if (b.rest && t - b.rest > 5) { for (const q of b.s) q.q.stop(); b.o.disconnect(); delete this.beds[n]; }
  }
  /** Einmal je Bild: Zuhörer folgt der Kamera, gesammelte Klänge werden gespielt, Schlachtlärm drückt Umgebung und Musik */
  frame(dt, look) {
    if (!this.c) return; this.look = look; this.fight *= Math.exp(-dt / 2.5); const t = this.c.currentTime; let n = 0; for (const e of this.pack.flush(now(), look)) if (this.fire(e.n, e.h, e.v, e.off) && ++n > 23) break;
    if ((this.dt = (this.dt || 0) - dt) <= 0) { this.dt = 0.2; const k = Math.min(1, this.fight); this.duck.gain.setTargetAtTime(1 - 0.45 * k, t, 0.4); this.music?.lower?.(1 - 0.3 * k); }
  }
  hush() { for (const n in this.beds) this.bed(n, 0); this.pack.m.clear(); }
}
