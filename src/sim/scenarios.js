// Missionen: Ausgangslage, Ziele und Auslöser. Der Fortschritt steht in sim.sc und wird mitgespeichert,
// deshalb liegen in v nur einfache Werte (Kennungen, Zahlen), nie Objekte der Simulation.
import * as Mh from './mathe.js';
import { UNITS, NEUTRAL, N } from './data.js';

const M = N / 2, min = (s) => s.tick / 1200, sec = (s) => s.tick / 20;
const home = (s, o) => s.buildings.find((b) => b.owner === o && b.type === 'towncenter');
const alive = (s, ids) => ids.filter((i) => s.get(i) || s.buildings.some((b) => b.inside.some((u) => u.id === i)) || s.units.some((b) => b.inside?.some((u) => u.id === i))).length;
const say = (s, who, text) => s.emit('story', { who, text });
const look = (s, x, z) => s.emit('look', { x, z });
const mmss = (t) => `${(t / 60) | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Stellt Truppen in Reihen auf: vorn die ersten Typen der Liste, hinten die letzten. a: Blickrichtung */
function army(s, o, list, x, z, a = 0, wide = 12) {
  const ids = [], fx = Mh.sin(a), fz = Mh.cos(a); let back = 0;
  for (const [type, n] of Object.entries(list)) {
    const gap = UNITS[type].tags.includes('artillery') ? 2.6 : UNITS[type].mounted ? 1.35 : 0.95;
    for (let i = 0; i < n; i += wide) {
      const row = Math.min(wide, n - i);
      for (let k = 0; k < row; k++) { const e = (k - (row - 1) / 2) * gap, u = s.addUnit(type, o, x + fz * e - fx * back, z - fx * e - fz * back); u.dir = a; ids.push(u.id); }
      back += gap + 0.2;
    }
  }
  return ids;
}
/** Setzt ein fertiges Gebäude auf den nächsten freien Platz. */
function place(s, type, o, x, z) {
  for (let r = 0; r < 14; r += 0.7) for (let k = 0; k < 12; k++) { const [a, b] = s.snap(type, x + Mh.cos(k * 0.52) * r, z + Mh.sin(k * 0.52) * r); if (s.canPlace(type, a, b, r < 9 ? 1 : 0)) return s.addBuilding(type, o, a, b, true).id; }
  return 0;
}
/** Mauerring mit einem Tor je begehbarer Seite */
function ring(s, o, cx, cz, r) {
  cx = (cx | 0) + 0.5; cz = (cz | 0) + 0.5; const at = (q, i) => [[r, i], [-r, i], [i, r], [i, -r]][q].map((v, k) => v + (k ? cz : cx));
  for (let q = 0; q < 4; q++) for (let i = -r; i <= r; i++) { const [x, z] = at(q, i); if (s.canPlace('wall', x, z)) s.addBuilding('wall', o, x, z, true); }
  for (let q = 0; q < 4; q++) for (const i of [0, 2, -2, 4, -4]) { const b = s.wallAt(...at(q, i), o), g = b && s.gateSpan(b); if (g) { for (const w of g.walls) { s.setCells(w, 0); s.removeEnt(w, s.buildings); } s.addBuilding('gate', o, b.x, b.z, true, g.walls.map((w) => [w.x, w.z]), g.axis); break; } }
}
const march = (s, ids, x, z) => { for (const i of ids) { const u = s.get(i); if (u) u.hunt = [x, z]; if (u) s.setOrder(u, { t: 'amove', x: x + (i % 5) - 2, z: z + ((i * 3) % 5) - 2, dir: null }); } };
const count = (s, type) => s.buildings.filter((b) => b.owner === 0 && b.type === type && b.done).length;
/** Punkte entlang des Weges von a nach b */
function along(s, a, b, ks) { s.path.who = 0; const p = [[a.x, a.z], ...(s.path.find(a.x, a.z, b.x, b.z) || [])], L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Mh.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return ks.map((k) => { const d = k * L[L.length - 1]; let i = 1; while (i < p.length - 1 && L[i] < d) i++; const t = (d - L[i - 1]) / Math.max(0.01, L[i] - L[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; }); }

const solo = { ai: [false, false], start: 'standard', level: 'normal' };
const HERO = 'Kapitänin Falk', AIDE = 'Verwalter Reuter', FOE = 'Baron von Rabenau';

export const SCENARIOS = {
  // ---------- Kampagne ----------
  k1: {
    group: 'kampagne', name: '1. Die Landung', brief: 'Nach neun Wochen auf See erreicht Kapitänin Ines Falk die Küste. Es gibt frisches Wasser, Wild und dunklen Wald, aber auch Rauch über den Hügeln, den niemand von ihren Leuten entzündet hat.',
    opts: { ...solo, seed: 12, civs: ['nordmark', 'sahran'], names: ['Kolonie Falkenruh', 'Räuber'], rules: { win: 'none', mono: false, bare: [false, true], endAge: 1 } },
    setup() {},
    goals: [
      { id: 'house', text: 'Errichtet 2 Wohnhäuser', check: (s) => count(s, 'house') >= 2, show: (s) => `${Math.min(2, count(s, 'house'))}/2` },
      { id: 'age', text: 'Steigt in die Handelszeit auf', check: (s) => s.players[0].age >= 1 },
      { id: 'raid', text: 'Wehrt die Räuber ab', from: (s, v) => !!v.raid, check: (s, v) => v.raid && !alive(s, v.raid) },
      { id: 'chest', opt: true, text: 'Bergt 2 Schätze', check: (s) => s.players[0].stats.treasures >= 2, show: (s) => `${Math.min(2, s.players[0].stats.treasures)}/2` },
    ],
    events: [
      { when: (s) => sec(s) > 3, do: (s) => say(s, HERO, 'Hier bleiben wir. Schickt die Siedler zu den Beeren und in den Wald, die Nächte werden kalt.') },
      { when: (s) => count(s, 'house') >= 1, do: (s) => say(s, AIDE, 'Das erste Dach steht. Noch eines, dann schläft niemand mehr unter Segeltuch.') },
      { when: (s) => s.players[0].age >= 1, do: (s, v) => { const t = home(s, 0); say(s, AIDE, 'Reiter haben Bewaffnete am Fluss gesehen! Hier sind fünf Musketiere von den Schiffen.'); army(s, 0, { musketeer: 5 }, t.x + 4, t.z + 5); v.raid = army(s, NEUTRAL, { outlaw: 8 }, M, M); march(s, v.raid, t.x, t.z); look(s, M, M); } },
    ],
  },
  k2: {
    group: 'kampagne', name: '2. Der Wagenzug', brief: 'Falkenruh wächst, doch das Hinterland gehört den Räubern. Drei Bauwagen sollen den alten Handelsplatz jenseits des Flusses erreichen und dort eine Niederlassung gründen. Der Weg führt durch dichten Wald.',
    opts: { ...solo, seed: 4, civs: ['nordmark', 'sahran'], names: ['Kolonie Falkenruh', 'Räuber'], rules: { win: 'none', mono: false, bare: [false, true], startAge: 1, endAge: 1, ships: false } },
    setup(s, v) {
      const t = home(s, 0), far = [...s.sites].sort((a, b) => Mh.hypot(b.x - t.x, b.z - t.z) - Mh.hypot(a.x - t.x, a.z - t.z))[0];
      v.to = [far.x, far.z]; s.sc.marks = [v.to]; v.wagons = army(s, 0, { wagon: 3 }, t.x + 6, t.z - 2, 0, 1); army(s, 0, { musketeer: 8, crossbow: 5, medic: 1 }, t.x + 9, t.z - 3);
      v.spots = along(s, { x: t.x + 6, z: t.z - 6 }, far, [0.35, 0.62, 0.86]); v.in = 0; v.hit = 0;
    },
    goals: [
      { id: 'go', text: 'Bringt mindestens 2 Bauwagen zum Handelsplatz', check: (s, v) => (v.in >= 2 ? true : v.in + alive(s, v.wagons) < 2 ? 'fail' : false), show: (s, v) => `${v.in} angekommen` },
      { id: 'all', opt: true, text: 'Verliert keinen Wagen', check: (s, v) => (v.in >= 3 ? true : v.in + alive(s, v.wagons) < 3 ? 'fail' : false) },
    ],
    events: [
      { when: (s) => sec(s) > 2, do: (s, v) => { say(s, HERO, 'Die Soldaten voraus, die Wagen dahinter. Und haltet sie zusammen!'); look(s, ...v.to); } },
      ...[0, 1, 2].map((i) => ({ when: (s, v) => v.wagons.some((w) => { const u = s.get(w); return u && Mh.hypot(u.x - v.spots[i][0], u.z - v.spots[i][1]) < 17; }) || s.units.some((u) => u.owner === 0 && Mh.hypot(u.x - v.spots[i][0], u.z - v.spots[i][1]) < 11), do: (s, v) => { const [x, z] = v.spots[i], q = army(s, NEUTRAL, i === 1 ? { outlaw: 6, wolf: 4 } : { outlaw: 5 + i }, x, z); const w = v.wagons.map((k) => s.get(k)).find(Boolean); if (w) march(s, q, w.x, w.z); say(s, i ? AIDE : HERO, ['Ein Hinterhalt! Schützt die Wagen!', 'Da sind noch mehr, und sie haben Wölfe dabei!', 'Das letzte Stück. Lasst Euch nicht aufhalten!'][i]); } })),
    ],
    tick(s, v) { for (const w of v.wagons) { const u = s.get(w); if (u && Mh.hypot(u.x - v.to[0], u.z - v.to[1]) < 5) { s.removeEnt(u, s.units); v.in++; say(s, AIDE, `Wagen Nummer ${v.in} ist am Ziel.`); } } v.wagons = v.wagons.filter((w) => s.get(w)); },
  },
  k3: {
    group: 'kampagne', name: '3. Die Belagerung', brief: 'Der Handel hat Neider geweckt. Baron von Rabenau beansprucht das ganze Tal und schickt sein Heer. Verstärkung ist unterwegs, aber sie braucht Zeit. Falkenruh muss zehn Minuten standhalten.',
    opts: { ...solo, seed: 9, start: 'schnell', civs: ['nordmark', 'sahran'], names: ['Kolonie Falkenruh', 'Baron von Rabenau'], rules: { win: 'none', mono: false, bare: [false, true], startAge: 1, endAge: 2 } },
    setup(s, v) {
      const t = home(s, 0); ring(s, 0, t.x, t.z, 12); v.towers = [place(s, 'tower', 0, t.x + 8, t.z - 8), place(s, 'tower', 0, t.x - 8, t.z - 8)]; place(s, 'barracks', 0, t.x + 7, t.z + 7); for (const k of [-1, 1]) place(s, 'house', 0, t.x + k * 6, t.z + 8);
      army(s, 0, { pikeman: 6, musketeer: 8 }, t.x + 3, t.z - 7, Math.PI); army(s, 0, { settler: 8 }, t.x - 5, t.z + 5); v.foe = []; v.wave = 0;
    },
    goals: [
      { id: 'hold', text: 'Haltet Falkenruh 10 Minuten', check: (s) => min(s) >= 10, show: (s) => mmss(Math.max(0, 600 - sec(s))) },
      { id: 'tower', opt: true, text: 'Verliert keinen der beiden Wachtürme', check: (s, v) => (v.towers.some((i) => !s.get(i)) ? 'fail' : min(s) >= 10) },
    ],
    events: [
      { when: (s) => sec(s) > 3, do: (s) => say(s, FOE, 'Dieses Tal gehört meinem Haus. Öffnet die Tore, und ich lasse Euch ziehen.') },
      { when: (s) => sec(s) > 9, do: (s) => say(s, HERO, 'Die Tore bleiben zu. Siedler in die Türme, sobald die Glocke läutet!') },
      { when: (s) => min(s) >= 6, do: (s) => { const t = home(s, 0); army(s, 0, { hussar: 6, falconet: 1 }, t.x, t.z + 5); say(s, AIDE, 'Husaren und ein Geschütz von der Küste! Es sind weniger als versprochen, aber sie kämpfen gut.'); } },
    ],
    tick(s, v) {
      const T = [60, 170, 280, 390, 490, 560][v.wave]; if (T == null || sec(s) < T) return; const t = home(s, 0), i = v.wave++; if (!t) return;
      const q = army(s, 1, [{ pikeman: 7 }, { musketeer: 9, pikeman: 4 }, { hussar: 6, crossbow: 8 }, { grenadier: 5, musketeer: 11 }, { falconet: 2, pikeman: 9, musketeer: 10 }, { hussar: 9, grenadier: 6, musketeer: 10 }][i], M, M); march(s, q, t.x, t.z); look(s, M, M); say(s, AIDE, `Angriffswelle ${i + 1} von 6 überquert den Fluss!`);
    },
  },
  k4: {
    group: 'kampagne', name: '4. Rabenaus Feste', brief: 'Der Baron ist geschlagen, aber nicht besiegt. Hinter den Mauern seiner Feste sammelt er ein neues Heer. Kapitänin Falk will nicht warten, bis es marschiert.',
    opts: { ...solo, ai: [false, true], level: 'easy', seed: 9, start: 'reich', civs: ['nordmark', 'sahran'], names: ['Kolonie Falkenruh', 'Baron von Rabenau'], rules: { win: 'none', mono: false, startAge: 2 } },
    setup(s) {
      army(s, 0, { settler: 12 }, home(s, 0).x - 6, home(s, 0).z - 6); const t = home(s, 0), e = home(s, 1); ring(s, 1, e.x, e.z, 13); for (const [x, z] of [[-8, 8], [8, -8]]) place(s, 'tower', 1, e.x + x, e.z + z); place(s, 'barracks', 1, e.x - 7, e.z + 5); place(s, 'house', 1, e.x + 7, e.z - 5); army(s, 1, { pikeman: 6, musketeer: 8 }, e.x - 6, e.z + 9);
      place(s, 'barracks', 0, t.x + 8, t.z - 3); place(s, 'foundry', 0, t.x - 8, t.z - 3); for (const k of [-1, 0, 1]) place(s, 'house', 0, t.x + k * 5, t.z + 9); army(s, 0, { pikeman: 8, musketeer: 12, falconet: 3, mortar: 1, medic: 1 }, t.x + 5, t.z - 9, Math.PI);
    },
    goals: [
      { id: 'raze', text: 'Zerstört Rabenaus Stadtzentrum', check: (s) => !home(s, 1) },
      { id: 'fast', opt: true, text: 'Siegt innerhalb von 20 Minuten', check: (s) => (min(s) > 20 ? 'fail' : !home(s, 1)), show: (s) => mmss(Math.max(0, 1200 - sec(s))) },
    ],
    events: [
      { when: (s) => sec(s) > 3, do: (s) => { say(s, HERO, 'Seine Mauern halten Musketen stand, aber keinen Kanonen. Bringt die Geschütze nach vorn und schützt sie vor Reitern.'); const e = home(s, 1); look(s, e.x, e.z); } },
      { when: (s) => { const e = home(s, 1); return e && e.hp < e.maxHp * 0.6; }, do: (s) => say(s, FOE, 'Haltet stand! Haltet stand, Ihr Feiglinge!') },
    ],
  },
  // ---------- Historische Schlachten ----------
  h1: {
    group: 'historisch', name: 'Breitenfeld 1631', date: '17. September 1631', brief: 'Dreißigjähriger Krieg. Nördlich von Leipzig stellt sich König Gustav II. Adolf von Schweden mit seinen sächsischen Verbündeten dem kaiserlich-ligistischen Heer unter Tilly. Die unerfahrenen Sachsen stehen auf dem linken Flügel. Damals flohen sie früh, und die Schweden mussten ihre Flanke in Eile neu ordnen.',
    note: 'Aufstellung und Zahlen sind stark vereinfacht.',
    opts: { ...solo, ai: [false, false, false], seed: 5, civs: ['nordmark', 'sahran', 'albion'], teams: [0, 1, 0], names: ['Schweden', 'Tillys Heer', 'Sachsen'], rules: { win: 'none', mono: false, ships: false, bare: [true, true, true], startAge: 2, map: 'plain' } },
    setup(s, v) {
      v.own = army(s, 0, { pikeman: 12, musketeer: 24, hussar: 8, falconet: 4 }, M + 6, M + 20, Math.PI); army(s, 0, { dragoon: 6, medic: 2 }, M + 24, M + 24, Math.PI);
      v.sax = army(s, 2, { pikeman: 10, musketeer: 12 }, M - 22, M + 19, Math.PI);
      v.left = army(s, 1, { pikeman: 14, musketeer: 17, hussar: 5 }, M + 8, M - 24, 0); v.right = army(s, 1, { hussar: 9, pikeman: 11, musketeer: 9 }, M - 22, M - 22, 0); v.guns = army(s, 1, { falconet: 4 }, M - 6, M - 32, 0); v.total = v.left.length + v.right.length + v.guns.length;
    },
    goals: [
      { id: 'rout', text: 'Schlagt Tillys Heer: höchstens ein Viertel darf bleiben', check: (s, v) => alive(s, [...v.left, ...v.right, ...v.guns]) <= v.total * 0.25, show: (s, v) => `${alive(s, [...v.left, ...v.right, ...v.guns])} übrig` },
      { id: 'guns', opt: true, text: 'Schaltet alle feindlichen Geschütze aus', check: (s, v) => !alive(s, v.guns) },
    ],
    lose: (s, v) => alive(s, v.own) < 5 && 'Das schwedische Heer ist zerschlagen.',
    events: [
      { when: (s) => sec(s) > 2, do: (s) => say(s, 'Gustav Adolf', 'Die Geschütze eröffnen. Musketiere, haltet die Linie!') },
      { when: (s) => sec(s) > 25, do: (s, v) => { march(s, v.right, M - 22, M + 19); say(s, 'Meldung', 'Tillys rechter Flügel greift die Sachsen an!'); look(s, M - 22, M); } },
      { when: (s, v) => sec(s) > 60 || alive(s, v.sax) < 15, do: (s, v) => { for (const i of v.sax) { const u = s.get(i); if (u) { s.setOrder(u, { t: 'move', x: 20 + (i % 9), z: N - 20 - (i % 7), dir: null }); u.stance = 'hold'; } } v.flee = s.tick; say(s, 'Meldung', 'Die Sachsen fliehen! Unsere linke Flanke liegt offen!'); } },
      { when: (s, v) => v.flee && s.tick > v.flee + 200, do: (s, v) => { march(s, v.right, M + 4, M + 20); march(s, v.left, M + 6, M + 20); say(s, 'Gustav Adolf', 'Die zweite Linie schwenkt nach links. Jetzt!'); } },
      { when: (s) => sec(s) > 150, do: (s, v) => march(s, [...v.left, ...v.right], ...(() => { const u = v.own.map((i) => s.get(i)).find(Boolean); return u ? [u.x, u.z] : [M, M]; })()) },
    ],
  },
  h2: {
    group: 'historisch', name: 'Entsatz von Wien 1683', date: '12. September 1683', brief: 'Seit Mitte Juli belagert das Heer Kara Mustafas die Stadt. Die Mauern sind unterminiert, die Verteidiger unter Starhemberg erschöpft. Vom Kahlenberg her naht das Entsatzheer unter König Jan III. Sobieski. Seine Reiterei entschied an diesem Tag die Schlacht.',
    note: 'Aufstellung und Zahlen sind stark vereinfacht.',
    opts: { ...solo, ai: [false, false, false], seed: 8, civs: ['nordmark', 'sahran', 'albion'], teams: [0, 1, 0], names: ['Entsatzheer', 'Belagerungsheer', 'Wien'], rules: { win: 'none', mono: false, ships: false, bare: [true, true, true], startAge: 2, map: 'plain' } },
    setup(s, v) {
      const c = [M + 22, M + 6]; v.city = s.addBuilding('towncenter', 2, c[0] + 0.5, c[1] + 0.5, true).id; const t = s.get(v.city); t.maxHp = 32000; t.hp = 27000; ring(s, 2, ...c, 9); for (const [x, z] of [[-5, -5], [5, 5]]) place(s, 'tower', 2, c[0] + x, c[1] + z); place(s, 'house', 2, c[0] - 5, c[1] + 5); army(s, 2, { musketeer: 8, pikeman: 5 }, c[0], c[1] - 5);
      v.camp = [[-6, -12], [3, -20], [-10, 4]].map(([x, z]) => place(s, 'barracks', 1, M + x, M + z)); v.camp.push(place(s, 'foundry', 1, M - 4, M - 3));
      v.siege = army(s, 1, { pikeman: 12, musketeer: 12, mortar: 2 }, M + 4, M + 6, Math.PI / 2); army(s, 1, { pikeman: 8, skirmisher: 8, falconet: 2 }, M - 8, M - 8, -Math.PI / 2);
      v.own = army(s, 0, { pikeman: 10, musketeer: 16, dragoon: 6, falconet: 2 }, M - 46, M - 8, Math.PI / 2); v.wait = 1;
    },
    goals: [
      { id: 'camp', text: 'Zerstört das Lager der Belagerer', check: (s, v) => !alive(s, v.camp), show: (s, v) => `${4 - alive(s, v.camp)}/4` },
      { id: 'city', text: 'Wien darf nicht fallen', check: (s, v) => (s.get(v.city) ? !alive(s, v.camp) : 'fail'), show: (s, v) => { const c = s.get(v.city); return c ? `${Math.round((c.hp / c.maxHp) * 100)} %` : ''; } },
      { id: 'mort', opt: true, text: 'Schaltet beide Mörser aus', check: (s, v) => !v.siege.some((i) => s.get(i)?.type === 'mortar') },
    ],
    lose: (s, v) => !v.wait && alive(s, v.own) < 3 && 'Das Entsatzheer ist zerschlagen.',
    events: [
      { when: (s) => sec(s) > 1, do: (s, v) => { const c = s.get(v.city); march(s, v.siege, c.x, c.z); look(s, c.x, c.z); say(s, 'Starhemberg', 'Wir halten uns kaum noch. Kommt schnell!'); } },
      { when: (s) => sec(s) > 100, do: (s, v) => { v.wait = 0; v.own.push(...army(s, 0, { hussar: 20 }, M - 46, M + 12, Math.PI / 2)); say(s, 'Jan Sobieski', 'Die Husaren sind heran. Reitet sie nieder!'); look(s, M - 44, M + 12); } },
    ],
  },
  h3: {
    group: 'historisch', name: 'Yorktown 1781', date: '14. Oktober 1781', brief: 'Unabhängigkeitskrieg. Washington und Rochambeau haben Cornwallis in Yorktown eingeschlossen. Zwei vorgeschobene Schanzen, Nummer 9 und 10, versperren den letzten Abschnitt der Belagerungsgräben. In der Nacht zum 15. Oktober nahmen französische und amerikanische Sturmtruppen beide ein, wenige Tage später kapitulierte die Stadt.',
    note: 'Aufstellung und Zahlen sind stark vereinfacht.',
    opts: { ...solo, ai: [false, false, false], seed: 14, civs: ['albion', 'nordmark', 'sahran'], teams: [0, 1, 0], names: ['Kontinentalarmee', 'Cornwallis', 'Frankreich'], rules: { win: 'none', mono: false, ships: false, bare: [true, true, true], startAge: 3, map: 'plain' } },
    setup(s, v) {
      const c = [M + 24, M - 12]; v.city = s.addBuilding('towncenter', 1, c[0] + 0.5, c[1] + 0.5, true).id; { const t = s.get(v.city); t.maxHp = t.hp = 11000; } ring(s, 1, ...c, 10); for (const [x, z] of [[-6, 6], [-6, -6], [6, 6]]) place(s, 'tower', 1, c[0] + x, c[1] + z);
      v.red = [place(s, 'tower', 1, M + 2, M + 2), place(s, 'tower', 1, M + 13, M + 14)]; s.sc.marks = v.red.map((i) => [s.get(i).x, s.get(i).z]);
      for (const i of v.red) { const t = s.get(i); t.maxHp = t.hp = 3600; } army(s, 1, { pikeman: 5, musketeer: 11 }, M + 4, M - 1, -Math.PI / 2); army(s, 1, { pikeman: 5, musketeer: 11 }, M + 15, M + 11, 0); army(s, 1, { pikeman: 8, musketeer: 14, falconet: 1 }, c[0] - 3, c[1] + 4, -Math.PI / 2);
      v.own = army(s, 0, { grenadier: 8, musketeer: 24, skirmisher: 10, falconet: 2, mortar: 2 }, M - 26, M + 16, Math.PI / 2); army(s, 0, { medic: 3 }, M - 34, M + 16); v.fr = army(s, 2, { musketeer: 12, grenadier: 5 }, M - 4, M + 32, Math.PI);
    },
    goals: [
      { id: 'red', text: 'Nehmt die Schanzen 9 und 10', check: (s, v) => !alive(s, v.red), show: (s, v) => `${2 - alive(s, v.red)}/2` },
      { id: 'city', text: 'Zwingt Yorktown zur Aufgabe', from: (s, v) => !alive(s, v.red), check: (s, v) => { const c = s.get(v.city); return !c || c.hp < c.maxHp * 0.35; }, show: (s, v) => { const c = s.get(v.city); return c ? `${Math.round((c.hp / c.maxHp) * 100)} %` : ''; } },
      { id: 'men', opt: true, text: 'Behaltet mindestens 20 Mann Eurer Truppen', check: (s, v) => { const c = s.get(v.city); return alive(s, v.own) < 20 ? 'fail' : !alive(s, v.red) && (!c || c.hp < c.maxHp * 0.35); }, show: (s, v) => String(alive(s, v.own)) },
    ],
    lose: (s, v) => alive(s, v.own) < 3 && 'Der Sturm ist gescheitert.',
    events: [
      { when: (s) => sec(s) > 2, do: (s) => say(s, 'Washington', 'Erst die Schanzen, dann die Stadt. Lasst die Mörser vorarbeiten.') },
      { when: (s, v) => sec(s) > 45, do: (s, v) => { const r = s.get(v.red[1]); if (r) march(s, v.fr, r.x, r.z); say(s, 'Rochambeau', 'Meine Grenadiere nehmen die Schanze zu Eurer Rechten.'); } },
      { when: (s, v) => !alive(s, v.red), do: (s, v) => { s.sc.marks = [[s.get(v.city)?.x ?? M, s.get(v.city)?.z ?? M]]; const c = s.get(v.city); if (c) march(s, v.fr, c.x - 12, c.z + 6); say(s, 'Washington', 'Beide Schanzen sind unser. Alle Geschütze auf die Stadt!'); } },
    ],
  },
  // ---------- Kunst des Krieges ----------
  u1: {
    group: 'uebung', name: 'Eiliger Aufstieg', brief: 'Erreicht die Handelszeit, so schnell Ihr könnt.', tip: 'Bildet ununterbrochen Siedler aus und schickt fast alle zu Beeren und Wild. Ein Wohnhaus vor dem elften Bewohner verhindert Stillstand.',
    opts: { ...solo, seed: 7, civs: ['albion', 'nordmark'], rules: { win: 'none', mono: false, bare: [false, true] } }, setup() {}, events: [],
    goals: [{ id: 'a', text: 'Erreicht die Handelszeit', check: (s) => s.players[0].age >= 1, show: (s) => mmss(sec(s)) }], medal: { unit: 'zeit', gold: 220, silver: 260, bronze: 340, value: (s) => Math.round(sec(s)) },
  },
  u2: {
    group: 'uebung', name: 'Volle Speicher', brief: 'Sammelt insgesamt 4.000 Rohstoffe in möglichst kurzer Zeit.', tip: 'Jeder Siedler zahlt sich nach etwa zwei Minuten aus. Techniken am Markt lohnen sich früh, untätige Siedler nie.',
    opts: { ...solo, seed: 11, civs: ['albion', 'nordmark'], rules: { win: 'none', mono: false, bare: [false, true] } }, setup() {}, events: [],
    goals: [{ id: 'a', text: 'Sammelt 4.000 Rohstoffe', check: (s) => s.players[0].stats.gathered >= 4000, show: (s) => Math.floor(s.players[0].stats.gathered).toLocaleString('de') }], medal: { unit: 'zeit', gold: 285, silver: 340, bronze: 440, value: (s) => Math.round(sec(s)) },
  },
  u3: {
    group: 'uebung', name: 'Schere, Stein, Pike', brief: 'Drei Wellen greifen an, jede mit einer anderen Waffengattung. Setzt gegen jede den passenden Konter ein und bewahrt möglichst viele Truppen.', tip: 'Pikeniere schlagen Reiterei, Plänkler schlagen schwere Infanterie, Husaren schlagen Plänkler und Geschütze.',
    opts: { ...solo, seed: 5, civs: ['nordmark', 'sahran'], rules: { win: 'none', mono: false, ships: false, bare: [true, true], startAge: 2, map: 'plain' } },
    setup(s, v) { v.own = army(s, 0, { pikeman: 8, skirmisher: 8, hussar: 5 }, M, M + 16, Math.PI); v.foe = []; v.wave = 0; v.next = 12; },
    goals: [{ id: 'a', text: 'Besiegt drei Angriffswellen', check: (s, v) => v.wave >= 3 && !alive(s, v.foe), show: (s, v) => `Welle ${v.wave}/3` }], lose: (s, v) => !alive(s, v.own) && 'Alle Truppen sind gefallen.',
    events: [], tick(s, v) { if (v.wave < 3 && sec(s) >= v.next && !alive(s, v.foe)) { if (v.wave && !v.rest) { v.rest = 1; v.next = sec(s) + 12; return; } v.rest = 0; const i = v.wave++; v.foe = army(s, 1, [{ hussar: 7 }, { musketeer: 12 }, { skirmisher: 11, falconet: 1 }][i], M, M - 22); march(s, v.foe, M, M + 16); say(s, 'Ausbilder', ['Husaren! Pikeniere nach vorn!', 'Musketiere in Linie. Haltet Abstand und lasst die Plänkler schießen.', 'Plänkler und ein Geschütz. Das ist Arbeit für Eure Reiter.'][i]); } },
    medal: { unit: 'truppen', high: true, gold: 14, silver: 9, bronze: 4, value: (s, v) => alive(s, v.own) },
  },
  u4: {
    group: 'uebung', name: 'Die Bresche', brief: 'Zerstört das Stadtzentrum hinter den Mauern so schnell wie möglich.', tip: 'Mörser treffen weiter als jeder Turm. Schlagt eine Bresche, bevor die Infanterie vorgeht.',
    opts: { ...solo, seed: 14, civs: ['sahran', 'nordmark'], rules: { win: 'none', mono: false, ships: false, bare: [true, true], startAge: 3, map: 'plain' } },
    setup(s, v) { const c = [M + 6, M - 14]; v.tc = s.addBuilding('towncenter', 1, c[0] + 0.5, c[1] + 0.5, true).id; { const t = s.get(v.tc); t.maxHp = t.hp = 8000; } ring(s, 1, ...c, 9); for (const [x, z] of [[-5, 5], [5, 5], [0, 6]]) place(s, 'tower', 1, c[0] + x, c[1] + z); army(s, 1, { pikeman: 8, musketeer: 14 }, c[0], c[1] + 5); v.own = army(s, 0, { pikeman: 10, musketeer: 16, grenadier: 4, falconet: 1, mortar: 3 }, M - 6, M + 28, Math.PI); },
    goals: [{ id: 'a', text: 'Zerstört das Stadtzentrum', check: (s, v) => !s.get(v.tc), show: (s) => mmss(sec(s)) }], lose: (s, v) => alive(s, v.own) < 1 && 'Alle Truppen sind gefallen.', events: [], medal: { unit: 'zeit', gold: 65, silver: 85, bronze: 130, value: (s) => Math.round(sec(s)) },
  },
  u5: {
    group: 'uebung', name: 'Frühe Abwehr', brief: 'Überfälle nach drei, fünf und sieben Minuten. Überlebt acht Minuten und verliert dabei so wenige Siedler wie möglich.', tip: 'Die Alarmglocke (N) bringt Siedler in das Stadtzentrum. Jeder von ihnen verstärkt dort den Beschuss.',
    opts: { ...solo, seed: 7, civs: ['nordmark', 'sahran'], rules: { win: 'none', mono: false, bare: [false, true], endAge: 1 } }, setup(s, v) { v.wave = 0; },
    goals: [{ id: 'a', text: 'Überlebt 8 Minuten', check: (s) => min(s) >= 8, show: (s) => mmss(Math.max(0, 480 - sec(s))) }], events: [],
    tick(s, v) { const T = [180, 300, 420][v.wave], t = home(s, 0); if (T == null || sec(s) < T || !t) return; const q = army(s, 1, [{ pikeman: 5 }, { crossbow: 7 }, { hussar: 5, musketeer: 3 }][v.wave++], M, M); march(s, q, t.x, t.z); say(s, 'Ausbilder', 'Feinde im Anmarsch! Bringt die Siedler in Sicherheit.'); look(s, M, M); },
    medal: { unit: 'verluste', gold: 1, silver: 4, bronze: 9, value: (s) => s.players[0].stats.civil },
  },
};

export const GROUPS = {
  kampagne: { name: 'Kampagne', title: 'Die Kolonie am Strom', text: 'Vier Missionen mit Kapitänin Ines Falk. Jede schaltet die nächste frei.' },
  historisch: { name: 'Schlachten', title: 'Historische Schlachten', text: 'Feste Heere, bekannte Lagen, eigene Entscheidungen.' },
  uebung: { name: 'Übungen', title: 'Die Kunst des Krieges', text: 'Kurze Aufgaben mit Medaillen und Bestwerten.' },
};
export const list = (g) => Object.keys(SCENARIOS).filter((k) => SCENARIOS[k].group === g);
export const options = (id) => ({ ...SCENARIOS[id].opts, scenario: id });
export const medalText = (id, v) => ({ zeit: mmss(v), truppen: `${v} Truppen`, verluste: `${v} Siedler verloren` })[SCENARIOS[id].medal.unit];

/** Im Sekundentakt: Auslöser, eigene Logik, Ziele, Sieg und Niederlage */
Object.defineProperty(SCENARIOS, 'run', { enumerable: false, value(s) {
  const c = s.sc, d = SCENARIOS[c.id], v = c.v;
  d.events.forEach((e, i) => { if (!c.fired[i] && e.when(s, v)) { c.fired[i] = 1; e.do(s, v); } });
  d.tick?.(s, v);
  if (s.tick % 100 === 0) for (const u of s.units) if (u.hunt && !u.order && !u.eng && Mh.hypot(u.x - u.hunt[0], u.z - u.hunt[1]) > 7) s.setOrder(u, { t: 'amove', x: u.hunt[0], z: u.hunt[1], dir: null }); // Nachzügler weiterschicken
  for (const g of d.goals) { if (c.goals[g.id] || (g.from && !g.from(s, v))) continue; const r = g.check(s, v); if (r) { c.goals[g.id] = r === 'fail' ? 'fail' : 'ok'; s.emit('goal', { text: g.text, ok: r !== 'fail', opt: !!g.opt }); } }
  if (!s.rules.bare[0] && !home(s, 0)) return s.finish(1, 'Euer Stadtzentrum ist gefallen.');
  const lost = d.lose?.(s, v); if (lost) return s.finish(1, lost);
  const must = d.goals.filter((g) => !g.opt), bad = must.find((g) => c.goals[g.id] === 'fail'); if (bad) return s.finish(1, `Ziel verfehlt: ${bad.text}`);
  if (must.every((g) => c.goals[g.id] === 'ok')) s.finish(0, 'ziele');
} });
