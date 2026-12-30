// Deterministische Spielsimulation ohne Bezug zur Darstellung.
// Spieler und KI greifen nur über cmd() ein; dadurch ist die Befehlsfolge serialisierbar.
import { verdirbt } from './wild.js';
import { machtPlatz } from './platzmachen.js';
import * as Mh from './mathe.js';
import { COLORS, N, DT, RES, UNITS, BUILDINGS, RESOURCES, TECHS, CARDS, AGES, POLITICIANS, CIVS, LEVELS, NEUTRAL, MAX_POP, SHIP_TIME, GATE_COST, GARRISON, POST_RATE, MONO, HEAL, canHide } from './data.js';
import { generateMap, rng } from './map.js';
import { PathFinder } from './path.js';
import { AI } from './ai.js';
import { BASE, MODES, STARTS, PACKS, MILESTONES, TRUCE, packCost } from './modes.js';
import { neuesKonto, wirtTick, betrieb, stufe, zug, hatWaren, zahlWaren, preisVon, baubar, mitStufe, ausbauStart, ausbauSchritt, lagerVerlust, handle } from './wirtschaft.js';
import { sollBefehl } from './lager.js';
import { regelBefehl, werkBefehl, zaehle } from './arbeit.js';
import { ruestplan, sperre, einberufen, abbrechen, entlassen } from './ruestung.js';
import { WAREN } from './bau.js';
import { feldArbeit, feldTick, feldPlan, feldAnlegen, feldBestellt, belege, ablegen, genug, fruechte } from './feld.js';
import { wundSchritt } from './unfall.js';
import { hatPlaetze, istVoll, berufsArbeit, hinaus, zugang } from './beruf.js';
import { sorte, verlust, stadtBefehl } from './buerger.js';
import { gilt } from './schalter.js';
import { ereignisBefehl, laeuft } from './ereignis.js';
import { fahrwasser, raster, kaiFinden, segle, routeSchritt, routeBefehl, seeTick, versenkt, heuert, erstesSchiff, zaehltSee } from './see.js';
import { einschiffen, ausschiffen, bordSchritt, ladeSchritt, landeSchritt, mitgerissen, land, getrennt, anDenStrand } from './landung.js';
import { STRASSE, wegArt, strasseBauen, strassenPlan, unterbau, neuesNetz } from './strasse.js';
import { versetzen, planen, planWeg, planBau, planTick } from './planung.js';
import { SCENARIOS } from './scenarios.js';
import { istTor, ZIEHBAR, gangFelder, stuerze, hoehe, reichweite, deckung, oben, aufMauer, burgBefehl, erhoehe } from './burg.js';
import { initNatur, naturTick } from './natur.js';
import { initSandbox, sandboxTick, sandboxCmd, chronicle, modHp, isOn } from './sandbox.js';

export const F = N / 2; // Auflösung des Kriegsnebels
const CELL = 4, HN = N / CELL;

