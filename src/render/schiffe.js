// Seefahrt im Bild: Schiffe mit Seegang, Segeln, Kielwasser und Untergang, Stege, Schiffbau auf der Helling, Fischerboote und Leuchtfeuer. Ohne Einfluss auf das Spiel.
import * as THREE from 'three';
import { U, TEAM } from './shared.js';
import { plast } from './stoff.js';
import { form } from './asset.js';
import { N, UNITS } from '../sim/data.js';
import { fahrwasser, ausfahrt } from '../sim/see.js';
import { Bootsleute } from './bootsleute.js';

const DATEI = 'landschaft/schiffe', V = new THREE.Vector3(), HELLING = [0.63, 0.42, 0.25], KLEIN = 0.76, STAPEL = 3.2;
const LANG = { handelsschiff: 3.5, transporter: 4.1, fregatte: 4.5 };
const stoff = (o, x = {}) => plast({ build: true, fuss: 0, side: THREE.DoubleSide, own: { uBuild: { value: 99 }, uBurn: { value: 0 }, uPhase: { value: 2 }, uSchad: { value: 0 }, uTeam: { value: TEAM[o] || TEAM[8] }, ...x } });
/** Rumpf, Segel und aufgetuchte Segel eines Schiffs; für Karte, Helling und Bild */
export function schiffBild(type, owner, fein = true, segel = true) {
  const g = new THREE.Group(), u = { uPhase: { value: 2 }, uSchad: { value: 0 } }, m = stoff(owner, u), art = fein ? '' : '_b', M = (n) => { const q = new THREE.Mesh(form(DATEI, n + art), m); q.castShadow = true; g.add(q); return q; };
  return { g, u, m, type, fein, rumpf: M(type), segel: segel && M(`${type}_segel`), gerefft: segel && M(`${type}_gerefft`) };
}
for (const t in LANG) for (const n of ['', '_segel', '_gerefft']) for (const a of ['', '_b']) form(DATEI, t + n + a); for (const n of ['steg', 'stegkopf', 'fischerboot']) form(DATEI, n); // gleich beim Laden, damit Bilder und erste Schiffe vollständig sind
const B = new THREE.Matrix4(); let brett = null; const holz = () => (brett ||= plast({ fuss: 0, side: THREE.DoubleSide }));

