// Spielstände: vollständiger Zustand der Simulation als JSON. Karte und Belegung entstehen beim Laden neu.
import { N, NEUTRAL, BUILDINGS, RESOURCES } from './data.js';
import { Sim } from './sim.js';
import { defOf, mapData, reviveSandbox, landZurueck, rle, unrle } from './sandbox.js';

import { nachruesten, nachschub } from './wirtschaft.js';
import { belege, feldAnlegen } from './feld.js';
import { plaetzeLaden } from './beruf.js';
export const VERSION = 3; // 3: Waren, Fuhren und Ausbaustufen
const RESF = ['id', 'type', 'x', 'z', 'amount', 'max', 'res', 'k', 'w', 'lk', 'bis']; // k, w, lk, bis: Hiebe, Fallrichtung und Stand am gefällten Baum
const unit = ({ def, kind, rx, ry, rz, rd, oy, fuss, fxk, ...u }) => (u.inside ? { ...u, inside: u.inside.map(unit) } : u); // Schiffe tragen ihre Passagiere in inside
const loadUnit = (u) => ({ ...u, kind: 'unit', def: defOf(u), ...(u.inside && { inside: u.inside.map(loadUnit) }) });

export function snapshot(s) {
  return {
    v: VERSION, opts: s.opts, tick: s.tick, nextId: s.nextId, over: s.over, rand: s.rand.get(), mono: s.mono, rel: s.rel, truce: s.truce, offers: s.offers, hill: s.hill, sc: s.sc,
    players: s.players.map((p) => ({ ...p, techs: [...p.techs] })),
    units: s.units.map(unit), buildings: s.buildings.map(({ def, kind, inside, ...b }) => ({ ...b, inside: inside.map(unit) })),
    // Tausende Bäume: nur die Werte, nicht die Feldnamen
    res: s.res.map((r) => (r.type === 'deer' ? { ...r } : RESF.map((k) => r[k]))),
    treasures: s.treasures, projectiles: s.projectiles, shipments: s.shipments, respawn: s.respawn, fuhren: s.fuhren, plaetze: [...s.plaetze].map(([id, L]) => [id, [...L]]),
    explored: Array.from(s.explored, (x) => (x ? 1 : 0)).join('').replace(/0+|1+/g, (r) => (r[0] === '1' ? 'x' : 'o') + r.length),
    netzV: s.netzV, ...(s.weg.some((k) => k) && { weg: rle(s.weg) }), ais: s.ais.map((a) => a && a.save()), ...(s.sb && { sb: structuredClone(s.sb), map: mapData(s) }),
    ...(s.natur && { natur: structuredClone(s.natur), wetter: [s.pace, s.farm], map: mapData(s) }),
  };
}

/** Fassung 1 kannte nur zwei Spieler; Neutrale trugen dort die Nummer 2. */
function upgrade(d) {
  const up = (l) => l.forEach((e) => { if (e.owner === 2) e.owner = NEUTRAL; });
  up(d.units); up(d.treasures); up(d.res.filter((r) => !Array.isArray(r))); d.projectiles.forEach((p) => { if (p.o === 2) p.o = NEUTRAL; }); d.v = 2; return d;
}
export function restore(d) {
  if (d?.v === 1) d = upgrade(structuredClone(d));
  if (d?.v === 2) { d = nachruesten(structuredClone(d)); d.v = VERSION; }
  if (d?.v !== VERSION) throw new Error('Dieser Spielstand stammt aus einer anderen Fassung des Spiels.');
  d = structuredClone(d); nachschub(d);
  const s = new Sim(d.opts, true);
  Object.assign(s, { tick: d.tick, nextId: d.nextId, over: d.over, mono: d.mono, shipments: d.shipments, respawn: d.respawn, fuhren: d.fuhren, ...(d.rel && { rel: d.rel, truce: d.truce, offers: d.offers, hill: d.hill, sc: d.sc }), projectiles: d.projectiles, treasures: d.treasures });
  s.rand.set(d.rand);
  d.players.forEach((p, i) => Object.assign(s.players[i], p, { techs: new Set(p.techs) }));
  s.rehe = null; s.res = d.res.map((r) => { const e = Array.isArray(r) ? Object.fromEntries(RESF.map((k, i) => [k, r[i] ?? undefined])) : r; return { ...e, kind: 'res', owner: NEUTRAL, r: RESOURCES[e.type].r, dead: !!e.dead, px: e.px ?? e.x, pz: e.pz ?? e.z, dir: e.dir ?? (e.x * 7 + e.z * 3) % 6.28 }; });
  if (d.sb) reviveSandbox(s, d);
  if (d.natur) { s.natur = d.natur; [s.pace, s.farm] = d.wetter; landZurueck(s, d.map); }
  s.units = d.units.map(loadUnit);
  s.buildings = d.buildings.map((b) => ({ ...b, kind: 'building', def: BUILDINGS[b.type], inside: b.inside.map(loadUnit) }));
  s.ents = new Map(); for (const l of [s.res, s.treasures, s.units, s.buildings]) for (const e of l) s.ents.set(e.id, e);
  s.occ.fill(0); s.path.gate.fill(0); s.path.gang.fill(0); s.path.fuss.fill(0); s.path.auf.fill(0); s.masks(); if (s.hill) s.block(s.hill.x, s.hill.z, 3, -1);
  for (const r of s.res) if (r.type === 'mine') s.block(r.x, r.z, 2, r.id); else if (r.type !== 'deer' && r.type !== 'crate') s.occ[(r.z | 0) * N + (r.x | 0)] = r.id;
  for (const b of s.buildings) if (b.cells) s.setCells(b, b.id); else s.block(b.x, b.z, b.size, b.id);
  for (const b of s.buildings) if (b.feld) belege(s, b, b.id); for (const b of s.buildings) if (b.def.feld && !b.feld) feldAnlegen(s, b); // ältere Stände hatten noch kein Feld
  plaetzeLaden(s, d.plaetze); let i = 0; for (const m of d.explored.matchAll(/([xo])(\d+)/g)) { const n = +m[2]; if (m[1] === 'x') s.explored.fill(1, i, i + n); else s.explored.fill(0, i, i + n); i += n; }
  d.ais.forEach((a, k) => a && s.ais[k].load(a));
  if (d.weg) s.weg.set(unrle(d.weg)); s.netzV = d.netzV ?? 1;
  s.events.length = 0; s.rebuildHash(); s.updateVision();
  return s;
}