export class Sim {
  constructor({ seed = 7, civs = ['albion', 'nordmark'], level = 'normal', ai = [false, true], start, mode = 'supremacy', rules = {}, teams, names = [], farben = null, scenario = null, mapN, mp } = {}, revive = false) {
    start ??= MODES[mode].start; const n = civs.length; teams ||= civs.map((_, i) => i);
    this.opts = { seed, civs, level, ai, start, mode, rules, teams, names, scenario, ...(farben && { farben }), ...(mapN && { mapN }), ...(mp && { mp: true }) }; this.me = 0; // me: aus wessen Sicht gezeichnet wird; die Spielregeln fragen nie danach
    this.rules = { ...BASE, ...MODES[mode].rules, ...rules }; const rule = this.rules; this.mono = null; rule.popStart += Math.max(0, rule.siedler - 6) + rule.truppen; // zusätzliche Leute bringen ihren Wohnraum mit
    this.seed = seed; this.rand = rng(seed * 31 + 7);
    this.map = generateMap(seed, { n: Math.max(mapN || n, ...(rule.orte || []).map((o) => o + 1)), hill: !!rule.hill, plain: rule.map === 'plain', flat: rule.map === 'flat', land: rule.land, groesse: rule.groesse, hirsche: rule.hirsche, woelfe: rule.woelfe });
    this.occ = new Int32Array(N * N); this.acker = new Int32Array(N * N); // Felder: begehbar, aber nicht bebaubar
    this.path = new PathFinder(this.map.terrain, this.occ); this.weg = this.path.weg = new Uint8Array(N * N); this.netzV = 0; // Straßen und der Stand aller Wege
    this.tick = 0; this.nextId = 1; this.over = null;
    this.ents = new Map(); this.plaetze = new Map(); this.units = []; this.buildings = []; this.res = []; this.treasures = []; this.projectiles = [];
    this.hash = Array.from({ length: HN * HN }, () => []); this.voll = []; this.rehe = null; // rehe: das Wild aus res, nach jeder Änderung neu gesucht
    this.events = []; this.shipments = []; this.respawn = [];
    this.vis = new Uint8Array(F * F); this.explored = new Uint8Array(F * F);
    this.players = civs.map((c, id) => this.newPlayer(id, c, names[id], teams[id]));
    // Beziehungen: Bündnisse und Schonfristen als n × n-Felder
    this.rel = Array(n * n).fill(false); this.truce = Array(n * n).fill(rule.treaty * 1200); this.offers = {}; this.sc = null;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) this.rel[a * n + b] = a !== b && teams[a] === teams[b];
    this.masks(); this.hill = rule.hill ? { x: N / 2 + 0.5, z: N / 2 + 0.5, r: 7, p: null, by: null, t: 0, left: civs.map(() => rule.hill * 60) } : null;
    if (this.hill) this.block(this.hill.x, this.hill.z, 3, -1);
    this.sites = this.map.sites; this.siteCell = new Uint8Array(N * N);
    for (const q of this.sites) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) this.siteCell[((q.z + b) | 0) * N + ((q.x + a) | 0)] = 1;
    for (const r of this.map.res) this.addRes(r.type, r.x, r.z);
    for (const t of this.map.treasures) {
      const e = { id: this.nextId++, kind: 'treasure', type: 'treasure', owner: NEUTRAL, x: t.x, z: t.z, r: 0.5, res: t.kind, amt: t.amt, guards: [] };
      this.ents.set(e.id, e); this.treasures.push(e);
      for (let i = 0; i < t.g; i++) {
        const u = this.addUnit(t.who, NEUTRAL, t.x + Mh.cos(i * 2.1) * 1.8, t.z + Mh.sin(i * 2.1) * 1.8);
        u.home = [u.x, u.z]; e.guards.push(u.id);
      }
    }
    for (const t of this.map.rudel || []) for (let i = 0; i < t.g; i++) { const u = this.addUnit('wolf', NEUTRAL, t.x + Mh.cos(i * 1.3) * 1.6, t.z + Mh.sin(i * 1.3) * 1.6); u.home = [u.x, u.z]; }
    for (const p of this.players) {
      if (farben) p.color = COLORS[farben[p.id]] || COLORS[p.id];
      for (const r of RES) p.gather[r] *= rule.gather * (p.id === 0 ? rule.handicap : 1);
      if (rule.bare[p.id]) continue;
      const b = this.map.bases[rule.orte ? rule.orte[p.id] : p.id];
      this.addBuilding('towncenter', p.id, b.x + 0.5, b.z + 0.5, true);
      const s = rule.orte ? (b.z > N / 2 ? 1 : -1) : p.id ? -1 : 1;
      for (let i = 0; i < rule.siedler; i++) this.addUnit('settler', p.id, b.x - 3 + (i % 6) * 1.2, b.z + s * (4 + ((i / 6) | 0) * 1.1));
      for (let i = 0; i < rule.truppen; i++) this.addUnit(i % 5 < 3 ? 'pikeman' : 'crossbow', p.id, b.x - 4 + (i % 10) * 0.9, b.z - s * (4 + ((i / 10) | 0) * 1.1));
      this.addUnit('explorer', p.id, b.x + 4, b.z + s * 5);
      if (rule.win === 'regent') this.addUnit('regent', p.id, b.x - 4, b.z + s * 5);
      for (let i = 0; i < rule.wagons; i++) this.addUnit('wagon', p.id, b.x - 3 + i * 3, b.z + s * 7);
    }
    this.ais = ai.map((on, i) => (on ? new AI(this, i, LEVELS[level]) : null));
    this.level = LEVELS[level];
    this.ais.forEach((a, i) => { if (a) for (const r of RES) this.players[i].gather[r] *= this.level.gather; });
    this.fuhren = []; this.sb = this.natur = null; if (rule.sandbox) initSandbox(this, revive); else if (!scenario) initNatur(this);
    if (scenario) { this.sc = { id: scenario, goals: {}, fired: {}, v: {}, marks: [] }; SCENARIOS[scenario].setup(this, this.sc.v); }
    this.rebuildHash(); this.updateVision();
  }

  newPlayer(id, civ, name = '', team = id) {
    const rule = this.rules, st = STARTS[this.opts.start];
    return {
      id, civ, name: name || '', team, out: false, age: rule.startAge, food: st.food, wood: st.wood, coin: st.coin, xp: 0, ships: rule.ships ? st.ships : 0, shipsGot: 0,
      w: neuesKonto(), pop: 0, popCap: rule.popStart, packs: {}, miles: 0, techs: new Set(), used: {}, tier: 0, aging: false,
      gather: { food: 1, wood: 1, coin: 1, ...CIVS[civ].gather }, hp: 1, dmg: 1, bhp: 1, train: 1,
      rate: { food: 1, wood: 1 }, // Tauschkurse
      stats: { gathered: 0, kills: 0, lost: 0, razed: 0, trained: 0, treasures: 0, civil: 0, line: [] },
    };
  }

  // ---------- Beziehungen ----------
  masks() { const n = this.players.length; this.path.masks = this.players.map((_, a) => this.players.reduce((m, _q, b) => (a === b || this.rel[a * n + b] ? m | (1 << (b + 1)) : m), 0)); }
  /** Gehört b zur selben Seite wie a? */
  friend(a, b) { return a === b || !!this.rel[a * this.players.length + b]; }
  /** Dürfen a und b einander jetzt angreifen? Neutrale Wächter sind immer Feinde. */
  hostile(a, b) { if (a === b) return false; if (a === NEUTRAL || b === NEUTRAL) return true; const i = a * this.players.length + b; return !this.rel[i] && this.tick >= this.truce[i]; }
  /** Feindlicher Mitspieler, unabhängig von einer laufenden Schonfrist */
  foe(a, b) { return b !== NEUTRAL && !this.friend(a, b); }
  setAlly(a, b, on) { const n = this.players.length; this.rel[a * n + b] = this.rel[b * n + a] = on; this.masks(); }
  ally(a) { return this.players.find((q) => q.id !== a && !q.out && this.friend(a, q.id)); }
  /** Fremdes Gebiet, das wegen Vertrag oder Schonfrist nicht betreten werden darf */
  closed(pid, x, z) { if (this.sb) return false; const n = this.players.length; return this.buildings.some((b) => b.type === 'towncenter' && this.foe(pid, b.owner) && this.truce[pid * n + b.owner] > this.tick && Mh.hypot(b.x - x, b.z - z) < 34); }
  deny(p, text) { this.emit('deny', { p, text }); return false; }
  nextAge(p) { return p.age < this.rules.endAge ? AGES[p.age + 1] : null; }

  // ---------- Hilfen ----------
  emit(e, d) { if (this.sb) chronicle(this, e, d); if (this.events.length < 4000) this.events.push({ e, ...d }); }
  get(id) { return this.ents.get(id); }
  h(x, z) { const y = this.map.heightAt(x, z), d = this.map.deck; return d && d[(z | 0) * N + (x | 0)] ? Math.max(y, 0.42) : y; }
  /** Darf p etwas aus Zeitalter a schon nutzen? */
  aged(p, a) { return p.age >= a || (!!this.sb && isOn(this.sb.unlock, p.id)); }
  gratis(p) { return !!this.sb && isOn(this.sb.free, p.id); }
  /** Abstand zwischen Einheit und Rand des Ziels */
  gap(u, t) {
    if (t.cells) return Math.max(0, Math.min(...t.cells.map(([x, z]) => Mh.hypot(Math.max(0, Math.abs(u.x - x) - 0.5), Math.max(0, Math.abs(u.z - z) - 0.5)))) - 0.3);
    if (t.kind === 'building') {
      const s = t.size / 2;
      return Math.max(0, Mh.hypot(Math.max(0, Math.abs(u.x - t.x) - s), Math.max(0, Math.abs(u.z - t.z) - s)) - 0.3);
    }
    return Math.max(0, Mh.hypot(u.x - t.x, u.z - t.z) - (t.r || 0.35) - 0.35);
  }
  cost(p, type) {
    const d = UNITS[type] || BUILDINGS[type], k = (CIVS[p.civ].cost?.[type] || 1) * (UNITS[type] && !d.tags.includes('civil') ? this.rules.milCost : 1), c = {};
    for (const r of RES) if (d.cost[r]) c[r] = Math.round(d.cost[r] * k);
    return c;
  }
  /** Baustoffe aus dem Lager: im Sandkasten abschaltbar */
  ohneWaren(p) { return this.gratis(p) || !gilt(this, 'baustoffe'); }
  waren(w) { return gilt(this, 'baustoffe') ? w : undefined; }
  can(p, c) { return this.gratis(p) || RES.every((r) => p[r] >= (c[r] || 0)); }
  pay(p, c, k = 1) { if (this.gratis(p)) return; for (const r of RES) if (c[r]) p[r] -= c[r] * k; }
  isEnemy(a, b) { return b.kind !== 'res' && b.kind !== 'treasure' && this.hostile(a.owner, b.owner); }
  maxHp(type, p) {
    const d = UNITS[type]; let h = d.hp;
    if (!p) return h;
    const c = CIVS[p.civ].hp || {};
    for (const t of d.tags) if (c[t]) h *= c[t];
    return Math.round(d.tags.includes('civil') ? h : h * p.hp);
  }

  // ---------- Objekte ----------
  addUnit(type, owner, x, z) {
    const d = UNITS[type], f = (d.see ? fahrwasser(this).nearestFree(x, z, 40) : this.path.nearestFree(x, z)) || [x, z], hp = this.maxHp(type, this.players[owner]);
    const u = {
      id: this.nextId++, kind: 'unit', type, owner, x: f[0], z: f[1], px: f[0], pz: f[1], dir: 0, hp, maxHp: hp, def: d,
      r: d.see ? 1.3 : d.tags.includes('artillery') ? 0.7 : d.mounted ? 0.5 : 0.32, order: null, queue: [], path: null, pi: 0, key: '', cd: 0, anim: 'idle', at: this.tick,
      eng: 0, stuck: 0, repath: 0, snare: 0, deploy: 0, stance: 'aggressive', moving: false, last: null,
    };
    this.ents.set(u.id, u); this.units.push(u);
    const p = this.players[owner];
    if (p) p.pop += d.pop;
    return u;
  }
  addRes(type, x, z, amount, res) {
    const d = RESOURCES[type];
    const e = { id: this.nextId++, kind: 'res', type, owner: NEUTRAL, x, z, r: d.r, amount: amount ?? d.amount, res: res || d.res, max: amount ?? d.amount, dead: false, px: x, pz: z, dir: (x * 7 + z * 3) % 6.28 };
    this.ents.set(e.id, e); this.res.push(e); this.rehe = null;
    if (type === 'mine') this.block(x, z, 2, e.id);
    else if (type !== 'deer' && type !== 'crate') this.occ[(z | 0) * N + (x | 0)] = e.id;
    this.emit('res+', { id: e.id });
    return e;
  }
  block(x, z, s, id) {
    neuesNetz(this);
    const x0 = Math.round(x - s / 2), z0 = Math.round(z - s / 2);
    for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) this.occ[(z0 + b) * N + x0 + a] = id;
  }
  snap(type, x, z) {
    if (type === 'post') { const q = this.sites.find((o) => Mh.hypot(o.x - x, o.z - z) < 5); if (q) return [q.x, q.z]; }
    const o = BUILDINGS[type].size % 2 ? 0.5 : 0;
    return [Math.round(x - o) + o, Math.round(z - o) + o];
  }
  canPlace(type, x, z, margin = 0) {
    const post = type === 'post'; if (post && !this.sites.some((q) => q.x === x && q.z === z)) return false;
    const s = BUILDINGS[type].size, x0 = Math.round(x - s / 2), z0 = Math.round(z - s / 2);
    let lo = 99, hi = -99;
    for (let b = -margin; b < s + margin; b++) for (let a = -margin; a < s + margin; a++) {
      const cx = x0 + a, cz = z0 + b;
      if (cx < 2 || cz < 2 || cx > N - 3 || cz > N - 3 || this.map.terrain[cz * N + cx] || this.occ[cz * N + cx] || (!post && this.siteCell[cz * N + cx]) || (this.acker[cz * N + cx] && !BUILDINGS[type].wall)) return false;
      const h = this.h(cx + 0.5, cz + 0.5); lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    return lo > 0.15 && hi - lo < 1.3 && (!BUILDINGS[type].kueste || !!kaiFinden(this, type, x, z)) && (!BUILDINGS[type].feld || genug(type, feldPlan(this, type, x, z)));
  }
  capOf(b) { return (b.def.pop || 0) + (stufe(b).pop || 0); }
  addCap(p, n) { if (n) p.popCap = Math.min(this.sb?.noPop ? 9999 : MAX_POP, p.popCap + n); }
  addBuilding(type, owner, x, z, done = false, cells = null, axis = null, rot = 0) {
    const d = BUILDINGS[type], p = this.players[owner], maxHp = Math.round(d.hp * p.bhp);
    const b = {
      id: this.nextId++, kind: 'building', type, owner, x, z, size: d.size, def: d, maxHp, hp: done ? maxHp : maxHp * 0.1,
      prog: done ? 1 : 0, done, queue: [], rally: null, inside: [], cd: 0, workers: 0, builders: 0,
    };
    let y = -9;
    for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) y = Math.max(y, this.h(x + (a * d.size) / 2, z + (c * d.size) / 2));
    b.y = y;
    if (mitStufe(type) !== undefined) b.st = mitStufe(type);
    if (type === 'house') b.look = 1 + this.buildings.reduce((m, o) => (o.owner === owner && o.look > m ? o.look : m), 0); // Nummer fürs Aussehen
    this.ents.set(b.id, b); this.buildings.push(b);
    if (d.wall) { b.cells = cells || [[x, z]]; b.axis = axis; if (d.gang && b.cells.length > 1) b.y = Math.max(...b.cells.map(([p, q]) => this.h(p, q))); if (d.grab) for (const [p, q] of b.cells) unterbau(this, p, q, 1); this.setCells(b, b.id); } else { unterbau(this, x, z, d.size); this.block(x, z, d.size, b.id); }
    if (d.kueste) { b.kai = kaiFinden(this, type, x, z, b.id); rot = b.kai?.rot || 0; }
    if (rot) b.rot = rot & 3; if (d.feld) feldAnlegen(this, b);
    if (done) this.addCap(p, this.capOf(b));
    this.emit('building+', { id: b.id });
    return b;
  }
  setCells(b, id) { neuesNetz(this); for (const [x, z] of b.cells) { const i = (z | 0) * N + (x | 0); this.occ[i] = id; this.path.gate[i] = id && istTor(b) && !b.locked ? b.owner + 1 : 0; } gangFelder(this, b, !!id); }
  /** Eigenes Mauerstück auf einem Feld; mit grab ein Stück des Burggrabens. Beide verbinden sich nur unter sich. */
  wallAt(x, z, owner, grab = false) { const b = this.ents.get(this.occ[(z | 0) * N + (x | 0)]); return b && b.cells && b.owner === owner && !!b.def.grab === grab ? b : null; }
  /** Rastet auf ein nahes eigenes Mauerstück ein, damit Linien lückenlos anschließen. */
  snapWall(x, z, owner, grab = false) {
    let best = null, bd = 1.3;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const cx = (x | 0) + a + 0.5, cz = (z | 0) + b + 0.5, d = Mh.hypot(cx - x, cz - z); if (d < bd && this.wallAt(cx, cz, owner, grab)) { bd = d; best = [cx, cz]; } }
    return best || [(x | 0) + 0.5, (z | 0) + 0.5];
  }
  /** Mauerverlauf: erst gerade, dann diagonal. So bleiben lange Geraden für Tore. */
  wallPlan(owner, x0, z0, x1, z1, type = 'wall') {
    const grab = !!BUILDINGS[type].grab; let [x, z] = this.snapWall(x0, z0, owner, grab), [tx, tz] = this.snapWall(x1, z1, owner, grab);
    if (x === tx && z === tz) { x = (x0 | 0) + 0.5; z = (z0 | 0) + 0.5; tx = (x1 | 0) + 0.5; tz = (z1 | 0) + 0.5; } // sonst ließe sich eine Lücke von einem Feld nie schließen
    const p = this.players[owner], price = this.cost(p, type).wood, st = this.waren(BUILDINGS[type].waren)?.stone || 0, out = []; let left = this.gratis(p) ? N * 2 : Math.min(Math.floor(p.wood / price), st ? Math.floor((p.w.lager.stone || 0) / st) : N * 2), n = 0;
    for (let i = 0; i <= N * 2; i++) {
      if (!this.wallAt(x, z, owner, grab)) {
        let foe = false; this.near(x, z, 1.2, (u) => { if (u.owner !== owner && Math.abs(u.x - x) < 0.8 && Math.abs(u.z - z) < 0.8) foe = true; });
        const place = this.canPlace(type, x, z) && !foe, ok = place && left > 0; if (ok) { left--; n++; } out.push({ x, z, ok, place });
      }
      const dx = tx - x, dz = tz - z, ax = Math.abs(dx), az = Math.abs(dz); if (!ax && !az) break;
      if (ax >= az) x += Math.sign(dx); if (grab ? az > ax : az >= ax) z += Math.sign(dz); // ein Graben läuft schräg als Treppe, damit das Wasser verbunden bleibt
    }
    return { cells: out, n, wood: n * price, stone: n * st };
  }
  /** Drei fertige Mauerstücke in einer Geraden, deren Mitte b ist. */
  gateSpan(b) {
    if (!b || !ZIEHBAR[b.type] || !b.done) return null;
    for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = [-1, 0, 1].map((k) => this.wallAt(b.x + dx * k, b.z + dz * k, b.owner, !!b.def.grab)); if (l.every((w) => w && w.type === b.type && w.done)) return { walls: l, axis: [dx, dz] }; }
    return null;
  }
  strassenPlan(owner, art, x0, z0, x1, z1) { return strassenPlan(this, this.players[owner], art, x0, z0, x1, z1); }
  removeEnt(e, list) {
    this.ents.delete(e.id);
    const i = list.indexOf(e); if (i >= 0) list.splice(i, 1);
  }
  removeRes(e) {
    this.rehe = null;
    if (e.type === 'mine') this.block(e.x, e.z, 2, 0);
    else if (this.occ[(e.z | 0) * N + (e.x | 0)] === e.id) this.occ[(e.z | 0) * N + (e.x | 0)] = 0;
    this.removeEnt(e, this.res); this.emit('res-', { id: e.id, type: e.type, x: e.x, z: e.z, ...(e.dead && { dir: e.dir }) });
  }

  // ---------- Befehle ----------
  mine(p, ids, f) { return (ids || []).map((i) => this.ents.get(i)).filter((u) => u && u.kind === 'unit' && u.owner === p && (!f || f(u))); }
  give(u, o, q) {
    if (u.fern) return; // auf hoher See, außerhalb der Karte
    if (q && u.order) { u.queue.push(o); return; }
    u.queue = []; u.post = null; u.resume = null; this.setOrder(u, o);
  }
  setOrder(u, o) { if (u.fern) return; u.order = o; u.path = null; u.key = ''; u.eng = 0; u.stuck = 0; u.tries = 0; }
  // ---------- Einquartierung ----------
  room(b) { return (b.def.hold || 0) - b.inside.length; }
  sendIn(u, b, q) {
    const old = u.resume || (u.order && ['gather', 'build'].includes(u.order.t) ? { ...u.order, on: false } : null);
    this.give(u, { t: 'garrison', id: b.id }, q); if (!q) u.resume = old;
  }
  enter(u, b) { this.ents.delete(u.id); this.units.splice(this.units.indexOf(u), 1); u.eng = 0; u.path = null; (b.inside ||= []).push(u); this.emit('enter', { id: u.id }); }
  /** Lässt die Besatzung hinaus; Siedler nehmen ihre frühere Arbeit wieder auf. */
  leave(b, civilOnly = false) {
    const out = b.inside.filter((u) => !civilOnly || u.type === 'settler'), p = this.players[b.owner]; b.inside = b.inside.filter((u) => !out.includes(u)); this.path.who = b.owner;
    out.forEach((u, i) => {
      const a = (b.owner ? Math.PI : 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35, d = b.size * 0.72 + 0.5, f = this.path.nearestFree(b.x + Mh.sin(a) * d, b.z + Mh.cos(a) * d) || [b.x, b.z];
      u.x = u.px = f[0]; u.z = u.pz = f[1]; u.dir = a; u.rd = a; u.rx = u.rz = undefined; const m = this.maxHp(u.type, p) * modHp(u); u.hp *= m / u.maxHp; u.maxHp = m; // Aufrüstungen nachholen
      this.ents.set(u.id, u); this.units.push(u); this.setAnim(u, 'idle'); this.goBack(u);
    });
    return out.length;
  }
  goBack(u) {
    const r = u.resume; u.resume = null; u.queue = []; const n = !r && u.last && this.nearestRes(u.x, u.z, u.last.res, 40, null, 0, u.owner);
    this.setOrder(u, r || (n ? { t: 'gather', id: n.id } : null));
  }
  next(u) { this.setOrder(u, u.queue.shift() || null); }

  cmd(pid, c) {
    const p = this.players[pid];
    if (this.over || !p) return false;
    if (c.c === 'sb') return this.sb && pid === 0 ? sandboxCmd(this, c) : false;
    this.path.who = pid;
    const b = c.b && this.ents.get(c.b), t = c.t && this.ents.get(c.t);
    switch (c.c) {
      case 'smart': {
        const us = this.mine(pid, c.ids);
        const volle = us.filter((u) => u.inside?.length); // beladene Transportschiffe: Klick an Land heißt ausschiffen
        if (volle.length && (!t || t.owner !== pid || t.kind === 'building') && land(this, c.x, c.z)) { const am = !!t && t.owner !== undefined && t.kind !== 'res' && this.hostile(pid, t.owner); for (const u of volle) ausschiffen(this, u, c.x, c.z, am); const r = us.filter((u) => !volle.includes(u)); return !r.length || this.cmd(pid, { ...c, ids: r.map((u) => u.id) }); }
        if (t?.owner === pid && t.def?.traegt) { const n = einschiffen(this, t, us, c.q); const r = us.filter((u) => u.def.see && u !== t); if (r.length) this.cmd(pid, { c: 'move', ids: r.map((u) => u.id), x: c.x, z: c.z, q: c.q }); return n > 0 || r.length > 0 || this.deny(pid, 'Das Transportschiff hat keinen Platz oder kommt hier nicht an den Strand.'); }
        if (!t) return this.cmd(pid, { ...c, c: 'move' });
        if (t.owner === pid && t.def?.hafen && t.done) for (const u of us) if (u.def.laden && zaehltSee(this)) heuert(this, p, u); // zurück auf die Route
        const settlers = us.filter((u) => u.type === 'settler'), rest = us.filter((u) => u.type !== 'settler');
        const mv = (list) => list.length && this.cmd(pid, { c: 'move', ids: list.map((u) => u.id), x: c.x, z: c.z, q: c.q });
        if (t.kind === 'res') { settlers.forEach((u) => this.give(u, { t: 'gather', id: t.id }, c.q)); mv(rest); }
        else if (t.kind === 'treasure') { us.forEach((u) => u.type === 'explorer' ? this.give(u, { t: 'treasure', id: t.id }, c.q) : mv([u])); }
        else if (t.owner !== pid && this.friend(pid, t.owner)) { if (t.done && t.def.gang === 1) this.cmd(pid, { c: 'move', ids: c.ids, x: t.x, z: t.z, o: 1, q: c.q }); else mv(us); }
        else if (t.owner === pid) {
          if (t.kind === 'building') {
            const o = !t.done || t.hp < t.maxHp || t.umbau || t.brand ? { t: 'build', id: t.id } : t.def.gather || t.def.jobs ? { t: 'gather', id: t.id } : null;
            if (!o && t.def.hold && t.done) { this.cmd(pid, { c: 'garrison', ids: us.map((u) => u.id), t: t.id, q: c.q }); mv(us.filter((u) => !canHide(u.def))); return true; }
            const hoch = (l) => (t.done && t.def.gang === 1 ? l.length && this.cmd(pid, { c: 'move', ids: l.map((u) => u.id), x: t.x, z: t.z, o: 1, q: c.q }) : mv(l));
            if (o) settlers.forEach((u) => this.give(u, o, c.q)); else hoch(settlers); hoch(rest); return true;
          } else mv(settlers);
          mv(rest);
        } else if (!this.hostile(pid, t.owner)) return this.deny(pid, 'Es herrscht Waffenstillstand.');
        else { const arm = (u) => u.def.r || u.def.m || u.def.s; us.filter(arm).forEach((u) => this.give(u, { t: 'attack', id: t.id }, c.q)); mv(us.filter((u) => !arm(u))); }
        return true;
      }
      case 'move': case 'amove': case 'patrol': if (this.closed(pid, c.x, c.z)) return this.deny(pid, 'Während des Waffenstillstands ist fremdes Gebiet gesperrt.'); this.formation(this.mine(pid, c.ids), c); return true;
      case 'stop': this.mine(pid, c.ids).forEach((u) => { u.queue = []; this.setOrder(u, null); }); return true;
      case 'stance': this.mine(pid, c.ids).forEach((u) => { u.stance = c.s; }); return true;
      case 'gather': this.mine(pid, c.ids).forEach((u) => this.give(u, { t: 'gather', id: c.t }, c.q)); return true;
      case 'post': if (!b || b.owner !== pid || !b.def.post || !POST_RATE[c.res]) return false; b.give = c.res; return true;
      case 'attack': if (!t || !this.isEnemy({ owner: pid }, t)) return false; this.mine(pid, c.ids).forEach((u) => this.give(u, { t: 'attack', id: c.t }, c.q)); return true;
      case 'build': {
        const d = BUILDINGS[c.type]; if (!d || d.wall) return false;
        const wagon = this.mine(pid, c.ids, (u) => u.type === 'wagon' && u.order?.t !== 'build')[0]; if (wagon && c.type === 'towncenter') return false;
        const cost = wagon ? {} : this.cost(p, c.type), [x, z] = this.snap(c.type, c.x, c.z);
        if (this.closed(pid, x, z)) return this.deny(pid, 'Während des Waffenstillstands ist fremdes Gebiet gesperrt.');
        const us = wagon ? [wagon] : this.mine(pid, c.ids, (u) => u.type === 'settler');
        if (!us.length || !this.aged(p, d.age) || !this.can(p, cost) || !this.canPlace(c.type, x, z) || !baubar(this, p, c.type) || (!wagon && !this.ohneWaren(p) && !hatWaren(p, d.waren))) return false;
        if (d.limit && !this.sb && this.buildings.filter((o) => o.owner === pid && o.type === c.type).length >= d.limit) return false;
        this.pay(p, cost); if (d.waren && !wagon && !this.ohneWaren(p)) zahlWaren(p, d.waren);
        const nb = this.addBuilding(c.type, pid, x, z, false, null, null, c.rot | 0); if (wagon) nb.free = true;
        us.forEach((u) => this.give(u, { t: 'build', id: nb.id }, c.q));
        return nb.id;
      }
      case 'wall': {
        const us = this.mine(pid, c.ids, (u) => u.type === 'settler'); const art = Object.hasOwn(ZIEHBAR, c.art) ? c.art : 'wall'; if (!us.length || !this.aged(p, BUILDINGS[art].age)) return false;
        if (this.closed(pid, c.x, c.z) || this.closed(pid, c.x1, c.z1)) return this.deny(pid, 'Während des Waffenstillstands ist fremdes Gebiet gesperrt.');
        const plan = this.wallPlan(pid, c.x, c.z, c.x1, c.z1, art); if (!plan.n) return false;
        this.pay(p, { wood: plan.wood }); if (plan.stone && !this.ohneWaren(p)) zahlWaren(p, { stone: plan.stone }); const made = plan.cells.filter((k) => k.ok).map((k) => this.addBuilding(art, pid, k.x, k.z));
        us.forEach((u, i) => { const near = made.slice().sort((a, b2) => Mh.hypot(a.x - u.x, a.z - u.z) - Mh.hypot(b2.x - u.x, b2.z - u.z)); this.give(u, { t: 'build', id: near[i % near.length].id }, c.q); });
        return plan.n;
      }
      case 'strasse': return strasseBauen(this, p, c);
      case 'gate': {
        const g = b && b.owner === pid && this.gateSpan(b), neu = ZIEHBAR[b?.type], cost = neu === 'gate' ? GATE_COST : BUILDINGS[neu]?.cost, W = g && !this.ohneWaren(p) ? BUILDINGS[neu].waren : null; if (!g || !this.can(p, cost) || (W && !hatWaren(p, W))) return false;
        this.pay(p, cost); if (W) zahlWaren(p, W); const k = g.walls.reduce((s, w) => s + w.hp / w.maxHp, 0) / 3;
        for (const w of g.walls) { this.setCells(w, 0); this.removeEnt(w, this.buildings); this.emit('swap', { id: w.id }); }
        const n = this.addBuilding(neu, pid, b.x, b.z, true, g.walls.map((w) => [w.x, w.z]), g.axis); if (b.type === 'hochmauer') erhoehe(n); n.hp = n.maxHp * k; return n.id;
      }
      case 'treppe': case 'turm': case 'staerken': case 'erhoehen': return burgBefehl(this, p, b, c);
      case 'frucht': if (!b || b.owner !== pid || !b.feld || !fruechte(b.type).includes(c.art)) return false; b.feld.art = c.art; return true;
      case 'lock': if (!b || b.owner !== pid || !istTor(b)) return false; b.locked = !b.locked; this.setCells(b, b.id); return true;
      case 'bord': return t?.owner === pid && einschiffen(this, t, this.mine(pid, c.ids), c.q) > 0;
      case 'landen': { let n = 0; for (const u of this.mine(pid, c.ids)) if (ausschiffen(this, u, c.x, c.z, !!c.am, Array.isArray(c.nur) ? c.nur : null)) n++; return n > 0; }
      case 'garrison': {
        if (!t || t.owner !== pid || !t.done || !t.def.hold) return false;
        const us = this.mine(pid, c.ids, (u) => canHide(u.def)).slice(0, this.room(t)); us.forEach((u) => this.sendIn(u, t, c.q)); return us.length > 0;
      }
      case 'ungarrison': { if (!b || b.owner !== pid) return false; const n = this.leave(b); if (!this.buildings.some((o) => o.owner === pid && o.inside.length)) p.alarm = false; return n > 0; }
      case 'alarm': {
        const bs = this.buildings.filter((o) => o.owner === pid && o.done && o.def.hold), us = this.units.filter((u) => u.owner === pid && u.type === 'settler');
        if (p.alarm) { p.alarm = false; for (const u of us) if (u.order?.t === 'garrison') this.goBack(u); for (const o of bs) this.leave(o, true); return true; }
        const free = new Map(bs.map((o) => [o, this.room(o)])); let n = 0;
        for (const u of us) {
          let best = null, bd = 60; for (const [o, r] of free) { const d = this.gap(u, o); if (r > 0 && d < bd) { bd = d; best = o; } }
          if (best) { free.set(best, free.get(best) - 1); this.sendIn(u, best); n++; }
        }
        p.alarm = n > 0; return p.alarm;
      }
      case 'train': {
        if (!b || b.owner !== pid || !b.done || !b.def.trains?.includes(c.type)) return false;
        const d = UNITS[c.type]; let n = 0;
        if (!this.aged(p, d.age)) return false;
        for (let i = 0; i < (c.n || 1); i++) {
          const plan = ruestplan(this, p, c.type); if (!this.can(p, plan.cost) || sperre(p, plan)) break; // mit jedem Mann wird das Lager leerer
          const last = b.queue[b.queue.length - 1];
          if (last && last.unit === c.type && last.n < 5 && last.t === 0) last.n++;
          else if (b.queue.length < 6) b.queue.push({ unit: c.type, n: 1, t: 0, total: this.trainTime(p, c.type) });
          else break;
          this.pay(p, plan.cost); einberufen(this, p, b, b.queue[b.queue.length - 1], c.type, plan); n++;
        }
        return n > 0;
      }
      case 'cancel': {
        const q = b && b.owner === pid && b.queue[c.i]; if (!q) return false;
        if (q.unit) abbrechen(this, p, q);
        if (q.tech) { this.pay(p, TECHS[q.tech].cost, -1); p.techs.delete(q.tech + '?'); }
        if (q.age) { this.pay(p, AGES[q.age].cost, -1); p.aging = false; }
        b.queue.splice(c.i, 1); return true;
      }
      case 'research': {
        const t2 = TECHS[c.tech];
        if (!b || b.owner !== pid || !b.done || !b.def.techs?.includes(c.tech) || p.techs.has(c.tech) || p.techs.has(c.tech + '?')) return false;
        if (!this.aged(p, t2.age) || (t2.need && !p.techs.has(t2.need)) || !this.can(p, t2.cost) || b.queue.length >= 6) return false;
        this.pay(p, t2.cost); p.techs.add(c.tech + '?'); b.queue.push({ tech: c.tech, n: 1, t: 0, total: t2.time }); return true;
      }
      case 'age': {
        const a = p.age + 1;
        if (!b || b.owner !== pid || !b.done || b.type !== 'towncenter' || p.aging || !this.nextAge(p) || !this.can(p, AGES[a].cost) || !POLITICIANS[a][c.pol]) return false;
        this.pay(p, AGES[a].cost); p.aging = true; b.queue.unshift({ age: a, pol: c.pol, n: 1, t: 0, total: AGES[a].time }); return true;
      }
      case 'ship': {
        const k = CARDS[c.card];
        if (!k || !this.rules.ships || p.ships < 1 || !this.aged(p, k.age) || (k.uses && (p.used[c.card] || 0) >= k.uses)) return false;
        p.ships--; p.used[c.card] = (p.used[c.card] || 0) + 1;
        this.shipments.push({ p: pid, card: c.card, t: this.rules.shipTime }); return true;
      }
      case 'ausbau': return !!b && b.owner === pid && ausbauStart(this, p, b, c.ids);
      case 'stadt': return stadtBefehl(this, p, c);
      case 'route': return routeBefehl(this, p, c);
      case 'ereignis': return ereignisBefehl(this, p, c);
      case 'pause': if (!b || b.owner !== pid || !b.def.jobs) return false; b.pause = !b.pause; return true;
      case 'ware': return handle(this, p, c.g, Math.min(100, Math.floor(c.n)), !!c.buy);
      case 'soll': return sollBefehl(this, p, b, c);
      case 'regel': return regelBefehl(p, c);
      case 'werk': return werkBefehl(this, p, b, c);
      case 'rally': if (b && b.owner === pid) b.rally = { x: c.x, z: c.z, t: c.t || 0 }; return true;
      case 'trade': {
        if (!this.buildings.some((o) => o.owner === pid && o.done && o.def.trade)) return false;
        const r = c.res;
        if (r !== 'food' && r !== 'wood') return false;
        if (c.buy) { const pr = Math.round(130 * p.rate[r]); if (p.coin < pr) return false; p.coin -= pr; p[r] += 100; p.rate[r] = Math.min(3, p.rate[r] * 1.06); }
        else { if (p[r] < 100) return false; p[r] -= 100; p.coin += Math.round(70 * p.rate[r]); p.rate[r] = Math.max(0.3, p.rate[r] * 0.94); }
        return true;
      }
      case 'package': {
        if (!this.rules.packages || !PACKS[c.i] || !this.buildings.some((o) => o.owner === pid && o.done && o.def.trade)) return false;
        const cost = packCost(p, c.i), k = PACKS[c.i]; if (!this.can(p, cost)) return false;
        this.pay(p, cost); p.packs[k.id] = (p.packs[k.id] || 0) + 1; this.grant(p, k); this.emit('pack', { p: pid, i: c.i }); return true;
      }
      case 'ally': { // Angebot machen oder ein bestehendes annehmen
        const o = this.players[c.to]; if (!this.rules.diplo || !o || o.out || o === p || this.friend(pid, c.to)) return false;
        if (this.ally(pid)) return this.deny(pid, 'Ihr habt bereits einen Verbündeten.'); if (this.ally(c.to)) return this.deny(pid, 'Diese Seite ist bereits verbündet.');
        if (this.offers[c.to] === pid || this.ais[c.to]?.consider(pid)) { delete this.offers[c.to]; delete this.offers[pid]; this.setAlly(pid, c.to, true); this.emit('pact', { a: pid, b: c.to }); this.checkVictory(); return true; }
        if (this.ais[c.to]) this.emit('refuse', { p: c.to, to: pid }); else { this.offers[pid] = c.to; this.emit('offer', { from: pid, p: c.to }); } return true;
      }
      case 'break': {
        if (!this.rules.diplo || c.to === pid || !this.players[c.to] || !this.friend(pid, c.to)) return false; const n = this.players.length;
        this.setAlly(pid, c.to, false); this.truce[pid * n + c.to] = this.truce[c.to * n + pid] = this.tick + TRUCE * 20; this.ais[c.to]?.grudge(pid, 6); this.emit('betray', { a: pid, b: c.to }); return true;
      }
      case 'tribute': {
        const o = this.players[c.to]; if (!o || o === p || o.out || !RES.includes(c.res) || !(c.n > 0) || p[c.res] < c.n || !(this.rules.diplo || this.friend(pid, c.to))) return false;
        p[c.res] -= c.n; o[c.res] += c.n * 0.9; this.ais[c.to]?.gift(pid, c.n); this.emit('tribute', { from: pid, p: c.to, res: c.res, n: Math.round(c.n * 0.9) }); return true;
      }
      case 'resign': if (this.sb) return false; this.defeat(p, 'aufgabe'); return true;
      case 'entlassen': return entlassen(this, p, this.mine(pid, c.ids)) > 0;
      case 'versetzen': return !!b && versetzen(this, p, b, c);
      case 'plan': return planen(this, p, c);
      case 'planweg': return planWeg(this, p, c);
      case 'planbau': return planBau(this, p, c);
      case 'ruestung': p.w.nurEigen = !!c.v; return true;
      case 'delete': {
        if (t && t.owner === pid) {
          if (t.kind === 'building') { if (!t.done && !t.free) { this.pay(p, this.cost(p, t.type), -0.75); if (t.def.waren && !this.ohneWaren(p)) for (const g in t.def.waren) p.w.lager[g] = (p.w.lager[g] || 0) + Math.floor(t.def.waren[g] * 0.75); } this.destroy(t, null); } else if (t.inside?.length) return this.deny(pid, 'Erst müssen alle von Bord.'); else if (t.type !== 'explorer' && t.type !== 'regent') this.kill(t, null);
        }
        return true;
      }
    }
    return false;
  }
  trainTime(p, type) {
    const d = UNITS[type]; let k = d.tags.includes('civil') ? 1 : p.train * this.rules.train;
    for (const t of d.tags) k *= CIVS[p.civ].train?.[t] || 1;
    return d.time * k;
  }

  /** Verteilt eine Gruppe auf Formationsplätze: Nahkämpfer vorn, Schützen dahinter, Geschütze hinten. */
  formation(us, c) {
    const S = us.filter((u) => u.def.see); if (S.length) { us = us.filter((u) => !u.def.see); const F = fahrwasser(this), m = F.nearestFree(c.x, c.z, 14); if (m) S.forEach((u, k) => { const a = k * 2.4, r = k ? 1.9 * Math.sqrt(k) + 1 : 0, f = F.nearestFree(m[0] + Mh.sin(a) * r, m[1] + Mh.cos(a) * r, 6) || m; this.give(u, { t: c.c, x: f[0], z: f[1], dir: null, ...(c.c === 'patrol' && { bx: u.x, bz: u.z, bo: 0 }) }, c.q); }); }
    if (us.length && c.o && oben(this, c.x, c.z) === 1) us = aufMauer(this, us, c);
    if (!us.length) return;
    const t = c.c;
    const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cz = us.reduce((s, u) => s + u.z, 0) / us.length;
    const a = Mh.atan2(c.x - cx, c.z - cz), fx = Mh.sin(a), fz = Mh.cos(a), rx = fz, rz = -fx;
    const rank = (u) => (u.def.tags.includes('artillery') ? 3 : u.def.tags.includes('civil') || u.def.tags.includes('medic') || u.type === 'explorer' ? 2 : u.def.r ? 1 : 0);
    const side = (u) => (u.x - cx) * rx + (u.z - cz) * rz;
    const list = [...us].sort((p, q) => rank(p) - rank(q) || p.id - q.id);
    const speed = us.length > 1 ? Math.min(...us.map((u) => u.def.speed)) : 0;
    const per = Math.max(4, Math.ceil(Math.sqrt(us.length * 2.2)));
    let back = 0;
    for (let i = 0; i < list.length;) {
      const rk = rank(list[i]); const row = [];
      while (i < list.length && row.length < (rk === 3 ? 4 : per) && rank(list[i]) === rk) row.push(list[i++]);
      row.sort((p, q) => side(p) - side(q));
      const gapX = Math.max(...row.map((u) => u.r)) * 2 + 0.35;
      row.forEach((u, k) => {
        const s = (k - (row.length - 1) / 2) * gapX;
        const w = us.length === 1 ? [c.x, c.z] : [c.x + rx * s - fx * back, c.z + rz * s - fz * back];
        const f = this.path.nearestFree(w[0], w[1]) || [c.x, c.z];
        const o = { t, x: f[0], z: f[1], speed, dir: us.length > 1 ? a : null };
        if (t === 'patrol') { o.bx = u.x; o.bz = u.z; o.bo = u.o || 0; }
        this.give(u, o, c.q);
      });
      back += gapX + 0.25;
    }
  }

  // ---------- Bewegung ----------
  rebuildHash() {
    for (const c of this.voll) c.length = 0; this.voll.length = 0; // nur belegte Fächer leeren
    for (const u of this.units) if (!u.fern) { const c = this.hash[((u.z / CELL) | 0) * HN + ((u.x / CELL) | 0)]; if (!c.length) this.voll.push(c); c.push(u); }
  }
  near(x, z, r, fn) {
    const x0 = Math.max(0, ((x - r) / CELL) | 0), x1 = Math.min(HN - 1, ((x + r) / CELL) | 0), z0 = Math.max(0, ((z - r) / CELL) | 0), z1 = Math.min(HN - 1, ((z + r) / CELL) | 0);
    for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) for (const u of this.hash[b * HN + a]) fn(u);
  }
  goto(u, x, z, goalId, speed) {
    if (!u.def.see && !u.o) { const q = anDenStrand(this, u, x, z); if (q) { [x, z] = q; goalId = 0; } } // übers Wasser geht es nur mit dem Schiff
    const zu = goalId && this.ents.get(goalId), nach = goalId ? (zu?.kind === 'unit' ? zu.o || 0 : 0) : u.order?.o && u.order.x === x && u.order.z === z ? 1 : 0, key = (goalId ? 'e' + goalId : x.toFixed(1) + ',' + z.toFixed(1)) + (nach ? 'o' : '');
    if (u.key !== key || (!u.path && u.repath <= 0) || (goalId && u.repath <= 0 && this.ents.get(goalId)?.kind === 'unit')) {
      if (this.budget > 0) {
                const g = goalId && this.ents.get(goalId);
        u.path = raster(this, u).find(u.x, u.z, x, z, g && g.kind !== 'unit' && g.type !== 'deer' && g.type !== 'crate' && g.kind !== 'treasure' ? goalId : 0, u.o || 0, nach);
        this.budget -= 1 + (raster(this, u).cost || 0) / 1000; // weite Suchen zählen mehr: höchstens eine über die ganze Karte je Takt
        if (u.path?.partial && this.breach(u, g)) return false;
        u.pi = 0; u.key = key; u.repath = 1;
      }
    }
    return this.follow(u, speed);
  }
  /** Ist das Ziel eingemauert, wird das nächste feindliche Mauerstück am Wegende angegriffen. */
  breach(u, goal) {
    const o = u.order; if (!o || u.def.see || !['attack', 'amove', 'patrol'].includes(o.t) || goal?.cells || !(u.def.s || u.def.m)) return false;
    const e = u.path[u.path.length - 1] || [u.x, u.z]; let best = null, bd = 5;
    for (const b of this.buildings) if (b.cells && this.hostile(u.owner, b.owner)) { const d = Mh.hypot(b.x - e[0], b.z - e[1]); if (d < bd) { bd = d; best = b; } }
    if (!best) return false;
    u.eng = u.breach = best.id; u.path = null; u.key = ''; u.stuck = 0; return true;
  }
  follow(u, speed) {
    if (u.def.see) return segle(this, u, speed);
    const w = u.path && u.path[u.pi];
    if (!w) { u.path = null; return true; }
    let s = (speed || u.def.speed) * DT; if (u.o || w[2]) return this.steige(u, w, s);
    if (u.snare > 0) s *= 0.6; if (u.wund) s *= 0.6; if (this.natur) s *= (this.pace || 1) * (u.krank ? 0.75 : 1); if (this.sb) s *= this.pace || 1; s *= STRASSE[wegArt(this, (u.z | 0) * N + (u.x | 0))].tempo;
    if (this.h(u.x, u.z) < 0) s *= 0.7;
    const dx = w[0] - u.x, dz = w[1] - u.z, d = Mh.hypot(dx, dz);
    u.moving = true; u.deploy = 0;
    if (d > 0.01) this.turn(u, Mh.atan2(dx, dz), 0.35);
    if (d <= s + 0.05) { this.step(u, dx, dz); u.pi++; if (u.pi >= u.path.length) { u.path = null; return true; } return false; }
    if (!this.step(u, (dx / d) * s, (dz / d) * s)) u.stuck += 3;
    return false;
  }
  /** Auf Treppe und Wehrgang von Feld zu Feld; ist das nächste Stück weggebrochen, wird neu gesucht */
  steige(u, w, s) {
    const P = this.path, G = P.gang, i = (u.z | 0) * N + (u.x | 0), j = (w[1] | 0) * N + (w[0] | 0), dx = w[0] - u.x, dz = w[1] - u.z, d = Mh.hypot(dx, dz);
    if (w[2] ? !G[j] : !P.free(j)) { u.path = null; u.key = ''; u.stuck += 3; return false; }
    if (u.snare > 0) s *= 0.6; if (u.wund) s *= 0.6; if (G[i] === 2 || G[j] === 2) s *= 0.62; u.moving = true; u.deploy = 0; if (d > 0.01) this.turn(u, Mh.atan2(dx, dz), 0.35);
    const k = d <= s + 0.05 ? 1 : s / d; u.x += dx * k; u.z += dz * k; u.o = G[(u.z | 0) * N + (u.x | 0)] && (u.o || w[2]) ? 1 : 0;
    if (k === 1) { u.pi++; if (u.pi >= u.path.length) { u.path = null; return true; } } return false;
  }
  step(u, dx, dz) {
    const P = raster(this, u); P.who = u.owner;
    if (u.o) { const x = u.x + dx, z = u.z + dz, fx = x - (x | 0) - 0.5, fz = z - (z | 0) - 0.5; if ((x | 0) !== (u.x | 0) || (z | 0) !== (u.z | 0) || Math.abs(fx) > 0.3 || Math.abs(fz) > 0.3) return false; u.x = x; u.z = z; return true; }
    // nicht durch die Ecke zwischen zwei diagonalen Mauerstücken schlüpfen
    if ((u.x | 0) !== ((u.x + dx) | 0) && (u.z | 0) !== ((u.z + dz) | 0) && P.freeAt(u.x, u.z) && !P.freeAt(u.x + dx, u.z) && !P.freeAt(u.x, u.z + dz)) return false;
    if (P.freeAt(u.x + dx, u.z + dz) || !P.freeAt(u.x, u.z)) { u.x = Math.min(N - 2, Math.max(2, u.x + dx)); u.z = Math.min(N - 2, Math.max(2, u.z + dz)); return true; }
    if (P.freeAt(u.x + dx, u.z)) { u.x += dx; return Math.abs(dx) > 0.03; }
    if (P.freeAt(u.x, u.z + dz)) { u.z += dz; return Math.abs(dz) > 0.03; }
    return false;
  }
  turn(u, a, k) { let d = a - u.dir; d = Mh.atan2(Mh.sin(d), Mh.cos(d)); u.dir += d * k; }
  separate() {
    const busy = (u) => !u.moving && (u.order?.t === 'gather' || u.order?.t === 'build');
    for (const u of this.units) {
      if (u.fern) continue; if (u.o && (u.moving || u.path || u.order)) continue; // auf Treppe und Wehrgang geht man hintereinander, ohne sich zurückzuschieben
      const work = busy(u);
      if ((work && u.order.t === 'gather' && (!u.order.on || u.order.f || u.order.p != null)) || (!u.moving && u.def.tags.includes('artillery'))) continue;
      let ax = 0, az = 0;
      this.near(u.x, u.z, u.def.see ? 2.8 : 1.4, (o) => {
        if (o === u || !o.def.see !== !u.def.see || (o.o || 0) !== (u.o || 0)) return;
        let dx = u.x - o.x, dz = u.z - o.z; const m = u.r + o.r, q = dx * dx + dz * dz;
        if (q >= m * m) return;
        if (work && !busy(o)) return;
        if (u.moving && busy(o)) return; // Arbeitende nicht wegschieben
        if (q < 1e-4) { dx = Mh.cos(u.id); dz = Mh.sin(u.id); }
        const d = Math.sqrt(q) || 1, k = ((m - d) / d) * (u.moving ? 0.25 : work ? 0.08 : 0.12);
        ax += dx * k; az += dz * k;
      });
      const l = Mh.hypot(ax, az);
      if (l > 0.004) { const k = Math.min(l, 0.12) / l; this.step(u, ax * k, az * k); }
    }
  }

  // ---------- Kampf ----------
  attackFor(u, t) {
    const d = u.def;
    if (t.kind === 'building') return u.o ? d.r || null : d.s || d.r || d.m;
    if (t.def.see && !d.see) return d.r && d.r.range >= 2 ? d.r : null; // an ein Schiff kommt nur heran, wer schießt
    if ((t.o || 0) !== (u.o || 0)) return d.r && d.r.range >= 2 ? d.r : null; // Nahkampf nur auf gleicher Höhe
    if (d.m && (!d.r || this.gap(u, t) < 1)) return d.m;
    return d.r || null;
  }
  acquire(u, range) {
    if (!u.def.r && !u.def.m && !u.def.s) return null; if (u.o && u.def.r) range = Math.max(range, reichweite(this, u, u.def.r));
    let best = null, bs = 1e9;
    this.near(u.x, u.z, range, (o) => {
      if (!this.isEnemy(u, o) || o.hp <= 0) return; if ((!o.def.see !== !u.def.see || (!u.def.see && this.laender > 1 && getrennt(this, u.x, u.z, o.x, o.z))) && Mh.hypot(o.x - u.x, o.z - u.z) > ((o.def.see ? u.def.r : u.def.r || u.def.s)?.range || 0)) return; // zwischen Land und Wasser nur, was schon in Reichweite ist
      if (u.owner !== NEUTRAL && o.owner === NEUTRAL && u.type !== 'explorer') return;
      const d = Mh.hypot(o.x - u.x, o.z - u.z); if (d > range) return;
      const a = this.attackFor(u, o); if (!a) return;
      let m = 1; for (const t of o.def.tags) if (a.mult[t]) m *= a.mult[t];
      const s = d / Math.sqrt(m) + (o.def.tags.includes('civil') ? 5 : 0);
      if (s < bs) { bs = s; best = o; }
    });
    if (!best && u.owner !== NEUTRAL && u.type !== 'explorer') for (const b of this.buildings) {
      if (b.cells || !this.hostile(u.owner, b.owner)) continue; // Mauern nur bei Bedarf angreifen
      const g = this.gap(u, b); if (g < range && g + 8 < bs && (u.def.see || this.laender < 2 || g <= (u.def.s?.range || 0) || !getrennt(this, u.x, u.z, b.x, b.z))) { bs = g + 8; best = b; }
    }
    return best;
  }
  fight(u, t, chase = true) {
    if (!this.isEnemy(u, t) || t.fern) return false; if (u.o && u.order?.t !== 'attack') chase = false; // wer die Mauer hält, bleibt oben
    const a = this.attackFor(u, t);
    if (!a) return false;
    const g = this.gap(u, t);
    if (g > reichweite(this, u, a) + (u.path ? 0 : 0.25)) {
      if (!chase) return false;
      const direct = t.kind === 'unit' && !u.o && !t.o && g < 7 && !u.def.see && !t.def.see && this.path.clear(u.x, u.z, t.x, t.z);
      if (direct) { u.path = [[t.x, t.z]]; u.pi = 0; u.key = 'd'; this.follow(u); u.path = null; } else { const F = u.def.see || (t.kind === 'unit' && t.def.see) ? raster(this, u).nearestFree(t.x, t.z, 20) : anDenStrand(this, u, t.x, t.z); if (F ? this.goto(u, F[0], F[1], 0) && ++u.tries > 6 : u.def.see) return false; if (!F) this.goto(u, t.x, t.z, t.id); } // zwischen Land und Wasser: bis ans Ufer, dann aufgeben
      this.setAnim(u, 'walk');
      return true;
    }
    if (a.min && g < a.min) return false;
    u.path = null; const w = Mh.atan2(t.x - u.x, t.z - u.z); if (u.def.see) { const l = Mh.sin(w - u.dir) >= 0 ? -1.5707963 : 1.5707963; this.turn(u, w + l, 0.05); } else this.turn(u, w, 0.3); // Schiffe zeigen dem Ziel die Breitseite
    if (a.deploy && u.deploy < a.deploy) { u.deploy += DT; this.setAnim(u, 'deploy'); return true; }
    if (u.cd <= 0) {
      u.cd = a.cd; this.setAnim(u, a.type === 'melee' || (a.type === 'siege' && a.range < 2) ? 'melee' : 'fire', true);
      const p = this.players[u.owner], dmg = a.dmg * (p && !u.def.tags.includes('civil') ? p.dmg * this.rules.milDmg * (1 + (p.w.burg?.waffen || 0)) : 1);
      if (a.proj) this.shoot(u, t, a, dmg);
      else {
        if (a.quiet) this.emit('bolt', { x: u.x, z: u.z, dir: u.dir, tx: t.x, tz: t.z });
        else if (a.range >= 2) this.emit('shot', { x: u.x, z: u.z, dir: u.dir, id: u.id, tx: t.x, tz: t.z });
        else this.emit('clash', { x: t.x, z: t.z });
        if (a.type === 'melee') t.snare = 1;
        this.hurt(t, dmg, a, u);
      }
    } else if (u.anim !== 'fire' && u.anim !== 'melee') this.setAnim(u, u.def.r ? 'aim' : 'idle');
    return true;
  }
  shoot(u, t, a, dmg) {
    const d = Mh.hypot(t.x - u.x, t.z - u.z), mortar = a.proj === 'shell', nade = a.proj === 'grenade';
    const dur = nade ? 0.5 + d * 0.04 : mortar ? 1.2 + d * 0.05 : 0.15 + d / 34;
    this.projectiles.push({ id: this.nextId++, kind: a.proj, x: u.x, z: u.z, y: hoehe(this, u) + 0.7, tx: t.x, tz: t.z, ty: (t.kind === 'unit' ? hoehe(this, t) : this.h(t.x, t.z)) + (t.kind === 'building' ? 1 : 0.4), t: 0, dur, arc: nade ? 1.6 : mortar ? 9 : d * 0.05, a, dmg, o: u.owner, uid: u.id, target: t.id });
    if (!nade) this.emit('cannon', { x: u.x, z: u.z, dir: u.def.see ? Mh.atan2(t.x - u.x, t.z - u.z) : u.dir, id: u.id });
  }
  hurt(t, dmg, a, by) {
    if (this.sb && (this.sb.god || t.god || t.mod?.god || (this.sb.godOwn && t.owner === 0))) return;
    if (t.hp <= 0 || !this.ents.has(t.id) || (by && !this.hostile(by.owner, t.owner))) return;
    let m = 1;
    if (t.kind === 'unit') { for (const g of t.def.tags) if (a.mult[g]) m *= a.mult[g]; m *= 1 - (t.def.armor[a.type] || 0); } else if (a.type !== 'siege') m = 0.35;
    m *= deckung(this, t, a, by); t.hp -= dmg * m; t.hit = this.tick;
    const p = this.players[t.owner];
    if (p && by && by.owner !== t.owner) {
      if (t.kind === 'building') p.hurtAt = { x: t.x, z: t.z, t: this.tick };
      if (!(p.alert > this.tick)) { p.alert = this.tick + 200; this.emit('alert', { p: t.owner, x: t.x, z: t.z }); }
      this.ais[t.owner]?.attacked(t, by);
    }
    if (t.kind === 'unit' && !t.order && !t.eng && by && by.kind === 'unit' && !t.def.tags.includes('civil') && t.stance !== 'hold') { t.post ||= [t.x, t.z, t.o || 0]; t.eng = by.id; }
    if (t.hp <= 0) t.kind === 'unit' ? this.kill(t, by, a) : this.destroy(t, by);
  }
  /** Liegt Wasser zwischen zwei Punkten? */
  getrennt(ax, az, bx, bz) { return getrennt(this, ax, az, bx, bz); }
  kill(u, by, a) {
    u.hp = 0; this.removeEnt(u, this.units); if (u.def.see) { versenkt(this, u, by); if (u.inside?.length) mitgerissen(this, u, by); }
    const p = this.players[u.owner], k = by && this.players[by.owner];
    if (p) { p.pop -= u.def.pop; p.stats.lost++; if (by) verlust(this, p); if (u.type === 'settler') p.stats.civil++; if (u.type === 'explorer') this.respawn.push({ p: p.id, t: 60 }); }
    if (k) { k.stats.kills++; this.xp(k, 8 + RES.reduce((s, r) => s + (u.def.cost[r] || 0), 0) * 0.12); }
    if (this.sb) { this.heat[((u.z / 4) | 0) * 40 + ((u.x / 4) | 0)]++; const d = this.sb.dead; d.push({ type: u.type, owner: u.owner, x: u.x, z: u.z, ...(u.mod && { mod: u.mod }) }); if (d.length > 120) d.shift(); }
    this.emit('die', { u, blast: !!(a && a.aoe), bx: by?.x, bz: by?.z });
    if (u.type === 'regent' && p) this.checkLoss(p);
  }
  destroy(b, by) {
    b.hp = 0; this.removeEnt(b, this.buildings); if (b.cells) { this.setCells(b, 0); stuerze(this, b, by); } else this.block(b.x, b.z, b.size, 0); if (b.feld) belege(this, b, 0);
    const p = this.players[b.owner]; this.leave(b); if (by) lagerVerlust(this, b); if ((by && by.owner !== b.owner) || b.brand) this.ais[b.owner]?.verloren(b);
    if (b.done) p.popCap = Math.min(MAX_POP, this.buildings.reduce((s, o) => s + (o.owner === b.owner && o.done ? this.capOf(o) : 0), this.rules.popStart));
    for (const q of b.queue) { if (q.age) p.aging = false; if (q.tech) p.techs.delete(q.tech + '?'); }
    if (by && this.players[by.owner]) { const k = this.players[by.owner]; if (b.cells) this.xp(k, 3); else { k.stats.razed++; this.xp(k, 60); } }
    this.emit('collapse', { b });
    if (!b.cells) this.checkLoss(p);
  }

  // ---------- Siegbedingungen ----------
  /** Hat ein Spieler nach den Regeln des Modus noch nicht verloren? */
  stands(p) {
    const own = (l, f) => l.some((e) => e.owner === p.id && f(e));
    switch (this.rules.win) {
      case 'tc': return own(this.buildings, (b) => b.type === 'towncenter');
      case 'all': return own(this.buildings, (b) => b.def.trains) || own(this.units, (u) => u.type === 'settler');
      case 'regent': return own(this.units, (u) => u.type === 'regent' || u.inside?.some((q) => q.type === 'regent')) || own(this.buildings, (b) => b.inside.some((u) => u.type === 'regent'));
    }
    return true;
  }
  checkLoss(p) { if (!this.sb && !this.over && !p.out && !this.stands(p)) this.defeat(p); }
  defeat(p, how) {
    if (p.out || this.over || this.sb) return; p.out = true; this.emit('out', { p: p.id, how });
    this.checkVictory(how); if (this.over) return;
    // Die Partie geht ohne diese Seite weiter: Truppen zerstreuen sich, Gebäude verfallen
    for (const b of this.buildings.filter((q) => q.owner === p.id)) { b.inside.length = 0; if (this.ents.has(b.id)) this.destroy(b, null); }
    for (const u of this.units.filter((q) => q.owner === p.id)) this.kill(u, null);
    this.shipments = this.shipments.filter((s) => s.p !== p.id); this.respawn = this.respawn.filter((s) => s.p !== p.id);
  }
  checkVictory(how) {
    if (this.over || this.rules.win === 'none') { if (!this.over && this.players[0].out) this.finish(1, how); return; }
    const l = this.players.filter((q) => !q.out); if (!l.length) return;
    if (l.every((q) => this.friend(l[0].id, q.id))) return this.finish(l[0].id, how);
    if (this.opts.mp ? this.players.every((q) => q.out || this.ais[q.id]) : this.players[0].out && !this.ais[0]) this.finish(l.sort((a, b) => this.score(b) - this.score(a))[0].id, how); // der Mensch ist ausgeschieden
  }
  finish(pid, how) {
    if (this.over) return; this.over = { winner: pid, winners: this.players.filter((q) => !q.out && this.friend(pid, q.id)).map((q) => q.id) }; if (how) this.over.how = how;
    if (this.sc) { const m = SCENARIOS[this.sc.id].medal, v = pid === 0 && m ? m.value(this, this.sc.v) : null; if (v != null) { this.over.value = v; this.over.medal = ['gold', 'silver', 'bronze'].find((k) => (m.high ? v >= m[k] : v <= m[k])) || 'none'; } }
    this.emit('over', this.over);
  }
  score(p) { const s = p.stats; return Math.floor(s.gathered / 10 + p.techs.size * 150 + (p.age - this.rules.startAge) * 500 + (this.rules.packages ? 0 : s.kills * 25 + s.razed * 100)); }
  /** Im Sekundentakt: Hügel, Punktziel, Zeitgrenze, Vernichtung, Missionen */
  judge() {
    if (this.sb) return; // die Sandbox kennt weder Sieg noch Niederlage
    const R = this.rules, L = this.players.filter((p) => !p.out);
    if (R.treaty && this.tick === R.treaty * 1200) this.emit('war', {});
    if (this.sc) SCENARIOS.run(this); if (this.over) return;
    for (const p of L) this.checkLoss(p); if (this.over) return;
    if (this.hill) this.judgeHill(L); if (this.over) return;
    if (R.packages && R.ships) for (const p of L) while (p.miles < MILESTONES.length && this.score(p) >= MILESTONES[p.miles]) { p.miles++; p.ships++; this.emit('mile', { p: p.id, n: MILESTONES[p.miles - 1] }); }
    const best = L.reduce((a, b) => (this.score(b) > this.score(a) ? b : a), L[0]);
    if (R.score && this.score(best) >= R.score) return this.finish(best.id, 'punkte');
    if (R.time && this.tick >= R.time * 1200) this.finish(best.id, 'zeit');
  }
  judgeHill(L) {
    const h = this.hill, on = new Set(); this.near(h.x, h.z, h.r, (u) => { if (u.owner !== NEUTRAL && u.hp > 0 && !u.def.tags.includes('civil') && Mh.hypot(u.x - h.x, u.z - h.z) < h.r) on.add(u.owner); });
    if (h.p !== null && this.players[h.p].out) h.p = null;
    const here = [...on].sort((a, b) => a - b); h.busy = here.some((a) => here.some((b) => !this.friend(a, b)));
    if (!h.busy && here.length && (h.p === null || !this.friend(h.p, here[0]))) { if (h.by !== here[0]) { h.by = here[0]; h.t = 0; } if (++h.t >= 8) { h.p = h.by; h.by = null; h.t = 0; this.emit('hill', { p: h.p }); } } else { h.by = null; h.t = 0; }
    if (h.p !== null && !h.busy && !h.by) { for (const q of L) if (this.friend(h.p, q.id)) h.left[q.id]--; if (h.left[h.p] <= 0) this.finish(h.p, 'hill'); }
  }
  xpNeed(p) { return Math.round(250 * Mh.hoch(1.13, p.shipsGot)); }
  xp(p, n) {
    if (!this.rules.ships) return;
    p.xp += n;
    while (p.xp >= this.xpNeed(p)) { p.xp -= this.xpNeed(p); p.shipsGot++; p.ships++; this.emit('shipready', { p: p.id }); }
  }

  // ---------- Einheiten ----------
  setAnim(u, a, restart) { if (u.anim !== a || restart) { u.anim = a; u.at = this.tick; } }
  updateUnit(u) {
    if (u.bord) return; // eben an Bord gegangen
    u.px = u.x; u.pz = u.z; u.moving = false; this.path.who = u.owner;
    if (u.cd > 0) u.cd -= DT; if (u.snare > 0) u.snare -= DT; if (u.repath > 0) u.repath -= DT;
    if (u.o && !oben(this, u.x, u.z)) { u.o = 0; u.path = null; u.key = ''; } // Abriss unter den Füßen
    if (u.wund && wundSchritt(this, u)) return; if (u.innen && hinaus(this, u)) return; if (u.wund) return; if (machtPlatz(this, u)) return;
    if (u.trag && (u.order?.t !== 'gather' || u.order.id !== u.trag.b)) ablegen(this, u); // was er trägt, geht beim Wechsel der Arbeit nicht verloren
    const o = u.order, slow = (this.tick + u.id) % 8 === 0;
    if (u.def.tags.includes('medic') && this.heal(u, slow)) return;
    if (u.eng) { // laufendes Gefecht unter Angriffsbewegung oder in Ruhe
      const t = this.ents.get(u.eng);
      const at = u.home || (!o && u.post), leash = at && Mh.hypot(u.x - at[0], u.z - at[1]) > 14;
      if (!t || leash || (!o && u.stance === 'defensive' && t && Mh.hypot(t.x - u.x, t.z - u.z) > 14)) { u.eng = 0; u.path = null; u.key = ''; if (leash) { this.setOrder(u, { t: 'move', x: at[0], z: at[1], o: at[2] }); return; } }
      else { if (slow && t.kind === 'building') { const n = this.acquire(u, u.def.los * 0.8); if (n && n.kind === 'unit' && (u.breach !== t.id || this.gap(u, n) <= (this.attackFor(u, n)?.range || 0))) u.eng = n.id; } if (this.fight(u, t, u.stance !== 'hold')) return; u.eng = 0; }
    }
    if (!o) {
      this.setAnim(u, 'idle');
      if (slow && !u.def.tags.includes('civil') && u.type !== 'explorer') { const t = this.acquire(u, u.stance === 'aggressive' ? u.def.los : u.def.r?.range || 4); if (t && t.kind === 'unit') { u.post ||= [u.x, u.z, u.o || 0]; u.eng = t.id; } else if (u.post) { const q = u.post; u.post = null; if (Mh.hypot(u.x - q[0], u.z - q[1]) > 2) this.setOrder(u, { t: 'move', x: q[0], z: q[1], o: q[2] }); } }
      return;
    }
    switch (o.t) {
      case 'route': return routeSchritt(this, u, o);
      case 'bord': return bordSchritt(this, u, o); case 'laden': return ladeSchritt(this, u, o); case 'landen': return landeSchritt(this, u, o);
      case 'move': case 'amove': case 'patrol': {
        if (o.t !== 'move' && slow) { const t = this.acquire(u, u.def.los); if (t) { u.eng = t.id; u.key = ''; return; } }
        const d = Mh.hypot(o.x - u.x, o.z - u.z);
        this.setAnim(u, 'walk');
        const end = (d < 0.25 && (u.o || 0) === (o.o || 0)) || this.goto(u, o.x, o.z, 0, o.speed && d < 25 ? o.speed : 0);
        if (Mh.hypot(u.x - u.px, u.z - u.pz) < 0.02) u.stuck++; else if (u.stuck > 0) u.stuck -= 0.5;
        if (u.stuck > 16) { u.stuck = 0; u.key = ''; u.repath = 0; u.tries = (u.tries || 0) + 1; }
        if (end && (u.key || d < 0.25) || u.tries > 3) {
          if (o.t === 'patrol') { this.setOrder(u, { t: 'patrol', x: o.bx, z: o.bz, o: o.bo, bx: o.x, bz: o.z, bo: o.o }); return; }
          if (o.dir != null) u.dir = o.dir;
          this.next(u);
        }
        return;
      }
      case 'attack': {
        const t = this.ents.get(o.id);
        if (!t || !this.fight(u, t)) { this.next(u); if (!u.order && u.type !== 'settler') { const n = this.acquire(u, u.def.los); if (n && n.kind === 'unit') u.eng = n.id; } }
        return;
      }
      case 'gather': return this.gather(u, o);
      case 'build': return this.build(u, o);
      case 'garrison': {
        const b = this.ents.get(o.id);
        if (!b || this.room(b) <= 0 || u.tries > 5) return this.goBack(u);
        if (this.approach(u, b, 0.6)) this.enter(u, b); return;
      }
      case 'treasure': {
        const t = this.ents.get(o.id);
        if (!t) return this.next(u);
        const g = t.guards.map((i) => this.ents.get(i)).filter(Boolean);
        if (g.length && Mh.hypot(u.x - t.x, u.z - t.z) < 13) { this.fight(u, g[0]); return; }
        if (this.gap(u, t) > 0.6) { this.setAnim(u, 'walk'); this.goto(u, t.x, t.z, t.id); return; }
        const p = this.players[u.owner];
        if (t.res === 'xp') this.xp(p, t.amt); else p[t.res] += t.amt; p.stats.treasures++;
        this.removeEnt(t, this.treasures); this.emit('treasure', { p: u.owner, res: t.res, amt: t.amt, x: t.x, z: t.z, id: t.id });
        return this.next(u);
      }
    }
  }
  /** Feldscher: heilt im Vorbeigehen den Schwächsten in Reichweite und sucht ohne Befehl selbst nach Verwundeten. */
  heal(u, slow) {
    if (slow) {
      let best = null, bs = 1; u.pat = 0;
      this.near(u.x, u.z, u.order ? HEAL.range : HEAL.seek, (t) => {
        if (t === u || t.owner !== u.owner || t.hp >= t.maxHp || t.def.see || t.def.tags.includes('artillery')) return;
        const d = Mh.hypot(t.x - u.x, t.z - u.z); if (d > (u.order ? HEAL.range : HEAL.seek)) return;
        const s = t.hp / t.maxHp + d * 0.03 - 0.5; if (s < bs) { bs = s; best = t; }
      });
      if (best) u.pat = best.id;
    }
    const t = u.pat && this.ents.get(u.pat); if (!t || t.hp >= t.maxHp) { u.pat = 0; return false; }
    const d = Mh.hypot(t.x - u.x, t.z - u.z);
    if (d <= HEAL.range) {
      t.hp = Math.min(t.maxHp, t.hp + (this.tick - (t.hit || -999) > 60 ? HEAL.calm : HEAL.fight) * DT);
      if ((this.tick + u.id) % 14 === 0) this.emit('heal', { x: t.x, z: t.z });
      if (u.order) return false;
      this.turn(u, Mh.atan2(t.x - u.x, t.z - u.z), 0.2); this.setAnim(u, 'gather'); return true;
    }
    if (u.order || u.stance === 'hold' || d > HEAL.seek) return false;
    this.setAnim(u, 'walk'); this.goto(u, t.x, t.z, t.id); return true;
  }
  approach(u, t, reach) {
    if (!u.o && this.gap(u, t) <= reach) { u.path = null; u.stuck = 0; this.turn(u, Mh.atan2(t.x - u.x, t.z - u.z), 0.3); return true; }
    this.setAnim(u, 'walk');
    const end = this.goto(u, t.x, t.z, t.id); if (end && !u.o && this.gap(u, t) <= reach + 0.15) { u.path = null; u.stuck = 0; return true; } // näher führt kein Weg heran, etwa neben schon Arbeitenden
    if (Mh.hypot(u.x - u.px, u.z - u.pz) < 0.02) u.stuck++; else if (u.stuck > 0) u.stuck -= 0.5;
    if (u.stuck > 24 || (end && u.key)) { u.stuck = 0; u.key = ''; u.tries = (u.tries || 0) + 1; }
    return false;
  }
  gather(u, o) {
    let t = this.ents.get(o.id); const p = this.players[u.owner];
    if (t) { o.res = t.res || t.def?.gather; o.rt = t.type; o.x = t.x; o.z = t.z; }
    if (u.tries > 3) { u.tries = 0; o.skip = o.id; t = null; }
    if (t && t.kind === 'building' && (!t.done || (t.workers >= (t.def.jobs || 10) && !o.on))) t = null;
    if (!t) {
      u.last = null;
      const n = this.nearestRes(u.x, u.z, o.res, 26, o.rt, o.skip, u.owner);
      if (!n) return this.next(u);
      this.setOrder(u, { t: 'gather', id: n.id, skip: o.skip }); return;
    }
    u.last = o.res ? { res: o.res } : null; if (t.feld) return feldArbeit(this, u, o, t); if (hatPlaetze(t)) return berufsArbeit(this, u, o, t);
    if (t.type === 'deer' && !t.dead && this.gap(u, t) < 8) { // Jagd: aus der Entfernung erlegen
      u.path = null; this.turn(u, Mh.atan2(t.x - u.x, t.z - u.z), 0.4); this.setAnim(u, 'fire');
      if (this.tick - u.at === 12) { t.dead = true; t.tod = this.tick; this.emit('shot', { x: u.x, z: u.z, dir: u.dir, id: u.id, tx: t.x, tz: t.z }); }
      return;
    }
    const reach = (t.kind === 'building' ? 0.6 : 0.75) /* auch schräg neben dem Strauch, sonst stehen Siedler dort fest */ + (o.on ? 0.7 : 0); // wer schon arbeitet, darf etwas ausweichen
    o.on = false;
    if (!this.approach(u, t, reach)) return;
    if (u.queue.length) return this.next(u);
    o.on = true; u.tries = 0;
    let rate, anim;
    if (t.def?.jobs) { t.cnt = (t.cnt || 0) + 1; this.setAnim(u, t.eff ? t.def.anim : 'idle'); if (t.owner !== u.owner) this.next(u); return; }
    if (t.kind === 'building') { return this.next(u); } rate = RESOURCES[t.type].rate; anim = RESOURCES[t.type].anim;
    this.setAnim(u, anim);
    let g = rate * p.gather[o.res] * DT * (this.sb?.gather || 1) * (1 + p.w.zuf * 0.2) * (p.w.zieh.length ? zug(p, o.res, t.x, t.z) : 1);
    if (t.kind === 'res') { const k = Math.min(rate * DT, t.amount); if (!this.sb?.infinite || t.type === 'crate') t.amount -= k; if (t.type === 'crate') g = k; if (t.amount <= 0.001) this.removeRes(t); }
    p[o.res] += g; p.stats.gathered += g; zaehle(this, p, 'e', o.res, g); if (o.res === 'food' && t.kind === 'res' && t.type !== 'crate') sorte(p, this, t.type);
  }
  /** Nächstes Vorkommen mit freiem, zugänglichem Platz; von = Standort des Siedlers, wenn um einen anderen Punkt gesucht wird */
  nearestRes(x, z, res, max, prefer, skip, owner, von = null) {
    if (!res) return null; // Ziel verschwand vor dem ersten Schritt
    let best = null, bd = max, um = false; const P = this.path, who = P.who; P.who = owner;
    for (const r of this.res) {
      if (r.res !== res || r.id === skip || (this.laender > 1 && getrennt(this, von ? von.x : x, von ? von.z : z, r.x, r.z)) || (this.plaetze.has(r.id) && istVoll(this, r))) continue;
      const d = Mh.hypot(r.x - x, r.z - z) + (prefer && r.type !== prefer ? 6 : 0) - (r.dead ? 5 : 0); // erst das erlegte Tier bergen, dann das nächste schießen
      if (d >= bd) continue; if (hatPlaetze(r)) { if (!um) { um = true; P.umkreis(von ? von.x : x, von ? von.z : z); } if (!zugang(this, r)) continue; } bd = d; best = r;
    }
    P.who = who;
    for (const b of this.buildings) if (b.owner === owner && b.done && b.def.gather === res && b.workers < 10 && !(this.laender > 1 && getrennt(this, x, z, b.x, b.z))) { const d = Mh.hypot(b.x - x, b.z - z) + 4; if (d < bd) { bd = d; best = b; } }
    return best;
  }
  build(u, o) {
    const b = this.ents.get(o.id), p = this.players[u.owner];
    if (!b || (b.done && b.hp >= b.maxHp && !b.umbau && !b.brand) || u.tries > 5) return this.next(u);
    if (!this.approach(u, b, u.anim === 'build' || u.anim === 'giessen' ? 1.2 : 0.6)) return;
    if (u.type === 'wagon') { if (!b.done) { b.auto = true; this.removeEnt(u, this.units); } else this.next(u); return; } // der Wagen geht im Bau auf
    this.setAnim(u, b.brand ? 'giessen' : 'build'); if (b.brand) return; // löschen, siehe ereignis.js
    if (b.umbau) { b.builders++; ausbauSchritt(this, b, DT * (b.builders === 1 ? 1 : 0.6) * this.rules.build); return; }
    if (b.done) { // Reparatur
      if (p.wood < 0.05) return this.next(u);
      p.wood -= 0.02 * 3; b.hp = Math.min(b.maxHp, b.hp + 25 * DT); return;
    }
    b.builders++;
    this.raise(b, (DT / b.def.time) * (b.builders === 1 ? 1 : 0.6) * this.rules.build);
  }
  raise(b, k) {
    const p = this.players[b.owner];
    b.prog += k; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * k);
    if (b.prog < 1) return;
    b.prog = 1; b.done = true; if (b.def.gang) gangFelder(this, b, true); if (b.feld) feldBestellt(b); this.addCap(p, this.capOf(b));
    if (b.umzug) delete b.umzug; else this.xp(p, RES.reduce((s, r) => s + (b.def.cost[r] || 0), 0) * 0.2); this.emit('built', { id: b.id, p: b.owner, wall: !!b.cells }); if (b.def.hafen) erstesSchiff(this, p, b);
    b.vor = 0; // schon verteilte Arbeitsplätze
    for (const w of this.units) if (w.order?.t === 'build' && w.order.id === b.id) {
      if (w.queue.length) { this.next(w); continue; }
      let more = null, ms = 14; // nächste Baustelle, möglichst eine ohne andere Bauleute
      for (const n of this.buildings) if (n.owner === w.owner && !n.done) { let s = Mh.hypot(n.x - w.x, n.z - w.z); if (s < ms) { for (const v of this.units) if (v !== w && v.order?.t === 'build' && v.order.id === n.id) s += 2; if (s < ms || !more) { ms = Math.min(ms, s); more = n; } } }
      const n = more ? null : b.def.gather || (b.def.jobs && b.vor < b.def.jobs) ? b : w.last && this.nearestRes(w.x, w.z, w.last.res, 26, null, 0, w.owner);
      if (n === b) b.vor++;
      this.setOrder(w, more ? { t: 'build', id: more.id } : n ? { t: 'gather', id: n.id } : null);
    }
  }

  // ---------- Gebäude ----------
  spawnFrom(b, type) {
    const r = b.rally, a = r ? Mh.atan2(r.x - b.x, r.z - b.z) : b.owner ? Math.PI : 0, d = b.size / 2 + 0.9;
    if (UNITS[type].see) { const k = b.kai || b, u = this.addUnit(type, b.owner, k.x, k.z); u.dir = ((b.rot || 0) * Math.PI) / 2; this.players[b.owner].stats.trained++; if (r) this.formation([u], { c: 'move', x: r.x, z: r.z }); else if (u.def.laden) heuert(this, this.players[b.owner], u); this.emit('stapellauf', { p: b.owner, id: u.id, b: b.id }); return u; }
    const u = this.addUnit(type, b.owner, b.x + Mh.sin(a) * d * 1.2 + (this.rand() - 0.5) * 2, b.z + Mh.cos(a) * d * 1.2 + (this.rand() - 0.5) * 2);
    this.players[b.owner].stats.trained++;
    if (r) {
      const t = r.t && this.ents.get(r.t);
      if (t && type === 'settler' && (t.kind === 'res' || t.def?.gather || t.def?.jobs)) this.setOrder(u, { t: 'gather', id: t.id });
      else this.setOrder(u, { t: 'move', x: r.x + (this.rand() - 0.5) * 2.5, z: r.z + (this.rand() - 0.5) * 2.5 });
    }
    return u;
  }
  grant(p, x) {
    if (x.give) for (const r of RES) p[r] += x.give[r] || 0;
    if (x.mods) for (const r of RES) p.gather[r] *= x.mods[r] || 1;
    if (x.dmg) p.dmg *= x.dmg;
    if (x.train) p.train *= x.train;
    if (x.hp) { p.hp *= x.hp; for (const u of this.units) if (u.owner === p.id) { const m = this.maxHp(u.type, p) * modHp(u); u.hp *= m / u.maxHp; u.maxHp = m; } }
    if (x.bhp) { p.bhp *= x.bhp; for (const b of this.buildings) if (b.owner === p.id) { b.maxHp *= x.bhp; b.hp *= x.bhp; } }
    if (x.tier) p.tier = x.tier;
    if (x.units) {
      const tc = this.buildings.find((b) => b.owner === p.id && b.type === 'towncenter');
      if (tc) for (const t in x.units) for (let i = 0; i < x.units[t]; i++) this.spawnFrom(tc, t);
    }
  }
  updateBuilding(b) {
    b.workers = b.cnt || 0; b.cnt = 0; b.builders = 0; if (b.feld && (this.tick + b.id) % 10 === 0) feldTick(this, b);
    if (!b.done) { if (this.sb && isOn(this.sb.build, b.owner)) return this.raise(b, 1); if (b.auto) this.raise(b, (DT / b.def.time) * 2); return; }
    for (const u of b.inside) u.hp = Math.min(u.maxHp, u.hp + GARRISON.heal * DT);
    const p = this.players[b.owner], q = b.queue[0]; if (b.umbau && this.sb && isOn(this.sb.build, b.owner)) ausbauSchritt(this, b, 1e6);
    if (b.def.jobs || b.def.strom || b.def.wasser) betrieb(this, b);
    if (q) {
      const need = q.unit ? UNITS[q.unit].pop * q.n : 0;
      b.blocked = q.unit && q.t + DT >= q.total && p.pop + need > p.popCap;
      if (!b.blocked) q.t += this.sb && isOn(q.unit ? this.sb.train : this.sb.tech, b.owner) ? q.total : q.tech ? DT * (1 + p.w.forschung) : q.unit && !UNITS[q.unit].tags.includes('civil') ? DT * (1 + (p.w.burg?.drill || 0) + (UNITS[q.unit].mounted ? p.w.burg?.reiter || 0 : 0)) : DT;
      if (q.t >= q.total) {
        b.queue.shift();
        if (q.unit) { for (let i = 0; i < q.n; i++) this.spawnFrom(b, q.unit); this.xp(p, 10 * q.n); this.emit('trained', { p: p.id, type: q.unit, n: q.n }); }
        if (q.tech) { p.techs.delete(q.tech + '?'); p.techs.add(q.tech); this.grant(p, TECHS[q.tech]); this.xp(p, 40); this.emit('tech', { p: p.id, tech: q.tech }); }
        if (q.age) { p.age = q.age; p.aging = false; this.grant(p, POLITICIANS[q.age][q.pol]); this.xp(p, 150); this.emit('age', { p: p.id, age: q.age }); }
      }
    }
    if (b.def.post) { const r = (b.give ||= this.rules.ships ? 'xp' : 'coin'); if (r === 'xp') this.xp(p, POST_RATE.xp * DT); else { p[r] += POST_RATE[r] * DT; p.stats.gathered += POST_RATE[r] * DT; zaehle(this, p, 'e', r, POST_RATE[r] * DT); } }
    if (b.def.atk) {
      if (b.cd > 0) { b.cd -= DT; return; }
      const a = b.def.atk; let best = null, bd = a.range + b.size / 2;
      this.near(b.x, b.z, bd, (o) => { if (o.owner !== NEUTRAL && this.hostile(b.owner, o.owner)) { const d = Mh.hypot(o.x - b.x, o.z - b.z); if (d < bd) { bd = d; best = o; } } });
      const extra = b.inside.reduce((s, u) => s + (u.def.tags.includes('civil') ? GARRISON.civil : GARRISON.inf), 0);
      if (best) { b.cd = a.cd; this.emit('shot', { x: b.x, z: b.z, dir: Mh.atan2(best.x - b.x, best.z - b.z), id: 0, b: b.id, tx: best.x, tz: best.z }); this.hurt(best, a.dmg * (stufe(b).dmg || 1) + extra, a, b); } else b.cd = 0.4;
    }
  }

  // ---------- Sicht ----------
  updateVision() {
    const v = this.vis, e = this.explored; if (this.sb?.reveal || this.schau) { v.fill(1); e.fill(1); return; } v.fill(0);
    const mark = (x, z, r) => {
      const cx = x / 2, cz = z / 2, q = r / 2, z0 = Math.max(0, (cz - q) | 0), z1 = Math.min(F - 1, Math.ceil(cz + q));
      for (let b = z0; b <= z1; b++) {
        const w = q * q - (b + 0.5 - cz) * (b + 0.5 - cz); if (w <= 0) continue;
        const s = Math.sqrt(w), x0 = Math.max(0, Math.round(cx - s)), x1 = Math.min(F - 1, Math.round(cx + s) - 1);
        for (let a = x0; a <= x1; a++) { v[b * F + a] = 1; e[b * F + a] = 1; }
      }
    };
    for (const u of this.units) if (!u.fern && this.friend(this.me, u.owner)) mark(u.x, u.z, u.def.los);
    for (const b of this.buildings) if (this.friend(this.me, b.owner)) mark(b.x, b.z, b.done ? b.def.los + b.size / 2 : 5);
  }
  /** Wechselt den Blickwinkel auf Seite i; schau: Zuschauer sehen alles */
  blick(i, schau = false) { this.me = i; this.schau = schau; this.explored.fill(0); this.updateVision(); }
  visible(x, z) { return !!this.vis[((z / 2) | 0) * F + ((x / 2) | 0)]; }
  seen(x, z) { return !!this.explored[((z / 2) | 0) * F + ((x / 2) | 0)]; }

  /** Fertige Handelsposten einer Seite, Verbündete eingeschlossen */
  posts(pid) { return this.buildings.filter((b) => b.owner < NEUTRAL && this.friend(pid, b.owner) && b.done && b.def.post).length; }
  /** Handelsmonopol: Wer genug Posten lange genug hält, gewinnt. Beendet festgefahrene Partien. */
  monopoly() {
    if (!this.rules.mono) return;
    const w = this.players.find((p) => !p.out && p.age >= MONO.age && this.tick >= this.rules.treaty * 1200 && this.posts(p.id) >= MONO.need);
    if (this.mono && this.mono.p !== w?.id) { this.emit('mono', { p: this.mono.p, on: false }); this.mono = null; }
    if (w && !this.mono) { this.mono = { p: w.id, end: this.tick + MONO.time * 20 }; this.emit('mono', { p: w.id, on: true }); }
    if (this.mono && this.tick >= this.mono.end) this.finish(this.mono.p, 'mono');
  }

  // ---------- Takt ----------
  step1() {
    if (this.over) return;
    this.tick++; this.budget = 14;
    this.rebuildHash();
    for (const u of [...this.units]) if (u.hp > 0) this.updateUnit(u);
    this.separate();
    for (const b of [...this.buildings]) if (b.hp > 0) this.updateBuilding(b);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.t += DT;
      if (p.t < p.dur) continue;
      this.projectiles.splice(i, 1);
      const by = this.ents.get(p.uid) || { owner: p.o, kind: 'gone' }, t = this.ents.get(p.target);
      const hit = t && Mh.hypot(t.x - p.tx, t.z - p.tz) < p.a.aoe + 1.2;
      this.emit('boom', { x: p.tx, z: p.tz, y: p.ty, big: p.kind === 'shell', small: p.kind === 'grenade' });
      if (hit) this.hurt(t, p.dmg, p.a, by);
      const list = []; this.near(p.tx, p.tz, p.a.aoe, (o) => { if (o !== t && this.hostile(p.o, o.owner) && Mh.hypot(o.x - p.tx, o.z - p.tz) < p.a.aoe) list.push(o); });
      for (const o of list.slice(0, 7)) this.hurt(o, p.dmg * 0.55, p.a, by);
    }
    wirtTick(this); planTick(this); if (this.tick % 20 === 0) seeTick(this);
    this.path.who = NEUTRAL;
    for (const d of (this.rehe ||= this.res.filter((r) => r.type === 'deer'))) if (d.dead) verdirbt(this, d); else { // Wild streift umher
      d.px = d.x; d.pz = d.z;
      if ((this.tick + d.id * 37) % 160 === 0) d.go = this.rand() < 0.5 ? { a: this.rand() * 6.283, t: 40 } : null;
      if (d.go && d.go.t-- > 0) { const x = d.x + Mh.sin(d.go.a) * 0.045, z = d.z + Mh.cos(d.go.a) * 0.045; d.dir = d.go.a; if (this.path.freeAt(x, z)) { d.x = x; d.z = z; } else d.go = null; }
    }
    for (let i = this.shipments.length - 1; i >= 0; i--) {
      const s = this.shipments[i]; if (laeuft(this.players[s.p], 'blockade')) continue; s.t -= DT;
      if (s.t <= 0) { this.shipments.splice(i, 1); this.grant(this.players[s.p], CARDS[s.card]); this.emit('ship', { p: s.p, card: s.card }); }
    }
    for (let i = this.respawn.length - 1; i >= 0; i--) {
      const s = this.respawn[i]; s.t -= DT;
      if (s.t <= 0) { this.respawn.splice(i, 1); const tc = this.buildings.find((b) => b.owner === s.p && b.type === 'towncenter'); if (tc) { this.addUnit('explorer', s.p, tc.x, tc.z + 4); this.emit('hero', { p: s.p }); } }
    }
    if (this.sb) sandboxTick(this); else if (this.natur) naturTick(this);
    if (this.tick % 6 === 0) this.updateVision();
    if (this.tick % 20 === 0) { this.judge(); if (this.over) return; this.monopoly(); for (const p of this.players) if (!p.out) this.xp(p, 1.4); }
    for (const a of this.ais) if (a && (this.tick + a.id * 5 + (a.id >> 2) * 2) % 20 === 0 && !this.players[a.id].out && !this.sb?.ai[a.id]?.freeze && !this.over) a.think(); // versetzt, damit kein Takt alle KIs trägt
    if (this.tick % 200 === 0) for (const p of this.players) {
      const army = this.units.reduce((s, u) => s + (u.owner === p.id && !u.def.tags.includes('civil') ? RES.reduce((q, r) => q + (u.def.cost[r] || 0), 0) : 0), 0);
      p.stats.line.push([Math.round(p.stats.gathered), army, p.pop]); if (this.sb && p.stats.line.length > 360) p.stats.line = p.stats.line.filter((_, i) => i % 2);
    }
  }
}
