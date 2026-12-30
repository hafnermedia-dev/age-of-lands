import { N } from '../sim/data.js';
import { F } from '../sim/sim.js';
import { TEAM_CSS } from '../render/shared.js';

const SPAN = N * 1.12, OFF = (SPAN - N) / 2;
export class Minimap {
  constructor(cv, sim, view) {
    this.cv = cv; this.sim = sim; this.view = view; this.S = cv.width = cv.height = 400; this.c = cv.getContext('2d'); this.pings = [];
    this.base = document.createElement('canvas'); this.base.width = this.base.height = N; this.redraw();
    this.fog = document.createElement('canvas'); this.fog.width = this.fog.height = F; this.fx = this.fog.getContext('2d'); this.fd = this.fx.createImageData(F, F);
  }
  /** Zeichnet das Gelände neu, auch nach Änderungen im Welteditor */
  redraw() {
    const x = this.base.getContext('2d'), d = x.createImageData(N, N), { sim } = this, G = sim.map.ground, D = sim.map.deck;
    for (let z = 0; z < N; z++) for (let a = 0; a < N; a++) {
      const h = sim.h(a + 0.5, z + 0.5), s = (sim.h(a + 1, z + 1) - sim.h(a, z)) * 55, i = (z * N + a) * 4;
      const q = z * N + a, w = sim.weg[q], c = D?.[q] ? [125, 90, 54] : w ? (w === 2 ? [196, 188, 170] : [166, 134, 88]) : G?.[q] && h > 0 ? [0, [196, 170, 116], [214, 222, 230], [104, 92, 78], [126, 116, 104]][G[q]] : h < -0.3 ? [38, 72, 84] : h < 0 ? [92, 126, 118] : h < 0.5 ? [184, 160, 108] : sim.rules.land === 'winter' ? (h > 3.6 ? [176, 180, 186] : [204, 212, 218]) : h > 3.6 ? [138, 122, 90] : sim.rules.land === 'steppe' ? [150, 136, 78] : [112, 122, 62];
      for (let k = 0; k < 3; k++) d.data[i + k] = c[k] + (h > 0 ? s : 0); d.data[i + 3] = 255;
    }
    x.putImageData(d, 0, 0);
  }
  p(v) { return ((v + OFF) / SPAN) * this.S; }
  world(ev) { const r = this.cv.getBoundingClientRect(); return { x: Math.min(N - 3, Math.max(3, ((ev.clientX - r.left) / r.width) * SPAN - OFF)), z: Math.min(N - 3, Math.max(3, ((ev.clientY - r.top) / r.height) * SPAN - OFF)) }; }
  ping(x, z, c = '#ff5140') { this.pings.push({ x, z, c, t: performance.now() }); }
  draw() {
    const { c, sim: s, S } = this, k = S / SPAN; if (this.wegV !== this.view.world?.wegV) { this.wegV = this.view.world.wegV; this.redraw(); } c.fillStyle = '#26484f'; c.fillRect(0, 0, S, S); c.imageSmoothingEnabled = true; c.drawImage(this.base, this.p(0), this.p(0), N * k, N * k); if (this.over) { c.globalAlpha = 0.6; c.drawImage(this.over, this.p(0), this.p(0), N * k, N * k); c.globalAlpha = 1; }
    for (const r of s.res) if (s.seen(r.x, r.z)) { c.fillStyle = r.type === 'tree' ? '#2f4a22' : r.type === 'mine' ? '#f1f0e2' : '#d06a3a'; const q = r.type === 'tree' ? 3 : 6; c.fillRect(this.p(r.x) - q / 2, this.p(r.z) - q / 2, q, q); }
    const d = this.fd.data; for (let i = 0; i < F * F; i++) { d[i * 4] = 10; d[i * 4 + 1] = 13; d[i * 4 + 2] = 16; d[i * 4 + 3] = s.vis[i] ? 0 : s.explored[i] ? 105 : 255; } this.fx.putImageData(this.fd, 0, 0); c.drawImage(this.fog, this.p(0), this.p(0), N * k, N * k);
    for (const t of s.treasures) if (s.seen(t.x, t.z)) { c.fillStyle = '#ffd35c'; c.beginPath(); c.arc(this.p(t.x), this.p(t.z), 4.5, 0, 7); c.fill(); }
    for (const v of this.view.b.values()) if (v.g.visible) { const b = v.b, q = b.size * k + 2; c.fillStyle = '#0d0806'; c.fillRect(this.p(b.x) - q / 2 - 1.5, this.p(b.z) - q / 2 - 1.5, q + 3, q + 3); c.fillStyle = TEAM_CSS[b.owner]; c.fillRect(this.p(b.x) - q / 2, this.p(b.z) - q / 2, q, q); }
    for (const q of s.sites) if (!s.occ[(q.z | 0) * N + (q.x | 0)] || !s.seen(q.x, q.z)) { const x = this.p(q.x), y = this.p(q.z); c.fillStyle = '#ffd35c'; c.strokeStyle = '#2a1408'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 9, y); c.lineTo(x, y + 9); c.lineTo(x - 9, y); c.closePath(); c.fill(); c.stroke(); }
    if (s.sc) for (const [mx, mz] of s.sc.marks) { c.strokeStyle = '#ffd35c'; c.lineWidth = 4; c.beginPath(); c.arc(this.p(mx), this.p(mz), 13, 0, 7); c.stroke(); }
    for (const u of s.units) if (this.view.shown(u)) { c.fillStyle = this.view.sel.has(u.id) ? '#fff' : TEAM_CSS[u.owner]; c.fillRect(this.p(u.x) - 2.6, this.p(u.z) - 2.6, 5.2, 5.2); }
    for (const L of this.view.schiffe?.linien(this.view) || []) { c.strokeStyle = '#ffe9b0'; c.lineWidth = 3; c.setLineDash([9, 8]); c.beginPath(); L.forEach((q, i) => (i ? c.lineTo(this.p(q[0]), this.p(q[1])) : c.moveTo(this.p(q[0]), this.p(q[1])))); c.stroke(); c.setLineDash([]); }
    const w = innerWidth, h = innerHeight - 150, pts = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => { const { origin: o, direction: q } = this.view.ray(x, y).ray, t = q.y < -0.05 ? Math.min(140, (o.y - 1) / -q.y) : 140; return [this.p(o.x + q.x * t), this.p(o.z + q.z * t)]; });
    c.strokeStyle = '#fff6d8'; c.lineWidth = 3; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); c.stroke();
    const now = performance.now(); this.pings = this.pings.filter((q) => now - q.t < 4000); for (const q of this.pings) { const t = ((now - q.t) % 900) / 900; c.strokeStyle = q.c; c.globalAlpha = 1 - t; c.lineWidth = 5; c.beginPath(); c.arc(this.p(q.x), this.p(q.z), 6 + t * 34, 0, 7); c.stroke(); c.globalAlpha = 1; }
  }
}
