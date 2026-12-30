// Lebendige Welt: hört sich um die Kamera um und lässt Wald, Wasser, Siedlung, Tiere, Marschkolonnen und Schlachten klingen.
import { N } from '../sim/data.js';
import { daylight } from '../sim/sandbox.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), G = 20, S = N / G, pick = (l) => l[(Math.random() * l.length) | 0], soft = (x) => 1 - Math.exp(-x);
/** Boden unter den Füßen: Grundfarbe der Sandbox, Wasser, Brücke, Ufer, Schnee */
export function surface(sim, x, z, snow = 0) { const i = (z | 0) * N + (x | 0), m = sim.map, g = m.ground?.[i]; if (m.deck?.[i]) return 'wood'; const h = sim.h(x, z); if (h < -0.02) return 'water'; if (g === 3 || g === 4) return 'stone'; if (g === 2 || snow > 0.5) return 'snow'; if (g === 1 || h < 0.3) return 'sand'; return ((x * 0.37 + z * 0.61) | 0) % 3 ? 'grass' : 'dirt'; }
const HUF = { schritt: [0, 0.5, 0.25, 0.75], trab: [0, 0.5], galopp: [0, 0.1, 0.36, 0.47] }, FUSS = [0, 0.5];
/** Fußaufsatz im Takt der Laufbewegung: zählt hoch, sobald ein Bein aufsetzt. ph = Gangphase aus render/figuren.js, Versatz je Bein wie GANG in bewegung.js */
export const footfall = (ph, gang) => { let n = 0; for (const o of HUF[gang] || FUSS) n += Math.floor(ph + o); return n; };

/** Zählt, was um die Kamera herum geschieht. Nur Sichtbares, damit der Klang nichts verrät. */
export function census(sim, look, shown) {
  const R = 10 + look.dist * 0.8, c = { civ: 0, army: 0, march: 0, ride: 0, city: 0, burn: 0, by: {}, deer: [], horses: [], folk: [], R }, near = (e) => clamp(1.15 - Math.hypot(e.x - look.x, e.z - look.z) / R);
  for (const u of sim.units) { const w = near(u); if (!w || !shown(u)) continue; const t = u.def.tags, civ = t.includes('civil'); if (civ) { c.civ += w; if (c.folk.length < 40) c.folk.push(u); } else c.army += w; if (u.def.mounted && c.horses.length < 30) c.horses.push(u); if (u.anim === 'walk') { if (u.def.mounted) c.ride += w; else if (!civ && !t.includes('guardian')) c.march += w; } if (u.type === 'wolf') (c.by.wolf ||= []).push(u); }
  for (const b of sim.buildings) { const w = near(b); if (!w || !shown(b) || b.def.wall) continue; if (b.done) { c.city += w; (c.by[b.type] ||= []).push(b); } if (b.brand) c.burn += w * (0.35 + b.brand.k); else if (b.hp < b.maxHp * 0.65 && b.done) c.burn += w * (1 - b.hp / b.maxHp); }
  for (const [id] of (sim.sb || sim.natur)?.fires || []) { const e = sim.ents.get(id); if (e) c.burn += near(e) * 0.4; } return c;
}

