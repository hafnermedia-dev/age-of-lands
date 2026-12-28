// Das Orchester: spielt die Takte des Composers über Web Audio in einem berechneten Konzertsaal.
import { BAND, RATE } from './voices.js';
import { Composer, Mood } from './score.js';

const KEY = 'aol-musik', AHEAD = 0.45, LEVEL = 1.8;
const stored = () => { try { const v = parseFloat(localStorage.getItem(KEY)); return v >= 0 && v <= 1 ? v : 0.5; } catch { return 0.5; } };

/** Mischpult: je Instrument ein Platz auf der Bühne und ein Anteil Saalklang */
export function stage(c, out) {
  const bus = {}, room = c.createConvolver(), wet = c.createGain(); room.normalize = false; wet.gain.value = 0.8; room.connect(wet).connect(out);
  for (const n in BAND) { const g = c.createGain(), p = c.createStereoPanner(), s = c.createGain(); g.gain.value = BAND[n].vol; p.pan.value = BAND[n].pan; s.gain.value = BAND[n].hall; g.connect(p).connect(out); p.connect(s).connect(room); bus[n] = g; }
  return { bus, room };
}
export const buffer = (c, chans, rate = RATE) => { const b = c.createBuffer(chans.length, chans[0].length, rate); chans.forEach((d, i) => b.copyToChannel(d, i)); return b; };
/** Ein Ton: leise Töne sind auch dunkler, wie bei echten Instrumenten */
export function strike(c, bus, kit, n, t, sec) {
  const l = kit[n.i]; if (!l) return; let s = l[0]; for (const q of l) if (Math.abs(q.p - n.p) < Math.abs(s.p - n.p)) s = q;
  const b = BAND[n.i], src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), rate = 2 ** ((n.p - s.p) / 12 + (Math.random() - 0.5) * 0.003), v = n.v ** 1.4, rel = b.held ? (n.o ? 0.05 : 0.11) : 0.16, end = t + Math.min(sec, s.b.duration / rate - 0.3);
  src.buffer = s.b; src.playbackRate.value = rate; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = Math.min(14000, b.hell * (0.35 + 1.3 * n.v)); g.gain.setValueAtTime(n.o ? 0 : v, t); if (n.o) g.gain.linearRampToValueAtTime(v, t + 0.015); g.gain.setValueAtTime(v, end); g.gain.setTargetAtTime(0, end, rel);
  src.connect(f).connect(g).connect(bus[n.i]); src.start(t, n.o || 0); src.stop(end + rel * 6);
}

export class Music {
  constructor() { this.vol = stored(); this.mood = new Mood(); this.kit = {}; this.world = null; this.st = 0; }
  /** Erst nach einem Klick erlaubt der Browser Klang. */
  start(c) {
    if (this.c) return; this.c = c; this.comp = new Composer((Math.random() * 1e9) | 0); this.out = c.createGain(); this.out.gain.value = this.vol * LEVEL; const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 2.5; k.attack.value = 0.02; k.release.value = 0.4; this.low = c.createGain(); this.out.connect(k).connect(this.low).connect(c.destination);
    this.mix = stage(c, this.out);
    const w = new Worker(new URL('./bake.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { if (d.hall) this.mix.room.buffer = buffer(c, d.hall, c.sampleRate); else this.kit[d.name] = d.out.map((o) => ({ p: o.p, b: buffer(c, [o.d]) })); }; w.onerror = () => console.warn('Die Musik ließ sich nicht vorbereiten.'); w.postMessage({ rate: c.sampleRate });
    this.queue = []; this.next = 0; this.clock = performance.now(); setInterval(() => this.tick(), 60);
    document.addEventListener('visibilitychange', () => (document.hidden ? c.suspend() : c.resume()));
  }
  setVol(v) { this.vol = v; try { localStorage.setItem(KEY, v); } catch { /* ohne Speicher gilt es bis zum Neuladen */ } if (this.out) this.out.gain.setTargetAtTime(v * LEVEL, this.c.currentTime, 0.15); }
  /** Leiser, solange nah bei der Kamera gekämpft wird */
  lower(k) { this.low?.gain.setTargetAtTime(k, this.c.currentTime, 0.5); }
  /** Neue Partie, oder null für das Hauptmenü */
  enter(sim) { this.world = sim; this.mood.reset(0.5); }
  event(e, speed, look) { if (this.world) this.mood.event(e, this.world, speed, this.world.ais[0] ? look : null); }
  tick() {
    const c = this.c, now = c.currentTime, t = performance.now(), dt = Math.min(1, (t - this.clock) / 1000); this.clock = t; if (c.state !== 'running') return;
    if (this.world && (this.st -= dt) <= 0) { this.st = 0.5; this.mood.sense(this.world); } this.mood.update(dt);
    if (!this.vol || !this.kit.flute) { this.queue.length = 0; this.next = 0; return; } // stumm wird nichts berechnet
    if (this.next < now) { this.next = now + 0.12; this.queue.length = 0; } // nach einem Stocken neu einsetzen statt nachzuholen
    if (this.next < now + AHEAD) { const b = (this.now = this.comp.bar(this.mood)), s = 60 / b.bpm; for (const n of b.notes) this.queue.push({ n, t: this.next + n.t * s, d: n.d * s }); this.queue.sort((a, q) => a.t - q.t); this.next += b.beats * s; }
    while (this.queue.length && this.queue[0].t < now + AHEAD) { const q = this.queue.shift(); strike(c, this.mix.bus, this.kit, q.n, Math.max(now, q.t), q.d); }
  }
}
export const volumes = (v) => [[0, 'Aus'], [0.25, 'Leise'], [0.5, 'Mittel'], [1, 'Laut']].map(([x, n]) => `<option value="${x}" ${x === v ? 'selected' : ''}>${n}</option>`).join('');
