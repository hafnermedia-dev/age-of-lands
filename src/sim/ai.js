// Gegner-KI: Wirtschaft, Basisbau, Truppenmischung, Angriffswellen, Verteidigung.
// Sie spielt über dieselben Befehle wie der Mensch.
import * as Mh from './mathe.js';
import { UNITS, BUILDINGS, AGES, CARDS, TECHS, TRAITS, NEUTRAL, N } from './data.js';

import { istTor, istTurm, istMauer, istHoch, treppenSeite, steigt, gangPlaetze } from './burg.js';
import { planWirtschaft, mangel } from './planer.js';
import { HAUSHALT, haushalt, siedlerZuerst, streifzug, ueberlegen } from './haushalt.js';
import { seePlan, seezug, kolonie, nurPerSchiff } from './seeplan.js';
import { getrennt } from './landung.js';
import { feldPlan, genug } from './feld.js';
import { verwalte } from './buerger.js';
import { ereignisPlan } from './ereignis.js';
import { baubar, hatWaren } from './wirtschaft.js';
import { Blick } from './blick.js';
import { trifft } from './planung.js';
import { vorausplanen, verloren, viertel, umziehen, geplant, VORAUS } from './bauplan.js';
const CAP = HAUSHALT.siedler;
const SPLIT = [{ food: 0.65, wood: 0.35, coin: 0 }, { food: 0.4, wood: 0.35, coin: 0.25 }, { food: 0.35, wood: 0.35, coin: 0.3 }, { food: 0.35, wood: 0.34, coin: 0.31 }, { food: 0.35, wood: 0.33, coin: 0.32 }];
const COUNTER = { heavy: 'skirmisher', cav: 'pikeman', light: 'hussar', artillery: 'hussar', lightcav: 'skirmisher' };

const RING = 14; // halbe Seitenlänge der Stadtmauer

/** Reihenfolge der Burggebäude des Gegners: erst was dem Heer und der Versorgung nützt */
const HOFBAU = ['burghof', 'burgbrunnen', 'bergfried', 'waffenkammer', 'vorratskeller', 'schatzkammer', 'burgkueche', 'gesindehaus', 'burgkapelle', 'kerker', 'ritterquartier', 'burgstall', 'burggarten', 'festsaal', 'herrenhaus', 'thronsaal', 'burgverwaltung'];

export class AI {
  constructor(sim, id, level) { this.s = sim; this.id = id; this.blick = new Blick(sim, id); const t = (this.T = TRAITS[sim.players[id].civ]); this.L = { ...level, first: level.first * t.first, cap: level.cap * t.cap, walls: level.walls && t.walls }; this.waves = 0; this.holz = false; this.meer = false; this.stark = false; this.wege = []; this.ruinen = []; this.umzugT = 0; this.kopf = null; this.viertelN = -99; this.zu = {}; this.dicht = {}; this.warte = null; this.attack = new Set(); this.streif = new Set(); this.streifEnde = 0; this.threat = null; const R = sim.rules; this.nextWave = Math.max(R.treaty * 60 + 10, level.first * (R.packages ? 1.6 : R.startAge ? 0.75 : R.hill ? 0.7 : 1)); this.n = 0; this.like = sim.players.map(() => 0); this.pact = 0; }
  gift(p, n) { this.like[p] += n / 100; }
  grudge(p, n) { this.like[p] -= n; }
  /** Nimmt die KI ein Bündnis an? Zählt Geschenke und Angriffe; gegen den Stärksten verbündet man sich gern, mit ihm nur gegen Tribut. */
  consider(p) { const s = this.s, top = s.players.filter((q) => !q.out).sort((a, b) => s.score(b) - s.score(a))[0].id; return this.like[p] + (top === p ? -2 : top === this.id ? 0 : 2) >= 1; }
  diplomacy() {
    const s = this.s, a = s.ally(this.id), alive = s.players.filter((q) => !q.out); if (this.n % 45 || alive.length < 3) return;
    if (!a) { if (this.n >= 180) { const o = alive.filter((q) => q.id !== this.id && !s.ally(q.id) && this.consider(q.id)).sort((x, y) => this.like[y.id] - this.like[x.id])[0]; if (o && this.do({ c: 'ally', to: o.id })) this.pact = this.n; } return; }
    this.like[a.id] = Math.max(-3, this.like[a.id] - 0.15); // Dankbarkeit verblasst
    if (this.n - this.pact > 360 && s.score(a) > s.score(s.players[this.id]) * 1.4 && this.like[a.id] < 1) this.do({ c: 'break', to: a.id });
  }
  save() { return { blick: this.blick.save(), wege: [...this.wege], ruinen: this.ruinen.map((r) => ({ ...r })), umzugT: this.umzugT, viertelN: this.viertelN, kopf: this.kopf && [...this.kopf], attack: [...this.attack], streif: [...this.streif], streifEnde: this.streifEnde, threat: this.threat, waves: this.waves, nextWave: this.nextWave, n: this.n, walling: this.walling, holz: this.holz, meer: this.meer, stark: this.stark, zu: { ...this.zu }, dicht: { ...this.dicht }, warte: this.warte && { ...this.warte }, trocken: this.sides?.map((q) => !!q.trocken), core: this.core, gates: this.sides?.map((q) => (q.gate === undefined ? 'neu' : q.gate)), said: this.said, like: this.like, pact: this.pact }; }
  load(d) { this.blick.load(d.blick); Object.assign(this, { wege: d.wege ? [...d.wege] : [], ruinen: (d.ruinen || []).map((r) => ({ ...r })), umzugT: d.umzugT || 0, viertelN: d.viertelN ?? -99, kopf: d.kopf ? [...d.kopf] : null, attack: new Set(d.attack), streif: new Set(d.streif || []), streifEnde: d.streifEnde || 0, threat: d.threat, waves: d.waves, nextWave: d.nextWave, n: d.n, walling: d.walling, holz: !!d.holz, meer: !!d.meer, stark: !!d.stark, zu: { ...d.zu }, dicht: { ...d.dicht }, warte: d.warte ? { ...d.warte } : null, said: d.said, like: d.like || this.like, pact: d.pact || 0 }); if (d.core) { this.makeSides(...d.core); d.gates.forEach((g, i) => { this.sides[i].gate = g === 'neu' ? undefined : g; if (d.trocken?.[i]) this.sides[i].trocken = true; }); } }
  /** Einmalige Ansprache des Anführers */
  say(i) { this.said ||= {}; if (this.said[i]) return; this.said[i] = true; this.s.emit('say', { p: this.id, text: this.T.say[i] }); }
  makeSides(cx, cz) {
    const m = N / 2; this.core = [cx, cz];
    this.sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort((a, b) => (b[0] - a[0]) * (m - cx) + (b[1] - a[1]) * (m - cz)).map(([nx, nz]) => ({ nx, nz, at: (i, out = 0) => [cx + nx * (RING + out) + nz * i, cz + nz * (RING + out) + nx * i] }));
  }
  /** Wartet ein Betrieb auf Holz und steht genug Heer bereit, bleiben hölzerne Truppen und Türme so lange zurück */
  spart(c) { if (!(this.holz || this.meer) || this.threat || !this.stark) return false; return (c.c === 'wall' && c.art === 'graben') || (c.c === 'build' && (c.type === 'tower' || c.type === 'foundry')) || (c.c === 'train' && UNITS[c.type]?.cost.wood > 0 && !UNITS[c.type].traegt); }
  do(c) { return this.spart(c) ? false : this.s.cmd(this.id, c); }
  attacked(t, by) {
    const h = this.home(); if (by.owner < NEUTRAL) this.grudge(by.owner, 0.004);
    if (h && Mh.hypot(t.x - h.x, t.z - h.z) < 34) this.threat = { x: by.x ?? t.x, z: by.z ?? t.z, until: this.s.tick + 160 };
  }
  verloren(b) { verloren(this, b); }
  home() { return this.s.buildings.find((b) => b.owner === this.id && b.type === 'towncenter'); }