export class Soundscape {
  constructor(sound) { this.s = sound; this.t = this.g = 0; }
  enter(sim, view) { this.sim = sim; this.view = view; this.g = 0; this.t = 0; this.c = null; this.hour = null; this.s.hush(); view.scape = this; }
  /** Bäume, Wasser und Höhen in groben Feldern; ändert sich selten */
  survey() { const s = this.sim, tr = (this.tr = new Float32Array(G * G)), wa = (this.wa = new Float32Array(G * G)), hi = (this.hi = new Float32Array(G * G)); this.trees = []; for (const r of s.res) if (r.type === 'tree') { tr[((r.z / S) | 0) * G + ((r.x / S) | 0)]++; this.trees.push(r); } else if (r.type === 'deer' && !r.dead) (this.deer ||= []).push(r); for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) { let w = 0, h = 0; for (let q = 0; q < 9; q++) { const y = s.map.heightAt((x + 0.17 + (q % 3) * 0.33) * S, (z + 0.17 + ((q / 3) | 0) * 0.33) * S); w += y < -0.1; h += Math.max(0, y); } wa[z * G + x] = w / 9; hi[z * G + x] = h / 9; } }
  /** Gewichteter Anteil im Hörkreis und seine Richtung */
  area(f, look, R, ok = () => true) { let s = 0, w = 0, p = 0; const c = Math.cos(look.yaw), n = Math.sin(look.yaw); for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) { const dx = (x + 0.5) * S - look.x, dz = (z + 0.5) * S - look.z, k = Math.exp(-((dx * dx + dz * dz) / (R * R))); if (k < 0.02) continue; w += k; const v = f[z * G + x]; if (v && ok(x, z)) { s += v * k; p += v * k * (dx * c - dz * n); } } return { v: s / (w || 1), pan: s ? clamp(p / s / R, -0.6, 0.6) : 0 }; }
  frame(dt, speed = 1) {
    const { s, sim, view } = this; if (!sim || !s.c || s.c.state !== 'running') return; const look = view.look; if ((this.g -= dt) <= 0) { this.g = 5; this.deer = null; this.survey(); } if ((this.t -= dt) <= 0) { this.t = 0.35; this.mix(look); } this.spots(dt, look); this.weather(dt, look, speed);
  }
  mix(look) {
    const { s, sim } = this, sb = sim.sb || sim.natur, c = (this.c = census(sim, look, (e) => this.view.shown(e))), z = look.dist, near = clamp((62 - z) / 40), high = clamp((z - 30) / 90), R = c.R, w = sb?.weather || 'klar', season = sb ? Math.floor(sb.season) % 4 : sim.rules.land === 'winter' ? 3 : 1; this.day = sb ? daylight(sb.hour) : 1; this.warm = season === 3 || w === 'schnee' ? 0 : season === 1 ? 1 : 0.6; this.snow = season === 3 || w === 'schnee' ? 1 : 0; this.wetness = w === 'regen' ? 0.7 : w === 'gewitter' ? 1 : 0;
    const wood = this.area(this.tr, look, R), edge = (x, y) => x < 3 || y < 3 || x > G - 4 || y > G - 4, sea = this.area(this.wa, look, R * 1.2, edge), fresh = this.area(this.wa, look, R, (x, y) => !edge(x, y)), hill = this.area(this.hi, look, R).v, wind = sb ? sb.wind : 0.6, gale = w === 'gewitter' || (w === 'schnee' && wind > 1) ? 1 : 0; this.wood = wood.v; this.sea = sea.v; this.fresh = fresh.v;
    const lp = 14000 * Math.exp(-z / 75) + 700, B = (n, g, p = 0, f = lp) => s.bed(n, g, f, p), fade = 0.35 + 0.65 * near;
    B('wind', 0.05 + 0.05 * wind + 0.16 * high + 0.03 * clamp(hill - 1.5, 0, 2) + 0.05 * this.snow); B('storm', gale * 0.22 + 0.12 * clamp(wind - 1.4) + (w === 'schnee' ? 0.08 : 0));
    B('leaves', soft(wood.v * 0.35) * (0.1 + 0.1 * wind) * (this.snow ? 0.3 : 1) * fade, wood.pan); B('river', soft(fresh.v * 5) * 0.32 * fade, fresh.pan); B('waves', soft(sea.v * 3) * 0.4 * (0.5 + 0.5 * near), sea.pan);
    B('crickets', (1 - this.day) * this.warm * (1 - this.wetness) * 0.09 * near); B('hoppers', this.day * (this.warm === 1 ? 1 : 0) * (1 - this.wetness) * 0.028 * near * (1 - soft(sea.v * 4))); B('rain', this.wetness * 0.34); B('roof', this.wetness * soft(c.city * 0.4) * 0.16 * near);
    const awake = 0.25 + 0.75 * this.day, calm = 1 - clamp(s.fight); B('crowd', soft((c.civ + c.city * 0.8) / 16) * 0.3 * awake * calm * (0.4 + 0.6 * near)); B('market', (c.by.market ? 0.12 : 0) * soft(c.civ / 5) * awake * calm * near, 0); B('mill', c.by.mill ? 0.1 * near : 0); B('forge', c.by.foundry ? 0.11 * near : 0);
    B('fire', soft(c.burn * 0.9) * 0.45); B('march', soft(Math.max(0, c.march - 5) / 14) * 0.42 * (z < 26 ? 0.55 : 1)); B('gallop', soft(Math.max(0, c.ride - 2) / 8) * 0.45); B('battle', clamp(s.fight) * soft(c.army / 14) * 0.5);
  }
  /** Einzelne Laute an echten Orten: ein Vogel sitzt in einem Baum, der Hahn kräht auf dem Hof */
  spots(dt, look) {
    const c = this.c; if (!c || look.dist > 110) return; const s = this.s, z = clamp((90 - look.dist) / 50), day = this.day, dawn = this.sim.sb && this.sim.sb.hour > 5 && this.sim.sb.hour < 8.5 ? 1 : 0, calm = (1 - clamp(s.fight * 1.6)) * z, dry = 1 - this.wetness * 0.8, L = c.by, one = (t) => L[t] && pick(L[t]), home = one('house') || one('towncenter');
    const go = (rate, n, e, v = 1) => { if (e && Math.random() < rate * dt) s.at(n, e.x, e.z, v * (0.75 + Math.random() * 0.25)); }, around = (r = 0.8) => ({ x: look.x + (Math.random() - 0.5) * c.R * 2 * r, z: look.z + (Math.random() - 0.5) * c.R * 2 * r });
    let tree = null; for (let i = 0; i < 6 && !tree && this.trees.length; i++) { const t = pick(this.trees); if (Math.hypot(t.x - look.x, t.z - look.z) < c.R * 1.3) tree = t; } const w = soft(this.wood * 0.4), spring = this.snow ? 0.15 : 1;
    go((0.06 + 0.7 * w + 0.6 * dawn) * day * calm * dry * spring, 'bird', tree || (this.warm ? around() : null)); go(0.045 * w * day * calm * dry, 'pecker', tree); go(0.09 * w * (1 - day) * calm, 'owl', tree); go(0.05 * w * calm, 'creak', tree, 0.7); go(0.014 * (1 - day) * z, 'howl', { x: look.x + 45 * Math.sign(Math.random() - 0.5), z: look.z - 40 });
    go(0.45 * soft(this.sea * 4) * (0.15 + 0.85 * day) * calm, 'gull', around()); go(0.012 * day * calm * dry, 'eagle', around()); go(0.5 * soft(this.fresh * 4) * (1.2 - day) * this.warm * calm, 'frog', around(0.5)); go(0.05 * soft(this.fresh * 5) * calm, 'splash', around(0.4), 0.5);
    if (this.deer?.length) { const d = pick(this.deer); if (!d.dead && Math.hypot(d.x - look.x, d.z - look.z) < c.R && this.sim.visible(d.x, d.z)) go(0.06 * calm, 'deer', d); } go(0.35, 'growl', one('wolf'));
    const town = soft(c.city / 6), awake = 0.1 + 0.9 * day; go(0.2 * town * calm, 'dog', home, 0.8); go(0.4 * town * day * calm * dry, 'chicken', home); go((0.02 + 0.3 * dawn) * town * calm * awake, 'rooster', home); go(0.22 * town * awake * calm, 'door', home); go(0.12 * town * day * calm * dry, 'kids', home); go(0.5 * soft(c.civ / 7) * awake * calm, 'talk', c.folk.length && pick(c.folk));
    go(0.35 * awake * calm, 'hawker', one('market')); go(0.4 * awake * calm, 'coins', one('market')); go(0.3 * awake * calm, 'crate', one('market') || one('post')); go(0.12 * awake * calm, 'wheel', one('post') || one('market')); go(0.9 * awake * calm, 'anvil', one('foundry')); go(0.35 * awake * calm, 'order', one('barracks')); go(0.3 * awake * calm, 'clash', one('barracks'), 0.45); go(0.3 * calm, 'neigh', one('stable'), 0.8); go(0.4 * calm, 'hoof', one('stable')); go(0.16 * calm * day, 'sheep', one('mill')); go(0.09 * calm * day, 'cow', one('mill') || one('stable')); go(0.4 * day * calm, 'rustle', one('plantation') || one('mill')); go(0.5, 'flag', one('tower') || one('towncenter')); go(0.15, 'creak', one('tower'), 0.8);
    go(0.05 * soft(c.horses.length / 3), 'neigh', c.horses.length && pick(c.horses)); go(0.25 * soft(c.horses.length / 3), 'snort', c.horses.length && pick(c.horses)); go(0.6 * clamp(s.fight) * soft(c.army / 18), 'yell', around(0.4)); go(1.4 * soft(c.burn), 'crack', around(0.4), 0.6);
    const h = this.sim.sb && Math.floor(this.sim.sb.hour); if (h !== this.hour) { if (this.hour != null && h % 3 === 0 && h >= 6 && h <= 21 && L.towncenter) s.every('uhr', 20, () => s.at('bell', L.towncenter[0].x, L.towncenter[0].z)); this.hour = h; } else if (!this.sim.sb && Math.random() < dt / 200 && L.towncenter) s.every('uhr', 60, () => s.at('bell', L.towncenter[0].x, L.towncenter[0].z));
  }
  weather(dt, look) { if (this.wetness === 1 && Math.random() < dt * 0.07) this.s.at('thunder', look.x + (Math.random() - 0.5) * 160, look.z - 60 - Math.random() * 60, 0.5 + Math.random() * 0.5); }

  /** Je sichtbarer Einheit und Bild: Schritt, Hufschlag, Rad, Ladestock und Klinge im Takt der Animation */
  unit(u, t, x, z) {
    const s = this.s, d = this.view.look.dist; if (!s.c || d > 55) return; const def = u.def, seed = (u.id * 1.7) % 6.28;
    if (u.anim === 'walk') {
      const gun = def.tags.includes('artillery') || u.type === 'wagon'; if (gun) { const k = Math.floor(t * 1.4 + seed); if (u.sk !== k) { u.sk = k; s.at('wheel', x, z); s.at('hoof', x, z, 0.6); } return; } if (d > 37 && !def.mounted) return;
      const k = footfall(u.ph ?? t * 1.5 + seed, u.gang); if (u.sk === k) return; u.sk = k; const f = surface(this.sim, x, z, this.snow); if (def.mounted) s.at(f === 'water' ? 'step_water' : f === 'stone' || f === 'wood' ? 'hoof_hard' : 'hoof', x, z); else { s.at('step_' + f, x, z, def.tags.includes('heavy') ? 1.2 : 0.85); if (k % 2 && d < 26 && !def.tags.includes('civil')) s.at('gear', x, z); }
    } else if (u.anim === 'fire' && t > 1.05 && u.lk !== u.at) { u.lk = u.at; if (def.tags.includes('shooter') && u.type !== 'crossbow') s.at('ramrod', x, z); }
    else if (u.anim === 'melee' && u.lk !== u.at) { u.lk = u.at; s.at('swing', x, z); }
    else if (u.anim === 'gather') { const k = Math.floor((t * 3 + seed) / 6.283); if (u.sk !== k) { u.sk = k; const r = this.sim.ents.get(u.order?.id); s.at(r?.type === 'crate' ? 'crate' : 'rustle', x, z); } }
  }
  /** Einschlag einer Kugel je nach Material */
  impact(x, z) { const s = this.sim, id = s.occ[(z | 0) * N + (x | 0)], b = id > 0 && s.ents.get(id); if (b?.kind === 'building') { const st = this.stone(b); this.s.at(st ? 'hit_stone' : 'hit_wood', x, z); if (Math.random() < 0.12) this.s.at(st ? 'ricochet' : 'glass', x, z); } else if (b?.type === 'tree') this.s.at('hit_wood', x, z, 0.7); else this.s.at('hit_dirt', x, z); }
  stone(b) { const age = this.sim.players[b.owner]?.age ?? 2; return age >= (b.def.wall ? 2 : 3); }
}