export class Schiffe {
  constructor(view) { this.v = view; this.da = new Map(); this.stege = new Map(); this.bau = new Map(); this.boote = new Map(); this.wracks = []; this.stapel = new Map(); this.leute = new Bootsleute(view, stoff); this.licht = new Map(); this.traeger = new Map(); this.raum = new Map(); }
  dreh(q, fein) { if (q.fein === fein) return; q.fein = fein; const a = fein ? '' : '_b'; q.rumpf.geometry = form(DATEI, q.type + a); if (q.segel) { q.segel.geometry = form(DATEI, `${q.type}_segel${a}`); q.gerefft.geometry = form(DATEI, `${q.type}_gerefft${a}`); } }
  weg(q) { this.v.scene.remove(q.g); q.m.dispose(); }
  /** Frisch vom Stapel: gleitet von der Helling ins Wasser */
  lauf(id, bid) { this.stapel.set(id, { b: bid, von: this.v.sim.tick }); }
  sinkt(u) { const q = this.da.get(u.id); if (!q) return; this.da.delete(u.id); q.t = 0; q.seite = u.id % 2 ? 1 : -1; this.wracks.push(q); const fx = this.v.fx; for (let i = 0; i < 26; i++) fx.smoke(q.g.position.x + (Math.random() - 0.5) * 2, 0.6, q.g.position.z + (Math.random() - 0.5) * 2, 0.7, 0.2, 0.6); for (let i = 0; i < 12; i++) fx.chunk(q.g.position.x, 0.6, q.g.position.z, (Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4, 0.05, 0.04, 0.4, 0x6d4d2e, 5); }

  update(alpha, dt, time) {
    const v = this.v, s = v.sim, fx = v.fx, cam = v.cam.position, da = new Set(), Y = v.world.wasser?.position.y || 0;
    for (const u of s.units) {
      if (!u.def.see || !v.shown(u)) continue; da.add(u.id); let q = this.da.get(u.id); if (!q) { q = schiffBild(u.type, u.owner); q.wind = 0; q.neig = 0; this.da.set(u.id, q); v.scene.add(q.g); }
      let x = u.px + (u.x - u.px) * alpha, z = u.pz + (u.z - u.pz) * alpha, y = Y; const L = LANG[u.type]; u.rd ??= u.dir; let d = u.dir - u.rd; d = Math.atan2(Math.sin(d), Math.cos(d)); u.rd += d * Math.min(1, dt * 4); u.rx = x; u.rz = z; u.fuss = Y; let gross = 1;
      const S = this.stapel.get(u.id), b = S && s.ents.get(S.b); if (S) { S.t = (s.tick + alpha - S.von) / 20; if (!b || S.t > STAPEL) this.stapel.delete(u.id); else { const k = Math.max(0, S.t / STAPEL) ** 2, r = ((b.rot || 0) * Math.PI) / 2, X = b.x + Math.cos(r) * HELLING[0] + Math.sin(r) * HELLING[2], Z = b.z - Math.sin(r) * HELLING[0] + Math.cos(r) * HELLING[2]; x = X + (x - X) * k; z = Z + (z - Z) * k; y = b.y + HELLING[1] + (Y - b.y - HELLING[1]) * k; gross = KLEIN + (1 - KLEIN) * k; if (k > 0.75) for (let i = 0; i < 3; i++) this.gischt(x + (Math.random() - 0.5), Y, z + (Math.random() - 0.5), 0.7); } }
      const tempo = u.moving ? Math.min(1, (u.v || 0) / u.def.speed) : 0, ph = u.id * 1.7; q.wind += ((u.moving ? 1 : 0) - q.wind) * Math.min(1, dt * 1.5); q.neig += (Math.max(-0.16, Math.min(0.16, -d * 0.5)) - q.neig) * Math.min(1, dt * 2);
      q.g.position.set(x, y + Math.sin(time * 1.1 + ph) * 0.025, z); q.g.rotation.set(Math.sin(time * 0.9 + ph) * 0.016 - tempo * 0.012, u.rd, Math.sin(time * 0.7 + ph * 2) * 0.03 + q.neig + tempo * 0.035, 'YXZ'); q.g.scale.setScalar(gross); q.segel.visible = q.wind > 0.35; q.gerefft.visible = !q.segel.visible; q.segel.scale.set(1, 1, 0.55 + q.wind * 0.45); q.u.uSchad.value = Math.max(0, Math.min(0.4, (1 - u.hp / u.maxHp - 0.2) * 0.62));
      this.dreh(q, cam.distanceTo(q.g.position) < [16, 26, 44, 70][v.q]); const dx = Math.sin(u.rd), dz = Math.cos(u.rd), hp = u.hp / u.maxHp;
      if (tempo > 0.2 && Math.random() < dt * 60 * tempo) { const w = Math.random() < 0.5 ? 1 : -1, k = Math.random(); if (k < 0.45) this.gischt(x + dx * L * 0.42 + dz * w * 0.16, Y, z + dz * L * 0.42 - dx * w * 0.16, 0.5, dz * w * 0.5, -dx * w * 0.5); else this.gischt(x - dx * L * 0.52 + dz * w * k * 0.35, Y, z - dz * L * 0.52 - dx * w * k * 0.35, 0.75, dz * w * 0.12, -dx * w * 0.12); }
      if (hp < 0.55 && Math.random() < dt * 14 * (1 - hp)) { fx.smoke(x - dx * 0.4, Y + 0.8, z - dz * 0.4, 0.5, 0.18, 0.5); if (hp < 0.3) fx.fire(x + dx * 0.5 * (Math.random() - 0.5), Y + 0.7, z + dz * (Math.random() - 0.5)); }
      if (v.sel.has(u.id)) v.ring(x, z, 1.9, RING, Y + 0.08); else if (v.hover === u.id) v.ring(x, z, 1.9, s.hostile(s.me, u.owner) ? ROT : RING, Y + 0.08);
    }
    for (const [id, q] of this.da) if (!da.has(id)) { this.weg(q); this.da.delete(id); }
    for (let i = this.wracks.length; i--;) { const q = this.wracks[i]; q.t += dt; const k = q.t / 7; if (k > 1) { this.weg(q); this.wracks.splice(i, 1); continue; } q.g.rotation.z += dt * 0.09 * q.seite; q.g.rotation.x += dt * 0.05; q.g.position.y -= dt * (0.12 + k * 0.7); q.u.uSchad.value = 0.4 + k * 0.12; if (Math.random() < dt * 20) this.gischt(q.g.position.x + (Math.random() - 0.5) * 2, Y, q.g.position.z + (Math.random() - 0.5) * 2, 0.8); if (k < 0.5 && Math.random() < dt * 12) { fx.fire(q.g.position.x, Y + 0.6, q.g.position.z); fx.smoke(q.g.position.x, Y + 1, q.g.position.z, 0.7, 0.15, 0.6); } }
    this.kailadung(alpha); this.leute.update(alpha, dt, time, Y, (...a) => this.gischt(...a)); this.seewege(time, Y); this.kueste(alpha, dt, time, Y);
  }
  /** Höhe des Decks eines Schiffstyps vor und hinter dem Großmast, einmal am Modell gemessen */
  deck(type) {
    let L = this.raum.get(type); if (L) return L; const m = new THREE.Mesh(form(DATEI, type), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), R = new THREE.Raycaster(); L = [];
    for (const f of [0.16, -0.12]) { const z = LANG[type] * f, h = [-0.16, 0, 0.16].flatMap((x) => { R.set(V.set(x, 0.95, z), new THREE.Vector3(0, -1, 0)); return R.intersectObject(m).slice(0, 1).map((t) => t.point.y); }).sort((a, b) => a - b); if (h.length) L.push([h[h.length >> 1], z]); } if (L.length) this.raum.set(type, L); return L;
  }
  /** Ladung an Deck und Träger auf dem Steg, solange ein Handelsschiff am eigenen Kai liegt */
  kailadung(alpha) {
    const v = this.v, s = v.sim, T = (s.tick + alpha) / 20; let dt = T - (this.T ?? T); this.T = T; if (dt < 0 || dt > 2) dt = 0; const an = new Map();
    for (const u of s.units) {
      if (!u.def.see || !u.def.laden) continue; const q = this.da.get(u.id); if (!q || u.fern) continue; const voll = u.lad ? Math.min(1, u.lad.n / u.def.laden) : 0; if (u.lad) q.ware = u.lad.g; q.voll ??= voll; q.voll += Math.max(-dt * 0.22, Math.min(dt * 0.22, voll - q.voll)); if (q.ware && q.voll > 0.02) { q.g.updateMatrixWorld(true); this.deck(u.type).forEach(([y, z], i) => v.ladung.leg(q.ware, q.g.matrixWorld, 0, y, z, 0.34, 0.42, 0.34, Math.min(1, q.voll * 2 - i))); }
      const o = u.order; if (o?.t !== 'route' || (o.st !== 'kai' && o.st !== 'dort') || u.warte === 'pause') continue; const r = s.players[u.owner].w.routen?.find((e) => e.id === u.rt), b = r && s.ents.get(o.st === 'dort' ? r.nach : r.hafen); if (b?.kai && (r.aus || r.ein)) an.set(b.id, o.st === 'dort' ? [r.ein?.g, r.aus?.g] : [r.aus?.g, r.ein?.g]);
    }
    for (const id of an.keys()) if (!this.traeger.has(id)) this.traeger.set(id, [0, 1, 2].map((i) => ({ x: -i * 1.5, hin: 1, i })));
    for (const [id, L] of this.traeger) {
      const b = s.ents.get(id), w = an.get(id); if (!b?.kai || !L.length) { this.traeger.delete(id); continue; } const r = ((b.rot || 0) * Math.PI) / 2, dx = Math.sin(r), dz = Math.cos(r), n = Math.max(1, b.kai.l - 1), e = b.size / 2, y0 = b.y + 0.06, zeigen = v.shown(b);
      for (let i = L.length; i--;) {
        const t = L[i]; if (!w && t.x <= 0) { L.splice(i, 1); continue; } if (!w && t.hin > 0 && !t.last) t.hin = -1; t.x += t.hin * dt * 1.45; if (t.x >= n) { t.x = n; t.hin = -1; t.last = w?.[1] || null; } else if (t.x <= 0 && t.hin < 0) { t.x = 0; t.hin = 1; t.last = w?.[0] || null; } else if (t.x > 0 && t.last === undefined) t.last = w?.[0] || null; if (t.x < 0 || !zeigen) continue;
        const sp = (t.hin > 0 ? 0.2 : -0.2), X = b.x + dx * (e + t.x) + dz * sp, Z = b.z + dz * (e + t.x) - dx * sp, Y = Math.max(s.h(X, Z), y0 + (0.34 - y0) * Math.min(1, t.x / Math.min(3, n)) + 0.05); // wo Sand den Steg überdeckt, geht man auf dem Sand
        t.d ??= r; const d = t.hin > 0 ? r : r + Math.PI; t.d += Math.atan2(Math.sin(d - t.d), Math.cos(d - t.d)) * Math.min(1, dt * 7); B.makeRotationY(t.d).setPosition(X, Y, Z); v.units.zeige(`k${id}_${t.i}`, 'settler', 'walk', 0, id * 1.3 + t.i * 2.1, B, b.owner, 0, t.last ? 'tragk' : null);
      }
    }
  }
  gischt(x, y, z, k = 1, vx = 0, vz = 0) { this.v.fx.add(x, y + 0.05, z, vx, 0.06, vz, 1.8 + Math.random() * 1.2, 0.1 * k, 1.15 * k, 0.8, 0.9, 0.93, 0.17, 0.05, 0.9); }

  /** Seewege, die gerade zu sehen sein sollen: vom gewählten Hafen oder vom Hafen des gewählten Schiffs bis zum offenen Meer */
  linien(v = this.v) {
    const s = v.sim, p = s.players[s.me], L = []; if (!p?.w.routen?.length) return L; const an = new Set(); for (const id of v.sel) { const e = s.get(id); if (!e || e.owner !== s.me) continue; if (e.def?.hafen) an.add(id); else if (e.rt) an.add(p.w.routen.find((r) => r.id === e.rt)?.hafen); }
    for (const id of an) { const b = s.get(id); if (!b?.kai || !b.done || !p.w.routen.some((r) => r.hafen === id)) continue; let q = (this.wege ||= new Map()).get(id); if (!q) { const a = ausfahrt(s, b); q = a && fahrwasser(s).find(b.kai.x, b.kai.z, a[0], a[1]); q = q?.length ? [[b.kai.x, b.kai.z], ...q] : a ? [[b.kai.x, b.kai.z], a] : []; this.wege.set(id, q); } if (q.length) L.push(q); }
    return L;
  }
  seewege(time, Y) { for (const L of this.linien()) { let rest = (time * 1.6) % 1.5; for (let i = 1; i < L.length; i++) { const [a, c] = L[i - 1], dx = L[i][0] - a, dz = L[i][1] - c, l = Math.hypot(dx, dz) || 1; for (; rest < l; rest += 1.5) this.v.ring(a + (dx * rest) / l, c + (dz * rest) / l, 0.24, GOLD, Y + 0.12); rest -= l; } } }

  /** Alles, was an Küstengebäuden hängt */
  kueste(alpha, dt, time, Y) {
    const v = this.v, s = v.sim, da = new Set();
    for (const b of s.buildings) {
      if (!b.def.kueste || !b.kai) continue; const B = v.b.get(b.id); if (!B) continue; da.add(b.id); const an = B.g.visible && b.done, r = ((b.rot || 0) * Math.PI) / 2, dx = Math.sin(r), dz = Math.cos(r);
      let st = this.stege.get(b.id); if (b.type !== 'leuchtturm' && (!st || st.l !== b.kai.l)) { if (st) v.scene.remove(st.g); st = this.steg(b, dx, dz, r); this.stege.set(b.id, st); } if (st) st.g.visible = an;
      if (b.type === 'werft') this.helling(b, an && b.queue[0], r); if (b.type === 'fischerei') this.fischer(b, an && b.workers > 0 && !b.pause, time, dx, dz, Y);
      if (b.type === 'leuchtturm') this.feuer(b, an, time);
    }
    for (const L of [this.stege, this.bau, this.boote, this.licht]) for (const [id, q] of L) if (!da.has(id)) { v.scene.remove(q.g); q.m?.dispose?.(); L.delete(id); }
  }
  /** Bohlensteg vom Kai bis zum tiefen Wasser; das erste Stück gleicht den Höhenunterschied aus */
  steg(b, dx, dz, r) {
    const g = new THREE.Group(), l = b.kai.l, y0 = b.y + 0.06, y1 = 0.34, P = form(DATEI, 'steg'), n = Math.max(1, l - 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), im = new THREE.InstancedMesh(P, holz(), n), hoehe = (k) => y0 + (y1 - y0) * Math.min(1, k / Math.min(3, n)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    const e = b.size / 2, sx = b.type === 'werft' ? HELLING[0] * -2.2 : 0, X = b.x + Math.cos(r) * sx, Z = b.z - Math.sin(r) * sx;
    for (let i = 0; i < n; i++) { const a = hoehe(i), c = hoehe(i + 1); im.setMatrixAt(i, M.compose(V.set(X + dx * (e + i + 0.5), (a + c) / 2, Z + dz * (e + i + 0.5)), Q.setFromEuler(E.set(Math.atan2(a - c, 1), r, 0, 'YXZ')), new THREE.Vector3(1, 1, Math.hypot(1, a - c)))); }
    g.add(im); if (b.type !== 'fischerei') { const k = new THREE.Mesh(form(DATEI, 'stegkopf'), holz()); k.position.set(X + dx * (e + n + 0.3), y1, Z + dz * (e + n + 0.3)); k.rotation.y = r; k.castShadow = k.receiveShadow = true; g.add(k); }
    this.v.scene.add(g); return { g, l };
  }
  /** Das Schiff im Bau: Kiel, Spanten, Planken, Deck, Masten und Tauwerk wachsen mit der Bauzeit */
  helling(b, q, r) {
    let h = this.bau.get(b.id); const type = q && UNITS[q.unit]?.see ? q.unit : null; if (h && h.type !== type) { this.weg(h); this.bau.delete(b.id); h = null; } if (!type) return;
    if (!h) { h = schiffBild(type, b.owner, true, false); this.bau.set(b.id, h); this.v.scene.add(h.g); h.g.scale.setScalar(KLEIN); h.g.rotation.y = r; } const o = type === 'fregatte' ? 0.75 : 0.25; h.g.position.set(b.x + Math.cos(r) * HELLING[0] + Math.sin(r) * o, b.y + HELLING[1], b.z - Math.sin(r) * HELLING[0] + Math.cos(r) * o);
    h.u.uPhase.value = Math.min(1, q.t / q.total) * 1.02; if (Math.random() < 0.02 && this.v.sim.speed !== 0) this.v.sound?.every('zimmern', 2.4, () => this.v.sound.at('hammer', b.x, b.z, 0.4));
  }
  /** Ein Fischerboot fährt hinaus, liegt eine Weile mit ausgeworfenem Netz und kehrt zum Steg zurück */
  fischer(b, an, time, dx, dz, Y) {
    let q = this.boote.get(b.id); if (!an) { if (q) q.g.visible = false; return; }
    if (!q) { const g = new THREE.Mesh(form(DATEI, 'fischerboot'), holz()); g.castShadow = true; const T = fahrwasser(this.v.sim).terrain; let w = 0; for (let k = 1; k < 13; k++) { const x = b.kai.x + dx * k, z = b.kai.z + dz * k, i = (z | 0) * N + (x | 0); if (x < 2 || z < 2 || x > N - 2 || z > N - 2 || T[i]) break; w = k; } this.v.scene.add(g); q = { g, w, ph: (b.id * 7.3) % 40 }; this.boote.set(b.id, q); }
    const t = ((time + q.ph) % 44) / 44, bogen = (k) => [b.kai.x + dx * (q.w * k - 0.6) + dz * Math.sin(k * Math.PI) * 1.4, b.kai.z + dz * (q.w * k - 0.6) - dx * Math.sin(k * Math.PI) * 1.4], glatt = (k) => k * k * (3 - 2 * k), k = t < 0.12 ? 0 : t < 0.38 ? glatt((t - 0.12) / 0.26) : t < 0.68 ? 1 : t < 0.94 ? 1 - glatt((t - 0.68) / 0.26) : 0, [x, z] = bogen(k), heim = t > 0.53 && t < 0.97, [X, Z] = bogen(Math.max(0, Math.min(1, k + (heim ? -0.02 : 0.02)))), ziel = Math.abs(X - x) + Math.abs(Z - z) > 1e-4 ? Math.atan2(X - x, Z - z) : Math.atan2(dx, dz) + (heim ? Math.PI : 0);
    q.d ??= ziel; const e = Math.atan2(Math.sin(ziel - q.d), Math.cos(ziel - q.d)); q.d += e * 0.03; q.g.visible = true; q.g.position.set(x, Y + Math.sin(time * 1.6 + q.ph) * 0.02, z); q.g.rotation.set(Math.sin(time * 1.3) * 0.03, q.d, Math.sin(time * 1.1 + q.ph) * 0.06, 'YXZ');
    if (k > 0 && k < 1 && Math.random() < 0.12) this.gischt(x - Math.sin(q.d) * 0.7, Y, z - Math.cos(q.d) * 0.7, 0.4); if (k === 1 && Math.random() < 0.03) this.gischt(x + Math.random() - 0.5, Y, z + Math.random() - 0.5, 0.3);
  }
  /** Kreisendes Leuchtfeuer, nachts kräftig */
  feuer(b, an, time) {
    let q = this.licht.get(b.id); if (!q) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffe2a0, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); for (const s of [0, Math.PI]) { const G = new THREE.ConeGeometry(1.1, 14, 18, 10, true).translate(0, -7, 0), P = G.attributes.position, F = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) F.fill((1 + P.getY(i) / 14) ** 1.6, i * 3, i * 3 + 3); /* zum Ende hin schwächer */ G.setAttribute('color', new THREE.BufferAttribute(F, 3)); const k = new THREE.Mesh(G.rotateX(-Math.PI / 2), m); k.rotation.y = s; g.add(k); } const r = ((b.rot || 0) * Math.PI) / 2; g.position.set(b.x + Math.cos(r) * 0.2 - Math.sin(r) * 0.2, b.y + 4.95, b.z - Math.sin(r) * 0.2 - Math.cos(r) * 0.2); this.v.scene.add(g); q = { g, m }; this.licht.set(b.id, q); }
    const n = U.uNacht.value; q.g.visible = an && n > 0.05; q.g.rotation.y = time * 0.7; q.m.opacity = 0.16 * n;
  }
}
const RING = new THREE.Color(1, 1, 1), ROT = new THREE.Color(1, 0.25, 0.15), GOLD = new THREE.Color(0xffcf5a);