  think() {
    const s = this.s, p = s.players[this.id], tc = this.home(); this.n++; this.blick.schau(); if (s.tick > 200) this.say(0);
    if (s.rules.diplo) this.diplomacy();
    if (!tc) { const l = s.units.filter((u) => u.owner === this.id && !u.def.tags.includes('civil') && !u.order && !u.eng).map((u) => u.id); if (l.length && this.n % 5 === 0 && s.tick >= s.rules.treaty * 1200) this.march(l); return; }
    const mine = s.units.filter((u) => u.owner === this.id), settlers = mine.filter((u) => u.type === 'settler');
    const army = mine.filter((u) => !u.def.tags.includes('civil') && u.type !== 'explorer' && !u.def.see && !u.o && !u.order?.o); // die Wache auf der Mauer bleibt dort
    const blds = s.buildings.filter((b) => b.owner === this.id), has = (t) => blds.filter((b) => b.type === t).length;
    const time = s.tick / 20, cap = Math.round(CAP[p.age] * this.L.cap);
    const nextAge = s.nextAge(p), crew = settlers.length + blds.reduce((n, b) => n + b.inside.filter((u) => u.type === 'settler').length, 0), saving = nextAge && !p.aging && crew >= cap * 0.85 && (p.age === 0 || army.length >= 6 + p.age * 3);

    // Alarm, wenn feindliche Truppen in der Stadt stehen und das eigene Heer nicht reicht
    const foes = s.units.filter((u) => s.foe(this.id, u.owner) && !u.def.see && !u.def.tags.includes('civil') && Mh.hypot(u.x - tc.x, u.z - tc.z) < (p.alarm ? 22 : 15)).length;
    const guard = army.filter((u) => Mh.hypot(u.x - tc.x, u.z - tc.z) < 25).length;
    if (p.alarm ? !foes || guard > foes * 1.5 : foes >= 4 && guard < foes) this.do({ c: 'alarm' });
    if (p.alarm) return this.military(p, tc, army, blds, saving, time);

    // Aufstieg und Siedler
    if (saving && s.can(p, nextAge.cost)) this.do({ c: 'age', b: tc.id, pol: p.age === 0 ? 1 : p.age === 2 && army.length > 14 ? 1 : 0 });
    if (crew + (tc.queue.find((q) => q.unit)?.n || 0) < cap && tc.queue.filter((q) => q.unit).length < 1) this.do({ c: 'train', b: tc.id, type: 'settler', n: p.food > 350 ? 3 : 1 });

    // Der Regent bleibt hinter den Mauern des Stadtzentrums
    const king = mine.find((u) => u.type === 'regent'); if (king && king.order?.t !== 'garrison') { if (s.room(tc) < 1) this.do({ c: 'ungarrison', b: tc.id }); this.do({ c: 'garrison', ids: [king.id], t: tc.id }); }
    for (const w of mine) if (w.type === 'wagon' && !w.order) for (const t of ['barracks', 'market', 'stable', 'house']) { if (p.age < BUILDINGS[t].age || (t !== 'house' && has(t))) continue; const at = this.spot(t, tc); if (at && this.do({ c: 'build', ids: [w.id], type: t, x: at[0], z: at[1] })) return; }
    if (s.rules.packages && this.n % 10 === 0 && !saving) for (const i of [0, 2, 1]) if (this.do({ c: 'package', i })) break;

    if (this.n % 5 === 2) { const c = ereignisPlan(s, p); if (c) this.do(c); const b = s.buildings.find((q) => q.owner === p.id && q.brand && q.brand.k > 0.15); if (b) { const da = s.units.filter((u) => u.owner === p.id && u.order?.t === 'build' && u.order.id === b.id).length, L = da < 4 ? this.pick(s.units.filter((u) => u.owner === p.id && u.type === 'settler'), b.x, b.z, 4 - da) : []; if (L.length) this.do({ c: 'smart', ids: L, t: b.id, x: b.x, z: b.z }); } }
    if (this.n % 10 === 5) { const v = p.w.stadt, k = verwalte(s, p); if (k) for (const q of ['steuer', 'ration']) if (v[q] !== k[q]) this.do({ c: 'stadt', k: q, v: k[q] }); }
    // Bauen
    const unfinished = blds.filter((b) => !b.done && !b.cells), bauten = p.age > 1 && settlers.length > 30 ? 3 : 2;
    for (const b of unfinished) if (!settlers.some((u) => u.order?.t === 'build' && u.order.id === b.id)) this.send(settlers, b, 2);
    if (unfinished.length < bauten) {
      const want = [];
      if (p.popCap < 200 && p.pop + 5 + p.age * 4 > p.popCap && !unfinished.some((b) => b.type === 'house')) want.push('house');
      const plan = geplant(p); if (time > 90 && !has('market')) want.push('market');
      if (p.age >= 1) {
        if (!has('barracks')) want.push('barracks');
        else if (has('post') < this.T.posts && time > 240 && this.spot('post', tc)) want.push('post');
        else if (!has('stable')) want.push('stable');
        const natural = s.res.filter((r) => r.res === 'food' && Mh.hypot(r.x - tc.x, r.z - tc.z) < 30).reduce((a, r) => a + r.amount, 0);
        if (natural < 1500 && has('mill') < 1 + p.age) want.push('mill');
        if (has('tower') < p.age && has('stable')) want.push('tower');
      }
      if (p.age >= 2) {
        if (!has('foundry')) want.push('foundry');
        const ore = s.res.some((r) => r.type === 'mine' && Mh.hypot(r.x - tc.x, r.z - tc.z) < 34);
        if (has('plantation') < (ore ? 1 : 2) + (p.age > 2 ? 1 : 0)) want.push('plantation');
        if (has('barracks') < 2 && p.wood > 500) want.push('barracks');
        if (p.age >= 3 && p.coin > 1500 && has('foundry') < 2) want.push('foundry');
      }
      // Häuser entstehen als Viertel: erst der Plan, dann ein Haus nach dem anderen. Was schon geplant ist, wird nicht doppelt gebaut.
      if (want[0] === 'house' && !plan.has('house') && has('house') >= VORAUS.haeuser && !this.threat && this.n - this.viertelN > 30) { this.viertelN = this.n; if (viertel(this, p, tc)) plan.add('house'); }
      const wartet = want[0] === 'house' && plan.has('house') && !this.threat; // das Holz bleibt für das nächste geplante Haus liegen
      if (plan.size) want.splice(0, 99, ...want.filter((w) => !plan.has(w) || (w === 'house' && this.threat)));
      const t = want.find((w) => s.can(p, s.cost(p, w)));
      // nur bauen, was in der Wunschliste vorn steht oder nicht mit ihr konkurriert
      if (t && ((t === want[0] && !wartet) || p.wood > 500)) { const at = this.spot(t, tc); if (at) { const w = this.pick(settlers, at[0], at[1], t === 'house' ? 1 : 3); if (w.length) this.do({ c: 'build', ids: w, type: t, x: at[0], z: at[1] }); } }
    }

    vorausplanen(this, p, tc, settlers, blds, unfinished.length < bauten, saving); if (this.n % 10 === 7 && (!saving || p.wood > 500)) umziehen(this, p, blds);
    this.stark = army.length >= 8 + p.age * 4; this.knapp = siedlerZuerst(p, crew, cap, army.length);
    const stadt = blds.filter((b) => !b.cells); haushalt(this, p, tc, settlers, stadt, saving, () => mangel(s, p, stadt));
    planWirtschaft(this, p, tc, settlers, blds.filter((b) => !b.cells), unfinished.length < bauten && !saving && !this.threat && !this.meer && (p.age < 1 || (has('barracks') > 0 && army.length >= 5 + p.age * 2)));

    seePlan(this, p, tc, settlers, blds.filter((b) => !b.cells), unfinished.length < bauten && !saving && !this.threat);
    if (this.L.walls && p.age >= 2 && has('barracks') && has('stable') && !this.threat && this.n % 3 === 0) this.walls(p, tc, settlers, blds);
    if (p.age >= 2 && this.sides && !this.walling && this.n % 3 === 1) this.burg(p, tc, blds, army);
    if (p.age >= 1 && this.sides && !this.walling && !this.threat && this.n % 12 === 5) this.brustwehr(p, settlers, blds);

    // Arbeiter verteilen
    const cnt = { food: 0, wood: 0, coin: 0 }, by = { food: [], wood: [], coin: [] };
    for (const u of settlers) if (u.order?.t === 'gather') { const e = s.get(u.order.id), r = e?.res || e?.def?.gather; if (r) { cnt[r]++; by[r].push(u); } }
    const split = { ...SPLIT[p.age] };
    if (saving) { split.wood *= 0.4; if (!nextAge.cost.coin) split.coin *= 0.3; for (const r of ['food', 'coin']) if (nextAge.cost[r] && p[r] >= nextAge.cost[r]) split[r] *= 0.35; }
    if (this.walling) split.wood += 0.1; if ((this.holz || this.meer) && !saving) split.wood += 0.14; // ein Betrieb wartet auf Holz
    if (p.food < HAUSHALT.not && p.age > 0) split.food += 0.2; if (p.wood > 900) split.wood *= 0.4; if (p.food > 1600 && !saving) split.food *= 0.6; if (p.food > 2600) split.food *= 0.5; if (p.coin > 2600) split.coin *= 0.5;
    const total = Math.max(1, settlers.length), sum = split.food + split.wood + split.coin;
    const need = (r) => (split[r] / sum) * total - cnt[r];
    for (const u of settlers) if (!u.order && !getrennt(s, u.x, u.z, tc.x, tc.z)) {
      const order = ['food', 'wood', 'coin'].sort((a, b) => need(b) - need(a));
      for (const r of order) { const n = s.nearestRes(tc.x, tc.z, r, 60, null, 0, this.id); if (n) { this.do({ c: 'gather', ids: [u.id], t: n.id }); cnt[r]++; break; } }
    }
    if (this.n % 4 === 0) {
      const o = ['food', 'wood', 'coin'].sort((a, b) => need(b) - need(a));
      if (need(o[0]) > 1.5 && need(o[2]) < -1.5 && by[o[2]].length) { const n = s.nearestRes(tc.x, tc.z, o[0], 60, null, 0, this.id); if (n) this.do({ c: 'gather', ids: [by[o[2]][0].id], t: n.id }); }
    }

    if (p.age >= 2 && army.length > 10 && army.filter((u) => u.type === 'medic').length < 2 && !tc.queue.some((q) => q.unit === 'medic')) this.do({ c: 'train', b: tc.id, type: 'medic', n: 1 });
    for (const b of blds) if (b.type === 'post' && b.done) { const r = p.wood < 300 ? 'wood' : s.rules.ships ? 'xp' : 'coin'; if (b.give !== r) this.do({ c: 'post', b: b.id, res: r }); }

    // Forschung und Lieferungen
    if (this.n % 5 === 0 && !(saving && p.age > 0)) for (const b of blds) if (b.done && b.def.techs && !b.queue.length) for (const t of b.def.techs) if (p.age >= TECHS[t].age && time > 150 && this.do({ c: 'research', b: b.id, tech: t })) break;
    if (p.ships > 0 && s.rules.ships) {
      const c = Object.keys(CARDS).filter((k) => CARDS[k].age <= p.age && !(CARDS[k].uses && p.used[k] >= CARDS[k].uses)).sort((a, b) => (CARDS[b].age * 2 + (CARDS[b].units ? 3 : 0)) - (CARDS[a].age * 2 + (CARDS[a].units ? 3 : 0)));
      if (c.length) this.do({ c: 'ship', card: c[0] });
    }

    if (this.n % 4 === 1) kolonie(this, p, tc, settlers, blds);
    this.military(p, tc, army, blds, saving, time);
    this.scout(mine.find((u) => u.type === 'explorer'), tc);
  }

  military(p, tc, army, blds, saving, time) {
    const s = this.s, foe = this.blick.truppen(); // nur was er gesehen hat
    const m = N / 2, rally = { x: tc.x + (m - tc.x) * 0.24, z: tc.z + (m - tc.z) * 0.24 };
    // Konter zur sichtbaren Truppenmischung des Gegners
    const w = { musketeer: 2, hussar: 1.2, pikeman: 0.6, skirmisher: p.age > 1 ? 1.5 : 0, dragoon: p.age > 1 ? 0.8 : 0, falconet: p.age > 1 ? 0.5 : 0, mortar: p.age > 2 ? 0.25 : 0, crossbow: p.age < 2 ? 1.2 : 0.3, grenadier: p.age > 1 ? 0.8 : 0 };
    if (this.blick.bauten().some((b) => b.type === 'wall' || b.def.gang)) { w.mortar *= 2; w.falconet *= 1.5; w.grenadier *= 1.5; }
    for (const t in this.T.w) w[t] *= this.T.w[t];
    for (const u of foe) for (const t of u.def.tags) if (COUNTER[t]) w[COUNTER[t]] += 0.18;
    const have = {}; for (const u of army) have[u.type] = (have[u.type] || 0) + 1;
    // Auf der Insel bleibt Platz für Transportschiffe frei
    const voll = p.pop > Math.min(p.popCap, 200) - 8 && nurPerSchiff(this, tc) && !blds.some((b) => b.def.werft && b.queue.length) && s.units.filter((u) => u.owner === this.id && u.def.traegt).length < 2;
    const satt = army.length >= Math.max(HAUSHALT.stehend[p.age] * this.L.heer, (this.L.wave + this.waves * this.L.wuchs) * 1.6); // Er rüstet nicht ohne Ende: genug für die nächste Welle und die Wache daheim
    if ((!saving && !voll && !satt) || this.threat) for (const b of blds) if (b.done && b.def.trains && !b.def.werft && b.type !== 'towncenter' && b.queue.length < 1) {
      const c = b.def.trains.filter((t) => p.age >= UNITS[t].age && (!this.knapp || this.threat || !UNITS[t].cost.food)).sort((x, y) => w[y] / (1 + (have[y] || 0)) - w[x] / (1 + (have[x] || 0)));
      for (const t of c) if (this.do({ c: 'train', b: b.id, type: t, n: UNITS[t].pop > 3 ? 1 : 5 })) break;
      if (!b.rally) this.do({ c: 'rally', b: b.id, x: rally.x, z: rally.z });
    }
    for (const id of this.attack) if (!s.get(id)) this.attack.delete(id);
    if (this.threat && s.tick < this.threat.until) {
      const ids = army.filter((u) => !u.eng && (!this.attack.has(u.id) || Mh.hypot(u.x - tc.x, u.z - tc.z) < 40)).map((u) => u.id);
      if (ids.length && this.n % 3 === 0) this.do({ c: 'amove', ids, x: this.threat.x, z: this.threat.z });
      return;
    }
    this.threat = null;
    if (this.n % 2 === 0 && nurPerSchiff(this, tc)) { // Inselwelt: Angriffe setzen mit Transportschiffen über
      const ruhig = army.filter((u) => !this.attack.has(u.id)), T = s.units.some((u) => u.owner === this.id && u.def.traegt); if (time > this.nextWave && T && ruhig.length >= Math.min(24, this.L.wave + this.waves * Math.min(3, this.L.wuchs)) && (time > this.nextWave + HAUSHALT.geduld || ueberlegen(this, ruhig, foe))) { this.say(1); this.waves++; this.nextWave = time + this.L.pause; const zug = this.zug(ruhig, this.L.wave + (this.waves - 1) * Math.min(3, this.L.wuchs)); zug.slice(0, 40).forEach((u) => this.attack.add(u.id)); }
      seezug(this, p, tc, army); return;
    } else if (s.laender > 1 && nurPerSchiff(this, tc)) return;
    if (this.n % 2 === 0 && s.tick >= (s.rules.treaty || 0) * 1200 && !s.hill) streifzug(this, army.filter((u) => !this.attack.has(u.id)), time, rally);
    const idle = army.filter((u) => !this.attack.has(u.id) && !this.streif.has(u.id)), h = s.hill, rush = (s.mono && !s.friend(this.id, s.mono.p)) || (h && h.p !== null && !s.friend(this.id, h.p)), size = rush ? 6 : this.L.wave + this.waves * this.L.wuchs;
    if (s.mono?.p === this.id) this.say(2);
    // Verbündeten zu Hilfe eilen
    if (!this.attack.size && idle.length >= 6 && this.n % 4 === 0) { const f = s.players.find((q) => q.id !== this.id && !q.out && s.friend(this.id, q.id) && q.hurtAt && s.tick - q.hurtAt.t < 200); if (f) { this.do({ c: 'amove', ids: idle.map((u) => u.id), x: f.hurtAt.x, z: f.hurtAt.z }); return; } }
    if (this.attack.size) {
      const g = [...this.attack].map((i) => s.get(i)), cx = g.reduce((a, u) => a + u.x, 0) / g.length, cz = g.reduce((a, u) => a + u.z, 0) / g.length;
      const val = (l) => l.reduce((a, u) => a + (u.hp / u.maxHp) * (u.def.pop || 1), 0);
      const local = foe.filter((u) => Mh.hypot(u.x - cx, u.z - cz) < 20);
      if (g.length < 4 || (local.length > 3 && val(g) < val(local) * 0.4)) { this.do({ c: 'move', ids: [...this.attack], x: rally.x, z: rally.z }); this.attack.clear(); return; }
      const st = g.filter((u) => !u.order && !u.eng);
      if (st.length) this.march(st.map((u) => u.id));
    } else if ((rush || time > this.nextWave) && idle.length >= size && (rush || time > this.nextWave + HAUSHALT.geduld || ueberlegen(this, idle, foe))) {
      this.say(1); this.waves++; this.nextWave = time + this.L.pause; (rush ? idle : this.zug(idle, size)).forEach((u) => this.attack.add(u.id)); this.march([...this.attack]);
    }
  }
  /** Wer mitzieht: von jeder Truppenart gleich viele Anteile, der Rest bewacht die Stadt */
  zug(L, n) { const z = Math.max(n, Math.round(n * this.L.schub)); if (L.length <= z) return L; const G = {}; for (const u of L) (G[u.type] ||= []).push(u); const k = z / L.length; return Object.values(G).flatMap((g) => g.slice(0, Math.max(1, Math.round(g.length * k)))); }
  march(ids) {
    const s = this.s, u = s.get(ids[0]), h = s.hill; if (!u) return;
    if (h) { // Festung nehmen und besetzt halten
      const far = ids.filter((i) => { const e = s.get(i); return Mh.hypot(e.x - h.x, e.z - h.z) > h.r - 1; }); if (far.length) this.do({ c: 'amove', ids: far, x: h.x + (u.x < h.x ? -3 : 3), z: h.z + (u.z < h.z ? -3 : 3) }); return;
    }
    const t = this.blick.ziele(); if (!t.length) return;
    // Bei mehreren Feinden zählt neben dem Weg auch die Stärke: Der Schwächere wird eher angegriffen
    const st = s.players.map((q) => s.score(q)), mx = Math.max(1, ...st), w = (b) => Mh.hypot(b.x - u.x, b.z - u.z) + ((st[b.owner] || 0) / mx) * 25; t.sort((a, b) => w(a) - w(b) || a.id - b.id);
    const post = s.mono && !s.friend(this.id, s.mono.p) && s.buildings.filter((b) => b.def.post && s.foe(this.id, b.owner)).sort((a, b) => w(a) - w(b) || a.id - b.id)[0]; /* ein Monopol wird allen gemeldet */ if (post) return this.do({ c: 'amove', ids, x: post.x, z: post.z });
    const g = this.waves > 2 ? t.find((b) => b.type === 'towncenter') || t[0] : t[0];
    this.do({ c: 'amove', ids, x: g.x, z: g.z });
  }
  /** Stadtmauer: erst auf jeder begehbaren Seite ein Tor, dann die Lücken dazwischen. So sperrt sich die KI nie selbst aus. */
  /** Nächstes Burggebäude, dem höchstens Stein fehlt; andere Waren kauft der Gegner dafür nicht ein */
  hofwunsch(p, blds) { return HOFBAU.find((t) => !blds.some((b) => b.type === t) && baubar(this.s, p, t) && Object.entries(this.s.waren(BUILDINGS[t].waren) || {}).every(([g, n]) => g === 'stone' || (p.w.lager[g] || 0) >= n)); }
  hofbau(t, p, tc, settlers) {
    if (!t || !this.s.can(p, this.s.cost(p, t)) || !hatWaren(p, this.s.waren(BUILDINGS[t].waren)) || (this.zu[t] || 0) > 0) return false; const at = this.spot(t, tc); if (!at) { this.zu[t] = 8; return false; }
    const w = this.pick(settlers, at[0], at[1], 3); return w.length > 0 && !!this.do({ c: 'build', ids: w, type: t, x: at[0], z: at[1] });
  }
  /** Steht die Burgmauer, kommt zwei Felder davor ein Wassergraben; über jedem Tor zuerst die Zugbrücke, damit niemand eingesperrt ist */
  graben(p, settlers, blds) {
    const s = this.s; if (p.wood < 220 || blds.some((b) => b.cells && !b.done)) return; const own = (x, z) => s.wallAt(x, z, this.id, true), W = RING + 2;
    const zieh = (a, b, n) => { const w = this.pick(settlers, a[0], a[1], n); return w.length && this.do({ c: 'wall', art: 'graben', ids: w, x: a[0], z: a[1], x1: b[0], z1: b[1] }); }, geht = (q, i) => this.frei('graben', ...q.at(i, 2));
    if (!this.sides.every((q) => q.gate == null || istTor(s.wallAt(...q.at(q.gate), this.id) || {}))) return;
    for (const q of this.sides) {
      if (q.gate == null || q.trocken) continue; const w = own(...q.at(q.gate, 2)); if (w && istTor(w)) continue;
      if (s.gateSpan(w)) return void this.do({ c: 'gate', b: w.id });
      if (![-1, 0, 1].every((k) => own(...q.at(q.gate + k, 2)) || geht(q, q.gate + k))) { q.trocken = true; continue; } // kein Platz für die Brücke: diese Seite bleibt ohne Graben
      if (zieh(q.at(q.gate - 1, 2), q.at(q.gate + 1, 2), 2)) return;
    }
    for (const q of this.sides) if (!q.trocken && q.gate != null) for (let i = -W; i <= W; i++) {
      if (own(...q.at(i, 2)) || !geht(q, i)) continue; let j = i; while (j < W && j - i < 9 && !own(...q.at(j + 1, 2)) && geht(q, j + 1)) j++;
      if (zieh(q.at(i, 2), q.at(j, 2), 3)) return;
    }
  }
  /** Wächst ein Stück trotz Arbeitern rund 40 Sekunden lang nicht, steht es zwischen Bäumen: aufgeben und die Stelle drei Minuten meiden */
  haengt(b) {
    const w = this.warte; if (w?.id !== b.id || w.prog !== b.prog) { this.warte = { id: b.id, prog: b.prog, k: 0 }; return false; }
    if (++w.k < 14) return false; this.warte = null; for (const [x, z] of b.cells) this.dicht[(z | 0) * N + (x | 0)] = this.n + 180; return true;
  }
  frei(type, x, z) { return !(this.dicht[(z | 0) * N + (x | 0)] > this.n) && this.s.canPlace(type, x, z); }
  walls(p, tc, settlers, blds) {
    const s = this.s, open = blds.filter((b) => b.cells && !b.done);
    if (open.length) { if (this.haengt(open[0])) return void this.do({ c: 'delete', t: open[0].id }); if (settlers.filter((u) => u.order?.t === 'build' && s.get(u.order.id)?.cells).length < 2) this.send(settlers, open[0], 2); return; }
    this.walling = true; if (p.wood < 80) return; // kleine Abschnitte, damit Häuser und Truppen nicht warten müssen
    const cx = (tc.x | 0) + 0.5, cz = (tc.z | 0) + 0.5, own = (x, z) => s.wallAt(x, z, this.id);
    const draw = (a, b, n) => { const w = this.pick(settlers, a[0], a[1], n); return w.length && this.do({ c: 'wall', ids: w, x: a[0], z: a[1], x1: b[0], z1: b[1] }); };
    if (!this.sides) this.makeSides(cx, cz);
    for (const q of this.sides) {
      if (q.gate === undefined) q.gate = this.gateSpot(q, tc);
      if (q.gate === null) continue;
      const w = own(...q.at(q.gate)); if (w && istTor(w)) continue;
      if (s.gateSpan(w)) { this.do({ c: 'gate', b: w.id }); return; }
      if (draw(q.at(q.gate - 1), q.at(q.gate + 1), 2)) return;
      q.gate = undefined; // Platz inzwischen verbaut: beim nächsten Mal neu suchen
      return;
    }
    if (this.sides.every((q) => q.gate === null)) { this.walling = false; return; }
    for (const q of this.sides) for (let i = -RING; i <= RING; i++) {
      if (own(...q.at(i)) || !this.frei('wall', ...q.at(i))) continue;
      let j = i; while (j < RING && j - i < 9 && !own(...q.at(j + 1)) && this.frei('wall', ...q.at(j + 1))) j++;
      if (draw(q.at(i), q.at(j), 3)) return;
    }
    this.walling = false; // Ring steht
  }
  /** Steht der Ring, wird er nach und nach zur begehbaren Burgmauer: Stücke verstärken, Treppen an den Toren, Türme, Wachen */
  burg(p, tc, blds, army) {
    const ring = !blds.some((b) => b.type === 'wall' || b.type === 'gate'), ziel = ring || blds.filter(istMauer).length > 40 ? this.hofwunsch(p, blds) : null;
    const s = this.s, stein = p.w.lager.stone || 0, dist = (b, o) => Mh.hypot(b.x - o.x, b.z - o.z), T = blds.filter((b) => b.type === 'treppe'), tore = blds.filter((b) => b.type === 'burgtor'), M = blds.filter((b) => b.done && istMauer(b));
    if (this.threat) return this.wache(blds, army);
    if (stein < Math.max(24, ziel ? BUILDINGS[ziel].waren.stone : 0) && p.coin > 450 && this.do({ c: 'ware', g: 'stone', n: 10, buy: true })) return; // was der Steinbruch nicht liefert, kommt vom Markt
    if (T.some((b) => !b.done)) { const b = T.find((q) => !q.done); if (!s.units.some((u) => u.owner === this.id && u.order?.t === 'build' && u.order.id === b.id)) { const u = s.units.find((q) => q.owner === this.id && q.type === 'settler' && q.order?.t !== 'build'); if (u) this.do({ c: 'smart', ids: [u.id], t: b.id }); } }
    else if (stein >= 6 && T.length < Math.min(4, Math.floor(M.length / 5))) { // eine Treppe je fünf Stücke, immer auf der Stadtseite
      const nah = (b) => Math.min(99, ...tore.map((t) => dist(t, b)));
      for (const b of M.filter((q) => !T.some((t) => dist(t, q) < 10)).sort((c, d) => nah(c) - nah(d) || c.id - d.id).slice(0, 12)) { const q = treppenSeite(s, b); if (q && Mh.hypot(b.x + q[0] * 2 - tc.x, b.z + q[1] * 2 - tc.z) < dist(b, tc) && this.do({ c: 'treppe', b: b.id })) return; }
    }
    const t = blds.filter((b) => istTurm(b));
    if (stein >= 16 && T.length && t.length < Math.min(2 + p.age * 2, Math.floor(M.length / 8))) {
      const b = M.filter((q) => !t.some((o) => dist(o, q) < 7) && !tore.some((o) => dist(o, q) < 2.5) && !T.some((o) => dist(o, q) < 2.5)).sort((c, d) => dist(d, tc) - dist(c, tc) || c.id - d.id)[0];
      if (b && (t.length % 2 ? ['kanonenturm', 'rundturm', 'mauerturm'] : ['mauerturm']).some((art) => this.do({ c: 'turm', b: b.id, art }))) return;
    }
    const alt = blds.filter((b) => b.done && (b.type === 'wall' || b.type === 'gate')), q = this.sides.find((o) => o.gate != null);
    const leute = s.units.filter((u) => u.owner === this.id && u.type === 'settler'); if (ziel && this.hofbau(ziel, p, tc, leute)) return;
    if (!alt.length) { if (!this.hoeher(p, tc, q, blds)) this.graben(p, leute, blds); }
    else if (stein >= 8 && p.wood > 120) { // vom Haupttor aus nach beiden Seiten, damit der Wehrgang zusammenhängt
      const [x, z] = q ? q.at(q.gate) : [tc.x, tc.z]; alt.sort((c, d) => Mh.hypot(c.x - x, c.z - z) - Mh.hypot(d.x - x, d.z - z) || c.id - d.id); for (let i = 0; i < 4 && i < alt.length; i++) if (!this.do({ c: 'staerken', b: alt[i].id })) break;
    }
    this.wache(blds, army);
  }
  /** Ist viel Stein übrig, wächst die Mauer rund um das Haupttor zur hohen Mauer */
  hoeher(p, tc, q, blds) {
    if ((p.w.lager.stone || 0) < 70 || p.wood < 380 || blds.filter(istHoch).length >= 24) return false; const [x, z] = q ? q.at(q.gate) : [tc.x, tc.z], d = (b) => Mh.hypot(b.x - x, b.z - z);
    const b = blds.filter((o) => o.done && o.def.gang === 1 && !istHoch(o) && d(o) < 14).sort((a, c) => d(a) - d(c) || a.id - c.id)[0]; return !!b && !!this.do({ c: 'erhoehen', b: b.id });
  }
  /** Brustwehr: zwei kurze niedrige Mauern vor jedem Tor, hinter denen Schützen in Deckung stehen. Das Tor selbst bleibt frei. */
  brustwehr(p, settlers, blds) {
    if ((p.w.lager.stone || 0) < 12 || p.wood < 260 || blds.some((b) => b.cells && !b.done)) return;
    for (const q of this.sides) {
      if (q.gate == null || (q.brust || 0) > 1) continue; const t = q.brust ? 1 : -1, F = [2, 3, 4, 5].map((k) => q.gate + t * k); q.brust = (q.brust || 0) + 1;
      if (!F.every((i) => this.frei('niedermauer', ...q.at(i, 6)))) continue; const a = q.at(F[0], 6), b = q.at(F[3], 6), w = this.pick(settlers, a[0], a[1], 2);
      if (w.length && this.do({ c: 'wall', art: 'niedermauer', ids: w, x: a[0], z: a[1], x1: b[0], z1: b[1] })) return;
    }
  }
  /** Bis zu acht Schützen halten den Wehrgang über den Treppen */
  wache(blds, army) {
    const s = this.s, T = blds.filter((b) => b.type === 'treppe' && b.done), da = s.units.filter((u) => u.owner === this.id && (u.o || u.order?.o)).length, frei = army.filter((u) => u.def.r && steigt(u) && !u.eng && !u.order && !this.attack.has(u.id));
    if (!T.length || da >= Math.min(8, T.length * 3) || frei.length < 5) return; const t = T[da % T.length], x = t.cells[0][0] - t.axis[0], z = t.cells[0][1] - t.axis[1], L = gangPlaetze(s, x, z, 7), f = L[2 + (da % Math.max(1, L.length - 2))];
    if (f) this.do({ c: 'move', ids: [frei[0].id], x: f[0], z: f[1], o: 1 });
  }
  /** Platz für ein Tor, das innen und außen begehbar ist und zur Kartenmitte führt. */
  gateSpot(q, tc) {
    const s = this.s, P = s.path; P.who = this.id; const seen = P.flood(tc.x, tc.z), on = (x, z) => seen[(z | 0) * N + (x | 0)];
    for (let k = 0; k < 2 * RING - 5; k++) {
      const i = (k % 2 ? 1 : -1) * Math.ceil(k / 2), l = [-1, 0, 1]; P.who = this.id;
      if (!l.every((a) => s.canPlace('wall', ...q.at(i + a)) && [-2, -1, 1, 2].every((o) => P.freeAt(...q.at(i + a, o))))) continue;
      if (on(...q.at(i, 2)) && on(...q.at(i, -2))) return i;
    }
    return null;
  }
  /** Der Kundschafter birgt gesehene Schätze und erkundet sonst das Land. Verwundet erholt er sich wie jeder andere im Stadtzentrum. */
  scout(e, tc) {
    const drin = tc.inside.find((u) => u.type === 'explorer'); if (drin && drin.hp >= drin.maxHp && !tc.inside.some((u) => u.type === 'regent') && !this.s.players[this.id].alarm) return void this.do({ c: 'ungarrison', b: tc.id });
    if (!e || e.order || e.eng) return;
    if (e.hp < e.maxHp * 0.45 && this.s.room(tc) > 0) return void this.do({ c: 'garrison', ids: [e.id], t: tc.id });
    const t = this.s.treasures.filter((q) => this.blick.war(q.x, q.z) && !getrennt(this.s, e.x, e.z, q.x, q.z) && q.guards.filter((g) => this.s.get(g)).length < 3).sort((a, b) => Mh.hypot(a.x - e.x, a.z - e.z) - Mh.hypot(b.x - e.x, b.z - e.z))[0];
    if (t && Mh.hypot(t.x - tc.x, t.z - tc.z) < 75) return void this.do({ c: 'smart', ids: [e.id], t: t.id, x: t.x, z: t.z });
    const o = this.blick.kundschaft(e, tc); if (o) this.do({ c: 'move', ids: [e.id], x: o.x, z: o.z });
  }
  pick(settlers, x, z, n) { return [...settlers].filter((u) => u.order?.t !== 'build' && u.order?.t !== 'bord' && !getrennt(this.s, u.x, u.z, x, z)).sort((a, b) => Mh.hypot(a.x - x, a.z - z) - Mh.hypot(b.x - x, b.z - z)).slice(0, n).map((u) => u.id); }
  send(settlers, b, n) { const ids = this.pick(settlers, b.x, b.z, n); if (ids.length) this.do({ c: 'smart', ids, t: b.id, x: b.x, z: b.z }); }
  /** Freier Platz so nah wie möglich an einer Stelle, nicht auf einer Straße */
  nahe(type, x, z, weit = 18) {
    const s = this.s; for (let r = 0; r <= weit; r += 1.5) for (let k = 0, n = r ? Math.ceil(r * 3) : 1; k < n; k++) { const a = (k / n) * 6.283, q = s.snap(type, x + Mh.sin(a) * r, z + Mh.cos(a) * r); if (this.platz(type, ...q)) return q; } return null;
  }
  platz(type, x, z, rand = 1) { const s = this.s, m = BUILDINGS[type].size / 2, h = this.home(); if (!s.canPlace(type, x, z, rand) || (h && getrennt(s, h.x, h.z, x, z)) || s.buildings.some((b) => istTor(b) && Mh.hypot(b.x - x, b.z - z) < m + 4) || s.players[this.id].w.plan?.some((q) => trifft(q, type, x, z))) return false; for (let b = 0.5 - m; b < m; b++) for (let a = 0.5 - m; a < m; a++) if (s.weg[((z + b) | 0) * N + ((x + a) | 0)]) return false; return true; }
  spot(type, tc) {
    if (type === 'post') { // nächster freier Handelsplatz ohne Feinde in der Nähe
      const q = this.s.sites.filter((o) => this.blick.war(o.x, o.z) && this.s.canPlace('post', o.x, o.z) && !getrennt(this.s, tc.x, tc.z, o.x, o.z) && !this.s.closed(this.id, o.x, o.z) && !this.s.units.some((u) => this.s.hostile(this.id, u.owner) && Mh.hypot(u.x - o.x, u.z - o.z) < 14)).sort((a, b) => Mh.hypot(a.x - tc.x, a.z - tc.z) - Mh.hypot(b.x - tc.x, b.z - tc.z))[0];
      return q ? [q.x, q.z] : null;
    }
    let ersatz = null; const s = this.s, front = Mh.atan2(N / 2 - tc.x, N / 2 - tc.z), mil = ['barracks', 'stable', 'tower', 'foundry'].includes(type), r0 = type === 'house' ? 8 : 7;
    const weit = BUILDINGS[type].kat && !mil && type !== 'house' ? 46 : 30; // Betriebe dürfen weiter hinaus, dort mit engeren Winkeln
    for (let r = r0; r < weit; r += 1.5) for (let k = 0, n = r < 20 ? 14 : 26; k < n; k++) {
      const a = front + (mil ? 0 : Math.PI) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (r < 20 ? 0.42 : 0.24), [x, z] = s.snap(type, tc.x + Mh.sin(a) * r, tc.z + Mh.cos(a) * r);
      if (this.platz(type, x, z)) { const f = BUILDINGS[type].feld; if (!f) return [x, z]; const F = feldPlan(s, type, x, z, 0, s.players[this.id].w.plan); if (F.frei >= f[0] * f[1] * 0.75) return [x, z]; if (genug(type, F)) ersatz ||= [x, z]; } // Höfe dorthin, wo Platz für das ganze Feld ist
    }
    return ersatz;
  }
}
