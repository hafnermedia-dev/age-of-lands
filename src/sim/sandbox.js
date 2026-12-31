// Sandbox: offene Welt ohne Sieg und Niederlage. Alle Eingriffe laufen über sim.cmd(0, { c: 'sb', do: … }).
// Der gesamte Zustand liegt als reines JSON in sim.sb und wird mit dem Spielstand gesichert.
import { SYSTEME, AN } from './schalter.js';
import { EREIGNIS, starte, zuende, zaehltEreignis } from './ereignis.js';
import { ZIEHBAR } from './burg.js';
import * as Mh from './mathe.js';
import { neuesNetz } from './strasse.js';
import { N, RES, UNITS, BUILDINGS, RESOURCES, TECHS, AGES, CIVS, LEVELS, NEUTRAL, COLORS } from './data.js';
import { AI } from './ai.js';
import { generateMap } from './map.js';
import { belege, feldAnlegen } from './feld.js';

export const MAX_SIDES = 8, W = N + 1;
const M = N / 2, FOREVER = 1e9;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const na = (s) => s.sb || s.natur; // Wetter, Brände und Einschläge gibt es auch in gewöhnlichen Partien
const inside = (x, z, m = 3) => x > m && z > m && x < N - m && z < N - m;
/** Namen landen im HUD: keine Zeichen, die dort als HTML gelten könnten */
export const cleanName = (t) => String(t ?? '').replace(/[<>&"'`]/g, '').trim().slice(0, 28);
export const cleanColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : null);

export const GROUND = ['Natur', 'Sand', 'Schnee', 'Straße', 'Fels'];
export const WEATHER = { klar: 'Klar', regen: 'Regen', gewitter: 'Gewitter', schnee: 'Schnee', nebel: 'Nebel', duerre: 'Dürre' };
export const SEASONS = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
export const DISASTERS = { blitz: 'Blitzschlag', explosion: 'Explosion', feuer: 'Feuer', meteor: 'Meteor', meteorschauer: 'Meteorschauer', erdbeben: 'Erdbeben', flut: 'Flut' };
export const RELATIONS = { krieg: 'Krieg', ruhe: 'Waffenruhe', frieden: 'Frieden', bund: 'Bündnis' };
export const FORMS = { block: 'Block', linie: 'Linie', kreis: 'Kreis', keil: 'Keil', haufen: 'Lose' };
// first und wave: Zeitpunkt und Größe der Angriffe, cap: Zahl der Siedler
export const STYLES = {
  standard: { name: 'Nach Anführer' }, aggressiv: { name: 'Angreifer', first: 0.35, wave: 0.7, cap: 0.85, posts: 1, walls: false }, defensiv: { name: 'Verteidiger', first: 3, wave: 2, walls: true },
  wirtschaft: { name: 'Wirtschafter', first: 2.2, wave: 1.5, cap: 1.25, posts: 4 }, expansiv: { name: 'Siedlungsgründer', first: 1, cap: 1.15, posts: 4 }, diplomat: { name: 'Diplomat', first: 2, like: 4 },
  passiv: { name: 'Friedlich', first: FOREVER }, wandel: { name: 'Anpassungsfähig' },
};
export const GOALS = { zerstoeren: 'Alle Gebäude einer Seite zerstören', ueberleben: 'Minuten überstehen', volk: 'Bevölkerung erreichen', sammeln: 'Rohstoffe sammeln', zeitalter: 'Zeitalter erreichen', siege: 'Einheiten besiegen' };
export const SCRIPT = { nachricht: 'Nachricht', welle: 'Angriffswelle', geschenk: 'Geschenk (je 500)', katastrophe: 'Katastrophe', wetter: 'Wetter' };
export const goalText = (s, g, who) => ({ zerstoeren: `Zerstört alle Gebäude: ${who(g.p)}`, ueberleben: `Haltet ${g.n} Minuten durch`, volk: `Erreicht ${g.n} Einwohner`, sammeln: `Sammelt ${g.n.toLocaleString('de')} Rohstoffe`, zeitalter: `Erreicht: ${AGES[clamp(g.n - 1, 0, 4)].name}`, siege: `Besiegt ${g.n} Einheiten` })[g.k];

/* 0 = aus, 1 = nur eigene Seite, 2 = alle Seiten */
const BASIS = {
  free: 0, build: 0, train: 0, tech: 0, unlock: 0, noPop: false, maxPop: 200, infinite: false, regen: false, income: 0, gather: 1, consume: false, ...AN, god: false, godOwn: false, reveal: false, loose: false,
  regrow: false, wild: false, refound: false, revolt: false, clash: false,
  weather: 'klar', autoWeather: false, season: 1, yearMin: 0, hour: 11, dayMin: 0, wind: 0.6, windDir: 0.6, haze: 0,
};
const settle = (n) => (s) => { for (let i = 0; i < Math.min(n, s.players.length); i++) s.players[i].out = false; };
const armies = (s) => { for (const p of s.players) { const a = (p.id / s.players.length) * 6.283 + Math.PI / 2, x = M + Mh.cos(a) * 26, z = M + Mh.sin(a) * 26; troop(s, { musketeer: 16, pikeman: 12, hussar: 8, falconet: 2 }, p.id, x, z, 'block', Mh.atan2(M - x, M - z)); } };
/* panel: Werkzeug, das zu Beginn offen ist; ai: welche Seiten die KI führt; rel: Verhältnis zu Beginn */
export const SUBMODES = {
  creative: { name: 'Freies Bauen', text: 'Unbegrenzt bauen und erschaffen. Alles ist kostenlos, sofort fertig und freigeschaltet.', panel: 'gebaeude', rel: 'frieden', start: 'gewaltig', sb: { free: 1, build: 1, train: 1, tech: 1, unlock: 1, noPop: true, reveal: true } },
  survival: { name: 'Überleben', text: 'Freies Spiel mit knappen Vorräten, Jahreszeiten, Wetter und nachwachsender Natur. Räuber kommen in Wellen.', panel: '', start: 'standard', n: 1, sb: { yearMin: 16, dayMin: 8, autoWeather: true, regrow: true, wild: true, gather: 0.85 }, setup(s) { const r = addSide(s, { name: 'Räuber', color: '#4b4038' }); s.players[r].out = false; s.sb.spawners.push({ id: 1, owner: r, x: N - 22, z: 22, mix: { outlaw: 5 }, n: 5, every: 240, t: 300 }); } },
  god: { name: 'Gottsimulator', text: 'Vollständige Macht über die Welt: segnen, verfluchen, Land formen und Katastrophen schicken.', panel: 'macht', ai: true, start: 'reich', sb: { reveal: true, refound: true, dayMin: 10 } },
  civsim: { name: 'Zivilisationen', text: 'Völker siedeln, wachsen, verbünden sich und zerfallen von selbst. Greift ein oder seht zu.', panel: 'voelker', ai: true, all: true, n: 4, start: 'reich', sb: { reveal: true, refound: true, revolt: true, regrow: true, wild: true, regen: true, yearMin: 20, dayMin: 10, autoWeather: true } },
  battle: { name: 'Schlachtsimulator', text: 'Stellt Armeen auf, startet den Kampf und wiederholt ihn. Die Zeit steht, bis Ihr das Zeichen gebt.', panel: 'schlacht', bare: true, map: 'plain', age: 3, paused: true, sb: { reveal: true, noPop: true, free: 2, unlock: 2 }, setup: armies },
  creator: { name: 'Weltenbauer', text: 'Ein leeres Eiland. Formt Berge, Flüsse, Wälder und Straßen und speichert die Karte.', panel: 'gelaende', bare: true, map: 'flat', n: 1, paused: true, sb: { reveal: true, free: 1, build: 1, train: 1, unlock: 1, noPop: true } },
  city: { name: 'Städtebau', text: 'Friedlicher Aufbau ohne Gegner, mit Straßen, Jahreszeiten und wachsender Natur.', panel: 'gebaeude', n: 1, start: 'reich', sb: { regrow: true, wild: true, yearMin: 20, dayMin: 10, maxPop: 400, regen: true } },
  economy: { name: 'Wirtschaft', text: 'Friedliche Völker im Wettstreit um Handel und Produktion. Abkommen bringen beiden Seiten Münzen.', panel: 'diplomatie', ai: true, n: 4, rel: 'frieden', style: 'wirtschaft', start: 'standard', sb: { reveal: true, regen: true }, setup(s) { s.sb.trade.push([0, 1], [2, 3]); } },
  aivai: { name: 'KI gegen KI', text: 'Autonome Kriege zwischen Völkern. Ihr seid nur Beobachter.', panel: 'beobachten', ai: true, all: true, n: 4, start: 'reich', style: 'aggressiv', sb: { reveal: true } },
  spectator: { name: 'Zuschauer', text: 'Eine Welt entwickelt sich, die Kamera sucht selbst die spannendsten Orte.', panel: 'beobachten', ai: true, all: true, n: 3, start: 'reich', cam: 'schlacht', sb: { reveal: true, refound: true, regrow: true, wild: true, yearMin: 20, dayMin: 8, autoWeather: true } },
  disaster: { name: 'Katastrophen', text: 'Eine fertige Stadt wartet auf Meteore, Beben, Feuer und Flut.', panel: 'macht', ai: true, all: true, start: 'gewaltig', age: 3, sb: { reveal: true, build: 2 }, setup: (s) => s.players.forEach((p) => town(s, p.id)) },
  eternal: { name: 'Ewiger Krieg', text: 'Endloser Kampf mit automatischem Nachschub für alle Seiten.', panel: 'schlacht', bare: true, map: 'plain', age: 3, n: 2, sb: { reveal: true, noPop: true, clash: true, free: 2 }, setup(s) { armies(s); s.players.forEach((p, i) => { const a = (i / s.players.length) * 6.283 + Math.PI / 2; s.sb.spawners.push({ id: i + 1, owner: i, x: M + Mh.cos(a) * 44, z: M + Mh.sin(a) * 44, mix: { musketeer: 3, pikeman: 2, hussar: 1 }, n: 12, every: 25, t: 20, even: true }); }); } },
  scenario: { name: 'Szenario-Editor', text: 'Eigene Aufträge mit Zielen, Ereignissen und Regeln. Speichern, exportieren, weitergeben.', panel: 'szenario', start: 'reich', ai: true, paused: true, sb: { reveal: true } },
};
/** Startwerte einer Sandbox-Partie aus der Auswahl im Menü */
export function sandboxOptions({ sub = 'creative', civ = 'albion', sides = 0, map = '', seed = 7, start = '', age = -1, level = 'normal' } = {}) {
  const d = SUBMODES[sub] || SUBMODES.creative, n = clamp(sides || d.n || 2, 1, 4), all = Object.keys(CIVS), civs = [civ]; while (civs.length < n) civs.push(all[(all.indexOf(civ) + civs.length) % all.length]);
  return { mode: 'sandbox', seed, civs, level, start: start || d.start || 'reich', ai: civs.map((_, i) => !!d.ai && (i > 0 || !!d.all)), rules: { sub, map: map === 'natur' ? null : map || d.map || null, startAge: age < 0 ? d.age || 0 : age, bare: civs.map(() => !!d.bare) } };
}

// ---------- Aufbau ----------
export function initSandbox(s, revive) {
  const d = SUBMODES[s.rules.sub] || SUBMODES.creative;
  s.map.ground = new Uint8Array(N * N); s.map.deck = new Uint8Array(N * N); s.heat = new Float32Array(1600); s.undo = []; s.redo = []; s.rec = null;
  s.sb = { sub: s.rules.sub || 'creative', ...BASIS, ...d.sb, ai: {}, trade: [], vassal: {}, fires: [], jobs: [], spawners: [], goals: [], script: [], chron: [], dead: [], sea: 0 };
  s.players.forEach((p) => { p.color = COLORS[p.id]; });
  s.ais.forEach((a, i) => { s.sb.ai[i] = { on: !!a, style: d.style || 'standard', level: s.opts.level, freeze: false }; if (a) dress(s, a, s.sb.ai[i]); });
  if (d.rel) for (const a of s.players) for (const b of s.players) if (a.id < b.id) relate(s, a.id, b.id, d.rel);
  if (revive) return; // Seiten, Truppen und Verhältnisse kommen aus dem Spielstand
  settle(4)(s); d.setup?.(s); sync(s);
}
/** Stellt nach dem Laden KI, Bodenarten und Brücken wieder her */
export function reviveSandbox(s, d) {
  s.sb = { ...AN, ...d.sb }; s.undo = []; s.redo = []; s.rec = null; landZurueck(s, d.map);
  s.players.forEach((p) => { p.name = cleanName(p.name); p.color = cleanColor(p.color) || COLORS[p.id]; });
  s.ais = s.players.map((p) => { const c = s.sb.ai[p.id]; return c?.on ? makeAI(s, p.id, c) : null; }); climate(s);
}
export function landZurueck(s, m) { s.map.h.set(new Float32Array(unpack(m.h).buffer)); s.map.ground = unrle(m.g); s.map.deck = unrle(m.d); regrid(s); }
export const mapData = (s) => ({ h: pack(new Uint8Array(s.map.h.buffer, s.map.h.byteOffset, s.map.h.byteLength)), g: rle(s.map.ground), d: rle(s.map.deck) });
function pack(u) { let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }
function unpack(t) { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); if (u.length !== W * W * 4) throw new Error('Die Karte ist beschädigt.'); return u; }
export function rle(a) { let t = '', v = a[0], n = 0; for (const x of a) { if (x === v) n++; else { t += `${v}:${n},`; v = x; n = 1; } } return `${t}${v}:${n}`; }
export function unrle(t) { const a = new Uint8Array(N * N); let i = 0; for (const q of t.split(',')) { const [v, n] = q.split(':').map(Number); a.fill(v, i, i + n); i += n; } if (i !== N * N) throw new Error('Die Karte ist beschädigt.'); return a; }

function makeAI(s, i, c) { const a = new AI(s, i, LEVELS[c.level] || LEVELS.normal); dress(s, a, c); a.nextWave += s.tick / 20; return a; }
/** Legt der KI eine Spielweise an */
function dress(s, a, c) {
  const t = STYLES[(c.style === 'wandel' && c.mood) || c.style] || STYLES.standard, L = (a.base ||= { ...a.L }), T = (a.baseT ||= a.T);
  a.L = { ...L, wave: Math.round(L.wave * (t.wave || 1)), cap: L.cap * (t.cap || 1), walls: t.walls ?? L.walls }; a.T = { ...T, posts: t.posts ?? T.posts }; a.nextWave = L.first * (t.first || 1); if (t.like) a.like = a.like.map(() => t.like);
}
export const isOn = (v, pid) => v === 2 || (v === 1 && pid === 0);

// ---------- Völker ----------
export function addSide(s, { civ = 'nordmark', name = '', color, ai = false, style = 'standard', level } = {}) {
  let i = s.players.findIndex((p, k) => k && p.out && !p.fell); const fresh = i < 0; if (fresh) i = s.players.length; if (i >= MAX_SIDES) return -1;
  const o = s.opts; if (fresh) {
    const n = i, grow = (a, v) => { const q = Array((n + 1) * (n + 1)).fill(v); for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) q[x * (n + 1) + y] = a[x * n + y]; return q; };
    o.mapN ??= n; s.rel = grow(s.rel, false); s.truce = grow(s.truce, 0); o.civs = [...o.civs, civ]; o.ai = [...o.ai, false]; o.teams = [...o.teams, i]; o.names = [...o.names]; o.rules = { ...o.rules, bare: [...(s.rules.bare || [])] }; for (let k = 0; k <= i; k++) o.rules.bare[k] = k === i ? true : !!o.rules.bare[k]; s.rules.bare = o.rules.bare;
    s.players.push(s.newPlayer(i, civ, '')); s.ais.push(null); for (const a of s.ais) a?.like.push(0);
  } else { const old = s.players[i]; s.players[i] = Object.assign(s.newPlayer(i, civ, ''), { id: old.id }); for (const q of s.players) if (q.id !== i) relate(s, i, q.id, 'krieg', true); }
  const p = s.players[i]; o.civs[i] = civ; p.name = cleanName(name); p.color = cleanColor(color) || COLORS[i]; p.out = true; s.sb.ai[i] = { on: ai, style, level: level || o.level, freeze: false }; if (ai) s.ais[i] = makeAI(s, i, s.sb.ai[i]); s.masks(); s.emit('recolor', {});
  return i;
}
export function relate(s, a, b, st, quiet) {
  if (a === b || !s.players[a] || !s.players[b] || !RELATIONS[st]) return false; const n = s.players.length;
  s.setAlly(a, b, st === 'bund'); s.truce[a * n + b] = s.truce[b * n + a] = st === 'frieden' ? FOREVER : st === 'ruhe' ? s.tick + 3600 : 0;
  if (st === 'krieg') { s.sb.trade = s.sb.trade.filter(([x, y]) => !((x === a && y === b) || (x === b && y === a))); for (const v of [a, b]) if (s.sb.vassal[v] === (v === a ? b : a)) delete s.sb.vassal[v]; }
  if (!quiet && s.tick) tell(s, `${title(s, a)} und ${title(s, b)}: ${RELATIONS[st]}`); return true;
}
export function relation(s, a, b) { const n = s.players.length; return s.friend(a, b) ? 'bund' : s.truce[a * n + b] >= FOREVER ? 'frieden' : s.truce[a * n + b] > s.tick ? 'ruhe' : 'krieg'; }
export const title = (s, i) => (i === NEUTRAL ? 'Neutral' : s.players[i]?.name || `${CIVS[s.players[i]?.civ]?.name}${s.players.some((q) => q.id !== i && !q.name && q.civ === s.players[i].civ) ? ` ${i + 1}` : ''}`);
export function tell(s, text) { if (!s.sb) return; const c = s.sb.chron; c.push({ t: s.tick, text }); if (c.length > 250) c.shift(); }
/** Sucht Bauland für ein neues Stadtzentrum, möglichst nah an (x, z) und mit Abstand zu fremden Städten */
function land(s, pid, x, z, gap = 26) {
  let best = null, bs = 1e9; const tcs = s.buildings.filter((b) => b.type === 'towncenter');
  for (let k = 0; k < 500; k++) { const r = Math.sqrt(k / 500) * 90, a = k * 2.4, px = Math.round(x + Mh.cos(a) * r) + 0.5, pz = Math.round(z + Mh.sin(a) * r) + 0.5; if (!inside(px, pz, 10) || r >= bs || tcs.some((b) => Mh.hypot(b.x - px, b.z - pz) < gap) || !s.canPlace('towncenter', px, pz)) continue; best = [px, pz]; bs = r; }
  return best;
}
function found(s, pid, x, z, crew = 0, done = false) {
  const at = s.canPlace('towncenter', ...s.snap('towncenter', x, z)) ? s.snap('towncenter', x, z) : land(s, pid, x, z, 18); if (!at) return null;
  const b = s.addBuilding('towncenter', pid, at[0], at[1], done); b.auto = true; made(s, b); s.players[pid].out = false; s.players[pid].fell = 0; for (let i = 0; i < crew; i++) made(s, s.addUnit('settler', pid, at[0] - 3 + (i % 6) * 1.2, at[1] + 4 + ((i / 6) | 0))); return b;
}
function town(s, i) {
  const tc = s.buildings.find((b) => b.owner === i && b.type === 'towncenter'), a = s.ais[i] || new AI(s, i, LEVELS.normal); if (!tc) return;
  for (const t of ['house', 'house', 'market', 'barracks', 'house', 'stable', 'mill', 'foundry', 'tower', 'house', 'house', 'plantation', 'tower', 'house']) { const at = a.spot(t, tc); if (at) s.addBuilding(t, i, at[0], at[1], true); }
  for (let k = 0; k < 16; k++) s.addUnit('settler', i, tc.x - 5 + k * 0.7, tc.z + 5); troop(s, { musketeer: 8, pikeman: 6 }, i, tc.x, tc.z + 8);
}
/** Bürgerkrieg: Ein Teil des Volkes sagt sich los und gründet eine eigene Seite */
function split(s, i) {
  const p = s.players[i], tc = s.buildings.find((b) => b.owner === i && b.type === 'towncenter'); if (!p || p.out || !tc) return false;
  const far = (l) => l.sort((a, b) => Mh.hypot(b.x - tc.x, b.z - tc.z) - Mh.hypot(a.x - tc.x, a.z - tc.z)), us = far(s.units.filter((u) => u.owner === i && u.type !== 'explorer')), set = us.filter((u) => u.type === 'settler'), mil = us.filter((u) => u.type !== 'settler'); if (us.length < 8) return false;
  const r = addSide(s, { civ: p.civ, name: `Rebellen (${cleanName(title(s, i)).slice(0, 16)})`, ai: true, style: 'aggressiv' }); if (r < 0) return false; const q = s.players[r]; q.out = false; q.age = p.age; q.techs = new Set([...p.techs].filter((t) => !t.endsWith('?'))); for (const k of ['hp', 'dmg', 'bhp', 'train', 'tier']) q[k] = p[k]; for (const k of RES) { q[k] = p[k] * 0.4; p[k] *= 0.6; q.gather[k] = p.gather[k]; }
  for (const u of [...set.slice(0, Math.ceil(set.length * 0.4)), ...mil.slice(0, Math.ceil(mil.length * 0.45))]) own(s, u, r); const bs = far(s.buildings.filter((b) => b.owner === i && b.type !== 'towncenter' && !b.cells)); for (const b of bs.slice(0, Math.floor(bs.length * 0.35))) own(s, b, r);
  const c = bs[0] || { x: tc.x + 20, z: tc.z }; found(s, r, c.x, c.z, 0, true); relate(s, i, r, 'krieg', true); sync(s); tell(s, `Bürgerkrieg: ${title(s, r)} sagen sich los.`); s.emit('sbnote', { text: `Bürgerkrieg bei ${title(s, i)}!`, bad: true, x: c.x, z: c.z }); return true;
}
/** Tauscht den Menschen (Seite 0) mit Seite k. So bleibt der Spieler überall die Nummer 0. */
function possess(s, k) {
  const n = s.players.length; if (!(k > 0 && k < n)) return false; const f = (i) => (i === 0 ? k : i === k ? 0 : i), perm = (l) => l.map((_, i) => l[f(i)]);
  for (const b of s.buildings) { b.owner = f(b.owner); for (const u of b.inside) u.owner = f(u.owner); } for (const u of s.units) { u.owner = f(u.owner); for (const q of u.inside || []) q.owner = u.owner; } for (const p of s.projectiles) p.o = f(p.o); for (const l of [s.shipments, s.respawn]) for (const q of l) q.p = f(q.p); for (const l of [s.sb.spawners, s.sb.dead]) for (const q of l) q.owner = f(q.owner);
  s.players = perm(s.players); s.players.forEach((p, i) => { p.id = i; }); const R = (a) => a.map((_, i) => a[f((i / n) | 0) * n + f(i % n)]); s.rel = R(s.rel); s.truce = R(s.truce); s.offers = {};
  s.ais = perm(s.ais); s.ais.forEach((a, i) => { if (a) { a.id = a.blick.id = i; a.like = perm(a.like); } }); const ai = s.sb.ai; [ai[0], ai[k]] = [ai[k], ai[0]]; s.sb.trade = s.sb.trade.map((t) => t.map(f)); s.sb.vassal = Object.fromEntries(Object.entries(s.sb.vassal).map(([a, b]) => [f(+a), f(b)])); for (const g of [...s.sb.goals, ...s.sb.script]) if (g.p != null) g.p = f(g.p);
  const o = s.opts; o.civs = perm(o.civs); o.names = o.civs.map((_, i) => o.names[f(i)] || ''); s.masks(); for (const b of s.buildings) if (b.cells) s.setCells(b, b.id);
  steer(s, 0, { on: false }); if (!s.players[k].out) steer(s, k, { on: true }); s.undo = []; s.redo = []; tell(s, `Ihr führt nun ${title(s, 0)}.`); s.emit('recolor', { me: true }); return true;
}
function steer(s, i, v) {
  const c = (s.sb.ai[i] ||= { on: false, style: 'standard', level: 'normal', freeze: false }), was = c.on, lv = c.level; if (v.style && !STYLES[v.style]) return false; if (v.level && !LEVELS[v.level]) return false;
  for (const k of ['on', 'style', 'level', 'freeze']) if (v[k] != null) c[k] = v[k];
  if (!c.on) s.ais[i] = null; else if (!was || !s.ais[i] || lv !== c.level) s.ais[i] = makeAI(s, i, c); else if (v.style) { dress(s, s.ais[i], c); s.ais[i].nextWave += s.tick / 20; } return true;
}

// ---------- Rückgängig ----------
const strip = (e) => { const { def, rx, rz, rd, fxk, ...q } = e; if (q.inside) q.inside = q.inside.map(strip); return structuredClone(q); };
const FULL = { unit: UNITS, building: BUILDINGS };
const dressUp = (e) => { e.def = e.kind === 'unit' ? defOf(e) : FULL[e.kind]?.[e.type]; if (e.inside) e.inside.forEach(dressUp); return e; };
export function begin(s) { s.rec = { map: null, ents: new Map(), weg: s.weg.slice() }; s.undo.push(s.rec); if (s.undo.length > 60) s.undo.shift(); s.redo = []; }
const touch = (s, e) => { if (s.rec && !s.rec.ents.has(e.id)) s.rec.ents.set(e.id, strip(e)); };
const made = (s, e) => { if (s.rec && e && !s.rec.ents.has(e.id)) s.rec.ents.set(e.id, null); return e; };
const land0 = (s) => { if (s.rec && !s.rec.map) s.rec.map = { h: s.map.h.slice(), g: s.map.ground.slice(), d: s.map.deck.slice() }; };
/** Nimmt ein Objekt spurlos aus der Welt */
function detach(s, e) {
  if (!s.ents.has(e.id)) return; s.ents.delete(e.id); s.rehe = null;
  const l = { unit: s.units, building: s.buildings, res: s.res, treasure: s.treasures }[e.kind], i = l.indexOf(e); if (i >= 0) l.splice(i, 1);
  if (e.kind === 'building') { if (e.cells) s.setCells(e, 0); else s.block(e.x, e.z, e.size, 0); if (e.feld) belege(s, e, 0); s.emit('swap', { id: e.id }); }
  if (e.kind === 'res') { if (e.type === 'mine') s.block(e.x, e.z, 2, 0); else if (s.occ[(e.z | 0) * N + (e.x | 0)] === e.id) s.occ[(e.z | 0) * N + (e.x | 0)] = 0; s.emit('resx', { id: e.id }); }
  if (e.kind === 'treasure') s.emit('resx', { id: e.id, chest: true });
}
function attach(s, q) {
  const e = dressUp(structuredClone(q)); if (s.ents.has(e.id) || (e.owner !== NEUTRAL && !s.players[e.owner])) return;
  if (e.kind === 'building') { if (!clearFor(s, e.type, e.x, e.z, e.cells)) return; s.buildings.push(e); if (e.cells) s.setCells(e, e.id); else s.block(e.x, e.z, e.size, e.id); }
  else if (e.kind === 'unit') s.units.push(e);
  else if (e.kind === 'treasure') s.treasures.push(e);
  else { if (e.type === 'mine') s.block(e.x, e.z, 2, e.id); else if (e.type !== 'deer' && e.type !== 'crate') { const i = (e.z | 0) * N + (e.x | 0); if (s.occ[i]) return; s.occ[i] = e.id; } s.res.push(e); }
  if (e.def?.feld) { if (e.feld) belege(s, e, e.id); else feldAnlegen(s, e); }
  s.ents.set(e.id, e); s.rehe = null; if (e.kind === 'building') s.emit('building+', { id: e.id }); if (e.kind === 'res') s.emit('res+', { id: e.id }); if (e.kind === 'treasure') s.emit('chest+', { id: e.id });
}
function turnBack(s, from, to) {
  const r = from.pop(); if (!r) return false; const back = { map: null, ents: new Map(), weg: s.weg.slice() };
  if (r.map) { back.map = { h: s.map.h.slice(), g: s.map.ground.slice(), d: s.map.deck.slice() }; s.map.h.set(r.map.h); s.map.ground.set(r.map.g); s.map.deck.set(r.map.d); regrid(s); }
  for (const id of r.ents.keys()) { const e = s.ents.get(id); back.ents.set(id, e ? strip(e) : null); if (e) detach(s, e); } for (const q of r.ents.values()) if (q) attach(s, q);
  if (r.weg && r.weg.some((k, i) => k !== s.weg[i])) { s.weg.set(r.weg); neuesNetz(s); s.emit('weg', {}); } // auch überbaute Straßen kommen zurück
  to.push(back); s.rec = null; after(s); return true;
}
function after(s) { sync(s); s.rebuildHash(); s.updateVision(); }
/** Bevölkerung und Grenzen neu zählen */
export function sync(s) {
  for (const p of s.players) { p.pop = 0; p.popCap = s.rules.popStart; } for (const u of s.units) if (s.players[u.owner]) { s.players[u.owner].pop += u.def.pop; for (const q of u.inside || []) s.players[u.owner].pop += q.def.pop; }
  for (const b of s.buildings) { const p = s.players[b.owner]; if (b.done) p.popCap += s.capOf(b); for (const u of b.inside) p.pop += u.def.pop; } for (const p of s.players) p.popCap = s.sb.noPop ? 9999 : Math.min(s.sb.maxPop, p.popCap);
}

// ---------- Objekte ----------
const GEAR = ['hp', 'dmg', 'speed', 'range', 'rate', 'scale'];
export const modHp = (u) => (u.mod ? (u.mod.hp || 1) * (1 + 0.15 * ((u.mod.lvl || 1) - 1)) : 1);
/** Werte einer Einheit mit ihren persönlichen Änderungen */
export function defOf(u) {
  const m = u.mod, d = UNITS[u.type]; if (!m) return d; const o = { ...d, speed: d.speed * (m.speed || 1), armor: { ...d.armor } }, k = (m.dmg || 1) * (1 + 0.15 * ((m.lvl || 1) - 1));
  for (const a of ['r', 'm', 's']) if (d[a]) o[a] = { ...d[a], dmg: d[a].dmg * k, range: d[a].range * (d[a].range >= 2 ? m.range || 1 : 1), cd: d[a].cd / (m.rate || 1) }; if (m.armor) for (const a of ['melee', 'ranged', 'siege']) o.armor[a] = clamp((d.armor[a] || 0) + m.armor, 0, 0.95); if (o.r) o.los = Math.max(d.los, o.r.range + 1); return o;
}
function gear(s, u, v) {
  const m = { ...u.mod }; for (const k of GEAR) if (v[k] != null) m[k] = clamp(num(v[k], 1), 0.1, 20); if (v.armor != null) m.armor = clamp(num(v.armor), 0, 0.95); if (v.lvl != null) m.lvl = clamp(Math.round(num(v.lvl, 1)), 1, 10); if (v.god != null) m.god = !!v.god;
  const f = u.hp / u.maxHp; u.mod = m; u.def = defOf(u); u.maxHp = Math.round(s.maxHp(u.type, s.players[u.owner]) * modHp(u)); u.hp = u.maxHp * f; u.r = (u.def.tags.includes('artillery') ? 0.7 : u.def.mounted ? 0.5 : 0.32) * clamp(m.scale || 1, 0.5, 3);
}
function own(s, e, to) {
  if (to !== NEUTRAL && !s.players[to]) return; if (e.kind === 'unit') { e.owner = to; for (const q of e.inside || []) q.owner = to; e.order = null; e.queue = []; e.eng = 0; e.path = null; e.key = ''; e.post = e.resume = null; const f = e.hp / e.maxHp; e.maxHp = Math.round(s.maxHp(e.type, s.players[to]) * modHp(e)); e.hp = e.maxHp * f; if (s.players[to]) s.players[to].out = false; return; }
  if (e.kind !== 'building' || to === NEUTRAL) return; for (const u of e.inside) u.owner = to; e.owner = to; e.queue = []; e.rally = null; if (e.cells) s.setCells(e, e.id); s.players[to].out = false; s.emit('swap', { id: e.id }); s.emit('building+', { id: e.id });
}
/** Räumt Bäume und Beeren für ein Gebäude weg. false, wenn dort schon ein Gebäude steht. */
function clearFor(s, type, x, z, cells) {
  const sz = BUILDINGS[type].size, l = cells ? cells.map(([a, b]) => [a | 0, b | 0]) : []; if (!cells) for (let b = 0; b < sz; b++) for (let a = 0; a < sz; a++) l.push([Math.round(x - sz / 2) + a, Math.round(z - sz / 2) + b]);
  if (l.some(([a, b]) => a < 2 || b < 2 || a > N - 3 || b > N - 3)) return false; const ids = new Set(l.map(([a, b]) => s.occ[b * N + a]).filter(Boolean)), es = [...ids].map((i) => s.ents.get(i)); if (es.some((e) => !e || e.kind === 'building')) return false; for (const e of es) { touch(s, e); detach(s, e); } return true;
}
export function canPut(s, type, x, z) {
  const [a, b] = type === 'post' && s.sb.loose ? [Math.round(x), Math.round(z)] : s.snap(type, x, z); if (!s.sb.loose) return s.canPlace(type, a, b); const h = BUILDINGS[type].size / 2; if (!inside(a, b, h + 2)) return false;
  for (let j = 0; j < h * 2; j++) for (let i = 0; i < h * 2; i++) { const e = s.ents.get(s.occ[Math.round(b - h + j) * N + Math.round(a - h + i)]); if (e?.kind === 'building') return false; } return true;
}
function put(s, c) {
  const d = BUILDINGS[c.type]; if (!d || !s.players[c.owner] || c.type === 'gate' || d.nurAus || !canPut(s, c.type, c.x, c.z)) return false; const [x, z] = c.type === 'post' && s.sb.loose ? [Math.round(c.x), Math.round(c.z)] : s.snap(c.type, c.x, c.z); if (!clearFor(s, c.type, x, z)) return false;
  const b = made(s, s.addBuilding(c.type, c.owner, x, z, c.done !== false, null, null, c.rot | 0)); b.rot = (c.rot | 0) % 4; if (c.hp) b.hp = b.maxHp * clamp(num(c.hp, 1), 0.02, 1); if (c.done === false) b.auto = true; if (c.god) b.god = true; s.players[c.owner].out = false; s.emit('swap', { id: b.id }); s.emit('building+', { id: b.id }); return b;
}
const spots = {
  block: (n, i) => { const w = Math.ceil(Math.sqrt(n * 1.8)); return [(i % w) - (w - 1) / 2, -((i / w) | 0)]; }, linie: (n, i) => { const w = Math.ceil(n / 2); return [(i % w) - (w - 1) / 2, -((i / w) | 0)]; },
  kreis: (n, i) => { const r = Math.max(1.5, n / 6.3); return [Mh.cos((i / n) * 6.283) * r, Mh.sin((i / n) * 6.283) * r]; }, keil: (n, i) => { const r = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2), k = i - (r * (r + 1)) / 2; return [k - r / 2, -r]; }, haufen: (n, i, R) => { const r = Math.sqrt((i + R()) / n) * Math.sqrt(n) * 0.75, a = i * 2.4; return [Mh.cos(a) * r, Mh.sin(a) * r]; },
};
/** Stellt eine gemischte Truppe auf: mix = { musketeer: 10, … } */
export function troop(s, mix, owner, x, z, form = 'block', dir = 0, mod = null) {
  const l = []; for (const t in mix) if (UNITS[t]) for (let i = 0; i < Math.min(300, mix[t] | 0); i++) l.push(t); if (!l.length || (owner !== NEUTRAL && !s.players[owner])) return []; const gap = l.some((t) => UNITS[t].tags.includes('artillery')) ? 1.3 : l.some((t) => UNITS[t].mounted) ? 1.15 : 0.95, f = spots[form] || spots.block, rx = Mh.cos(dir), rz = -Mh.sin(dir); s.path.who = owner;
  if (s.players[owner]) s.players[owner].out = false;
  return l.slice(0, Math.max(0, 1600 - s.units.length)).map((t, i) => { const [a, b] = f(l.length, i, s.rand).map((v) => v * gap), u = s.addUnit(t, owner, clamp(x + rx * a + Mh.sin(dir) * b, 3, N - 3), clamp(z + rz * a + Mh.cos(dir) * b, 3, N - 3)); u.dir = dir; if (mod) { gear(s, u, mod); u.hp = u.maxHp; } if (owner === NEUTRAL) u.home = [u.x, u.z]; return made(s, u); });
}
function natureAt(s, type, x, z) { // Bäume, Beeren, Wild, Minen, Kisten
  const cx = (x | 0) + 0.5, cz = (z | 0) + 0.5, i = (cz | 0) * N + (cx | 0); if (!inside(x, z, 4) || !RESOURCES[type]) return null;
  if (type === 'mine') { const a = Math.round(x), b = Math.round(z); for (let q = -1; q < 1; q++) for (let r = -1; r < 1; r++) { const k = (b + q) * N + a + r; if (s.occ[k] || s.map.terrain[k]) return null; } return made(s, s.addRes('mine', a, b)); }
  if (s.occ[i] || s.map.terrain[i] || s.map.ground[i] === 3 || s.h(cx, cz) < 0.2 || (type === 'crate' && s.res.some((r) => r.type === 'crate' && Mh.hypot(r.x - x, r.z - z) < 0.8))) return null; return made(s, s.addRes(type, cx, cz));
}

// ---------- Gelände ----------
/** Begehbarkeit eines Ausschnitts neu bestimmen, Gebäude und Pflanzen anpassen */
export function regrid(s, x0 = 0, z0 = 0, x1 = N - 1, z1 = N - 1) {
  const { h, terrain: t, deck } = s.map; x0 = Math.max(0, x0); z0 = Math.max(0, z0); x1 = Math.min(N - 1, x1); z1 = Math.min(N - 1, z1);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = z * W + x, a = h[i], b = h[i + 1], c = h[i + W], d = h[i + W + 1], lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d), edge = x < 2 || z < 2 || x > N - 3 || z > N - 3; t[z * N + x] = edge || (!deck[z * N + x] && (lo < -0.32 || hi - lo > 0.85)) ? 1 : 0; }
  for (const b of s.buildings) if (b.x > x0 - 4 && b.x < x1 + 4 && b.z > z0 - 4 && b.z < z1 + 4) { let y = -9; for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) y = Math.max(y, s.h(b.x + (a * b.size) / 2, b.z + (c * b.size) / 2)); b.y = y; }
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (t[z * N + x]) s.weg[z * N + x] = 0; neuesNetz(s); s.seeAlt = true; // im Wasser und am Steilhang hält keine Straße
  s.emit('land', { x0, z0, x1, z1 });
}
function drown(s, x0, z0, x1, z1) { for (const r of [...s.res]) if (r.x >= x0 && r.x <= x1 + 1 && r.z >= z0 && r.z <= z1 + 1 && s.map.heightAt(r.x, r.z) < -0.05) { touch(s, r); detach(s, r); } }
const noise = (x, z) => Mh.sin(x * 0.9 + z * 0.4) * 0.5 + Mh.sin(z * 1.1 - x * 0.35) * 0.35 + Mh.sin(x * 2.3 + z * 1.7) * 0.15;
function sculpt(s, c) {
  const r = clamp(num(c.r, 5), 1, 30), k = clamp(num(c.k, 1), 0.05, 4), { h } = s.map, x0 = Math.max(0, Math.floor(c.x - r)), x1 = Math.min(N, Math.ceil(c.x + r)), z0 = Math.max(0, Math.floor(c.z - r)), z1 = Math.min(N, Math.ceil(c.z + r)), old = c.tool === 'glatt' ? h.slice() : h; land0(s);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const q = Mh.hypot(x - c.x, z - c.z) / r; if (q >= 1) continue; const f = (1 - q * q) ** 2, i = z * W + x; let y = h[i];
    switch (c.tool) {
      case 'hoch': y += 0.35 * k * f; break; case 'tief': y -= 0.35 * k * f; break;
      case 'eben': y += (num(c.to, 1.1) - y) * Math.min(1, 0.45 * k * f + (q < 0.7 ? 0.25 : 0)); break;
      case 'glatt': { let m = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && x + a <= N && z + b >= 0 && z + b <= N) { m += old[(z + b) * W + x + a]; n++; } y += (m / n - y) * Math.min(1, k * f * 1.2); break; }
      case 'berg': y += Math.max(0, (1 - q) ** 1.3 * (3.4 + noise(x, z) * 1.6)) * 0.3 * k; break;
      case 'see': y = Math.min(y, y + (-1.7 - y) * Math.min(1, f * 1.7)); break; case 'furt': y += (-0.14 - y) * Math.min(1, f * 1.7); break; case 'meer': y = Math.min(y, y + (-2.6 - y) * Math.min(1, f * 2.2)); break;
      default: return false;
    }
    h[i] = clamp(y, -2.7, 9);
  }
  regrid(s, x0 - 1, z0 - 1, x1, z1); drown(s, x0, z0, x1, z1); return true;
}
function paintGround(s, c) {
  const r = clamp(num(c.r, 4), 0.6, 30), v = clamp(c.g | 0, 0, 4), G = s.map.ground; land0(s); let any = false;
  for (let z = Math.max(0, Math.floor(c.z - r)); z <= Math.min(N - 1, c.z + r); z++) for (let x = Math.max(0, Math.floor(c.x - r)); x <= Math.min(N - 1, c.x + r); x++) if (Mh.hypot(x + 0.5 - c.x, z + 0.5 - c.z) < r && G[z * N + x] !== v) { G[z * N + x] = v; any = true; if (v === 3) { const e = s.ents.get(s.occ[z * N + x]); if (e?.kind === 'res' && e.type !== 'mine') { touch(s, e); detach(s, e); } } }
  if (any) { neuesNetz(s); s.emit('ground', {}); } return any;
}
function bridge(s, c) {
  const d = Mh.hypot(c.x1 - c.x, c.z1 - c.z), n = Math.ceil(d * 2) + 1, nx = d ? -(c.z1 - c.z) / d : 0, nz = d ? (c.x1 - c.x) / d : 0; land0(s); for (let i = 0; i <= n; i++) for (const o of [-1, 0, 1]) { const x = (c.x + ((c.x1 - c.x) * i) / n + nx * o) | 0, z = (c.z + ((c.z1 - c.z) * i) / n + nz * o) | 0; if (inside(x, z, 2) && (c.off || s.map.heightAt(x + 0.5, z + 0.5) < 0.4)) s.map.deck[z * N + x] = c.off ? 0 : 1; } regrid(s); return true;
}
/** Hebt (d > 0) oder senkt den Meeresspiegel. Das Wasser liegt immer auf Höhe 0, also bewegt sich das Land. */
function sea(s, d) { d = clamp(num(d), -3, 3); const { h } = s.map; for (let i = 0; i < h.length; i++) h[i] -= d; s.sb.sea += d; regrid(s); }

// ---------- Naturgewalten ----------
const HIT = { type: 'siege', mult: {}, aoe: 3 };
const strike = (s, e, dmg) => s.hurt(e, dmg, HIT, null);
export function ignite(s, e, t = 26) { if (!e || !['tree', 'berry'].includes(e.type) || na(s).fires.length > 500 || na(s).fires.some((f) => f[0] === e.id)) return; na(s).fires.push([e.id, t]); }
function blast(s, x, z, r, dmg, fire) {
  for (const u of [...s.units]) { const d = Mh.hypot(u.x - x, u.z - z); if (d < r) strike(s, u, dmg * (1 - (d / r) * 0.6)); } for (const b of [...s.buildings]) { const d = Math.max(0, Mh.hypot(b.x - x, b.z - z) - b.size / 2); if (d < r) strike(s, b, dmg * 4 * (1 - (d / r) * 0.6)); }
  for (const e of [...s.res]) { const d = Mh.hypot(e.x - x, e.z - z); if (d < r * 0.5 && e.type !== 'mine') s.removeRes(e); else if (d < r && fire && s.rand() < 0.55) ignite(s, e); }
}
function crater(s, x, z, r) { const rec = s.rec; s.rec = null; sculpt(s, { tool: 'tief', x, z, r, k: 2.4 }); s.rec = rec; }
/** Setzt ein Gebäude in Brand, wenn die Stadt Brände kennt */
const entflamme = (s, b) => { const p = s.players[b.owner]; if (p?.w.er && zaehltEreignis(s) && b.hp > 0) zuende(s, p, b); };
export function disaster(s, k, x, z, r = 6) {
  if (!DISASTERS[k] || !inside(x, z, 1)) return false; const J = na(s).jobs; r = clamp(num(r, 6), 2, 30);
  switch (k) {
    case 'blitz': s.emit('lightning', { x, z }); blast(s, x, z, 1.8, 130, true); for (const b of s.buildings) if (Mh.hypot(b.x - x, b.z - z) < b.size / 2 + 0.5) entflamme(s, b); break;
    case 'explosion': s.emit('boom', { x, z, y: s.h(x, z) + 0.3, big: true }); s.emit('quake', { x, z, k: 0.35 }); blast(s, x, z, r, 170, true); break;
    case 'feuer': { for (const e of s.res) if (Mh.hypot(e.x - x, e.z - z) < r) ignite(s, e); for (const b of [...s.buildings]) if (Mh.hypot(b.x - x, b.z - z) < r + b.size / 2) { strike(s, b, b.maxHp * 0.3); entflamme(s, b); } for (const u of [...s.units]) if (Mh.hypot(u.x - x, u.z - z) < r) strike(s, u, 45); s.emit('flames', { x, z, r }); break; }
    case 'meteor': J.push({ at: s.tick + 36, k: 'einschlag', x, z, r }); s.emit('meteor', { x, z, r, t: 1.8 }); break;
    case 'meteorschauer': for (let i = 0; i < 14; i++) { const a = s.rand() * 6.283, d = Math.sqrt(s.rand()) * r * 2.4; J.push({ at: s.tick + 10 + i * 14, k: 'meteor', x: clamp(x + Mh.cos(a) * d, 4, N - 4), z: clamp(z + Mh.sin(a) * d, 4, N - 4), r: 3 + s.rand() * 2 }); } break;
    case 'erdbeben': for (let i = 0; i < 12; i++) J.push({ at: s.tick + 1 + i * 10, k: 'stoss', x, z, r: r * 2.5 }); break;
    case 'flut': if (J.some((j) => j.k === 'flut')) return false; s.undo = []; s.redo = []; s.rec = null; J.push({ at: s.tick + 1, k: 'flut', n: 0 }); break;
  }
  if (k !== 'blitz') tell(s, `${DISASTERS[k]} trifft das Land.`); return true;
}
export function runJob(s, j) {
  switch (j.k) {
    case 'einschlag': s.emit('boom', { x: j.x, z: j.z, y: s.h(j.x, j.z) + 0.3, big: true }); s.emit('quake', { x: j.x, z: j.z, k: 0.6 }); blast(s, j.x, j.z, j.r, 320, true); crater(s, j.x, j.z, j.r * 0.8); break;
    case 'meteor': disaster(s, 'meteor', j.x, j.z, j.r); break;
    case 'stoss': s.emit('quake', { x: j.x, z: j.z, k: 0.4 }); for (const b of [...s.buildings]) if (Mh.hypot(b.x - j.x, b.z - j.z) < j.r && s.rand() < 0.6) strike(s, b, b.maxHp * (0.03 + s.rand() * 0.11)); for (const u of [...s.units]) if (Mh.hypot(u.x - j.x, u.z - j.z) < j.r) { u.snare = 1; if (s.rand() < 0.1) strike(s, u, 25); } break;
    case 'flut': { const up = 16, hold = 24; j.n++; if (j.n <= up) sea(s, 0.1); else if (j.n > up + hold) sea(s, -0.1); if (j.n < up * 2 + hold) s.sb.jobs.push({ ...j, at: s.tick + 10 }); break; }
    case 'segen': { const p = s.players[j.p]; if (p) { for (const r of RES) p.gather[r] /= j.f; p.dmg /= j.f; } break; }
  }
}
const FARM = { regen: 1.2, gewitter: 1.1, schnee: 0.6, duerre: 0.35 }, PACE = { regen: 0.95, gewitter: 0.92, schnee: 0.82 };
/** Hell von 0 (Nacht) bis 1 (Tag) */
export const daylight = (h) => clamp(Mh.sin(((h - 5.5) / 13) * Math.PI) * 2.2, 0, 1) * (h > 5.5 && h < 18.5 ? 1 : 0);
export const temperature = (sb) => Math.round([11, 23, 12, -2][Math.floor(sb.season) % 4] + (daylight(sb.hour) - 0.5) * 9 + ({ duerre: 9, schnee: -7, regen: -3, gewitter: -4 }[sb.weather] || 0));

// ---------- Takt ----------
function climate(s) { const sb = s.sb; s.farm = (FARM[sb.weather] || 1) * (Math.floor(sb.season) === 3 && sb.yearMin ? 0.7 : 1); s.pace = PACE[sb.weather] || 1; }
export function sandboxTick(s) {
  const sb = s.sb, sec = s.tick % 20 === 0;
  for (let i = sb.jobs.length - 1; i >= 0; i--) if (sb.jobs[i].at <= s.tick) runJob(s, sb.jobs.splice(i, 1)[0]);
  if (s.tick % 10 === 0 && sb.fires.length) burn(s);
  if (!sec) return; const n = s.tick / 20; for (let i = 0; i < 1600; i++) s.heat[i] *= 0.985;
  if (sb.dayMin) sb.hour = (sb.hour + 24 / (sb.dayMin * 60)) % 24; if (sb.yearMin) { const a = Math.floor(sb.season); sb.season = (sb.season + 4 / (sb.yearMin * 60)) % 4; if (Math.floor(sb.season) !== a) tell(s, `Es wird ${SEASONS[Math.floor(sb.season)]}.`); }
  if (sb.autoWeather && n % 60 === 0) { const q = Math.floor(sb.season), l = [['klar', 'regen', 'regen', 'gewitter', 'nebel'], ['klar', 'klar', 'klar', 'gewitter', 'duerre'], ['klar', 'regen', 'nebel', 'gewitter'], ['klar', 'schnee', 'schnee', 'nebel']][q]; sb.weather = l[(s.rand() * l.length) | 0]; sb.windDir += (s.rand() - 0.5) * 1.5; sb.wind = 0.2 + s.rand() * (sb.weather === 'gewitter' ? 2 : 1); }
  climate(s);
  if (sb.weather === 'gewitter' && s.rand() < 0.22) disaster(s, 'blitz', 6 + s.rand() * (N - 12), 6 + s.rand() * (N - 12));
  if (sb.weather === 'duerre' && s.rand() < 0.012 && s.res.length) ignite(s, s.res[(s.rand() * s.res.length) | 0]);
  sync(s);
  // Wer im Wasser oder in einer Steilwand steckt, ertrinkt bei Flut oder rettet sich ans Ufer
  const flood = sb.jobs.some((j) => j.k === 'flut'); for (const u of [...s.units]) if (!u.def.see && s.map.terrain[(u.z | 0) * N + (u.x | 0)]) { s.path.who = u.owner; const f = s.path.nearestFree(u.x, u.z, 14); if (f && Mh.hypot(f[0] - u.x, f[1] - u.z) < (flood ? 2 : 20)) { u.x = u.px = f[0]; u.z = u.pz = f[1]; u.path = null; u.key = ''; } else strike(s, u, 28); }
  if (flood) for (const b of [...s.buildings]) if (s.map.heightAt(b.x, b.z) < -0.2) strike(s, b, b.maxHp * 0.045);
  for (const p of s.players) if (!p.out) { if (sb.income) for (const r of RES) p[r] += sb.income / 60; if (sb.consume) { p.food = Math.max(0, p.food - p.pop * 0.02); if (!p.food && n % 15 === 0) { const u = s.units.find((q) => q.owner === p.id && q.type === 'settler'); if (u) strike(s, u, 60); } } }
  for (const [a, b] of sb.trade) if (relation(s, a, b) !== 'krieg') { const m = (i) => s.buildings.filter((q) => q.owner === i && q.done && (q.def.trade || q.def.post)).length, k = Math.min(4, 0.5 + Math.min(m(a), m(b)) * 0.8); for (const i of [a, b]) if (s.players[i] && !s.players[i].out) s.players[i].coin += k; }
  for (const v in sb.vassal) { const p = s.players[v], l = s.players[sb.vassal[v]]; if (!p || !l) continue; const d = Math.max(0, p.stats.gathered - (p.taxed ?? p.stats.gathered)) * 0.15; p.taxed = p.stats.gathered; const g = Math.min(p.coin, d); p.coin -= g; l.coin += g; }
  if (sb.regen && n % 5 === 0) for (const r of s.res) if (r.type !== 'crate' && !r.k && r.amount < r.max) r.amount = Math.min(r.max, r.amount + r.max * 0.01);
  if (sb.regrow && n % 6 === 0 && Math.floor(sb.season) !== 3) { const T = s.res.filter((r) => r.type === 'tree'); if (T.length && T.length < 2600) for (let i = 0; i < 4; i++) { const t = T[(s.rand() * T.length) | 0], a = s.rand() * 6.283, d = 1 + s.rand() * 3; if (!s.buildings.some((b) => Mh.hypot(b.x - t.x, b.z - t.z) < b.size / 2 + 5)) natureAt(s, 'tree', t.x + Mh.cos(a) * d, t.z + Mh.sin(a) * d); } }
  if (sb.wild && n % 25 === 0) { const D = s.res.filter((r) => r.type === 'deer' && !r.dead); if (D.length > 1 && D.length < 140) { const d = D[(s.rand() * D.length) | 0]; natureAt(s, 'deer', d.x + s.rand() * 2 - 1, d.z + s.rand() * 2 - 1); } }
  for (const q of sb.spawners) if (--q.t <= 0) { q.t = q.every; const num = (i) => s.units.reduce((k, u) => k + (u.owner === i), 0), own = num(q.owner), top = q.even ? Math.max(...s.players.map((p) => (p.id === q.owner ? 0 : num(p.id)))) : 0; // ausgeglichener Nachschub: die schwächere Seite bekommt mehr
    if (s.players[q.owner] && own < (q.even ? 70 : 260)) for (const u of troop(s, spread(q.mix, q.n + Math.max(0, Math.round((top - own) * 0.9))), q.owner, q.x, q.z, 'haufen')) rush(s, u); }
  if (sb.clash && n % 2 === 0) for (const u of s.units) if (!u.order && !u.eng && !u.def.tags.includes('civil') && u.type !== 'explorer' && u.owner !== NEUTRAL && !(s.ais[u.owner] && s.buildings.some((b) => b.owner === u.owner))) rush(s, u);
  civic(s, n); script(s, n);
}
/** Verteilt n Einheiten im Verhältnis der Mischung */
const spread = (mix, n) => { const sum = Object.values(mix).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(mix).map(([t, v]) => [t, Math.max(1, Math.round((v / sum) * n))])); };
function rush(s, u) {
  let b = null, bd = 1e9; for (const e of s.units) if (e.owner !== NEUTRAL && s.hostile(u.owner, e.owner)) { const d = Mh.hypot(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; b = e; } } for (const e of s.buildings) if (!e.cells && s.hostile(u.owner, e.owner)) { const d = Mh.hypot(e.x - u.x, e.z - u.z) + 6; if (d < bd) { bd = d; b = e; } } if (b) s.give(u, { t: 'amove', x: b.x, z: b.z, dir: null });
}
export function burn(s) {
  const sb = na(s), wet = { regen: 0.12, gewitter: 0.2, schnee: 0.25, duerre: 2.4 }[sb.weather] || 1, wx = Mh.sin(sb.windDir), wz = Mh.cos(sb.windDir), fresh = [];
  sb.fires = sb.fires.filter((f) => {
    const e = s.ents.get(f[0]); if (!e) return false; f[1] -= wet < 1 ? 2 : 1; const cx = e.x | 0, cz = e.z | 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const o = s.ents.get(s.occ[(cz + b) * N + cx + a]); if (!o || o === e) continue; const d = Mh.hypot(a, b) || 1, w = 1 + ((a * wx + b * wz) / d) * Math.min(0.95, sb.wind); if (o.kind === 'res' && s.rand() < (0.035 * wet * w) / d) fresh.push(o); else if (o.kind === 'building' && s.rand() < 0.12) strike(s, o, 45); }
    s.near(e.x, e.z, 1.3, (u) => { if (s.rand() < 0.3) strike(s, u, 7); }); if (f[1] <= 0) { s.removeRes(e); return false; } return true;
  });
  for (const e of fresh) ignite(s, e);
}
/** Aufstieg und Fall: Untergang, Neugründung, Aufstände, Ausdehnung, wechselnde Strategie */
function civic(s, n) {
  const sb = s.sb; if (n % 5) return;
  for (const p of s.players) {
    const bs = s.buildings.filter((b) => b.owner === p.id && !b.cells), us = s.units.filter((u) => u.owner === p.id); if (bs.length || us.length) { p.lived = true; p.fell = 0; p.out = false; }
    else if (p.lived && !p.out) { p.out = true; p.lived = false; p.fell = s.tick; tell(s, `${title(s, p.id)} ist untergegangen.`); s.emit('sbnote', { text: `${title(s, p.id)} ist untergegangen.` }); }
    if (!s.ais[p.id]) continue; const tc = bs.some((b) => b.type === 'towncenter');
    if (sb.refound && !tc && p.out && p.fell && s.tick - p.fell > 2400) { const a = s.rand() * 6.283, b = found(s, p.id, M + Mh.cos(a) * 45, M + Mh.sin(a) * 45, 6, true); if (b) { for (const r of RES) p[r] = Math.max(p[r], 400); tell(s, `${title(s, p.id)} kehrt zurück und gründet eine neue Stadt.`); } }
    else if (sb.refound && !tc && !p.out && us.some((u) => u.type === 'settler') && n % 30 === 0) { const u = us.find((q) => q.type === 'settler'); if (found(s, p.id, u.x, u.z)) tell(s, `${title(s, p.id)} baut die Stadt wieder auf.`); }
    if (sb.ai[p.id]?.style === 'expansiv' && tc && n % 120 === 0 && p.age > 0 && p.wood > 600 && bs.filter((b) => b.type === 'towncenter').length < 4) { const at = land(s, p.id, bs[0].x, bs[0].z, 30); if (at) { p.wood -= 600; const b = s.addBuilding('towncenter', p.id, at[0], at[1]); b.auto = true; tell(s, `${title(s, p.id)} gründet eine Tochterstadt.`); } }
    if (sb.ai[p.id]?.style === 'wandel' && n % 60 === 0) { const me = s.score(p), top = Math.max(...s.players.filter((q) => q !== p && !q.out).map((q) => s.score(q)), 1), a = s.ais[p.id], c = sb.ai[p.id], w = me > top * 1.15 ? 'aggressiv' : me < top * 0.75 ? 'defensiv' : 'wirtschaft'; if (c.mood !== w) { c.mood = w; const nw = a.nextWave; dress(s, a, { style: w }); a.nextWave = w === 'aggressiv' ? n + 20 : Math.max(nw, n + 90); } }
  }
  if (sb.revolt && n % 60 === 0 && s.players.filter((p) => !p.out).length < 6) { const L = s.players.filter((p) => !p.out && s.ais[p.id]).sort((a, b) => b.pop - a.pop); if (L[0]?.pop > 55 && s.rand() < 0.25) split(s, L[0].id); }
}
function script(s, n) {
  const me = s.players[0], sb = s.sb;
  for (const e of sb.script) if (!e.ok && n >= e.at * 60) {
    e.ok = true; const tc = s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter') || s.units.find((u) => u.owner === 0) || { x: M, z: M };
    if (e.k === 'nachricht') s.emit('story', { who: 'Nachricht', text: String(e.text || '').slice(0, 300) }); if (e.k === 'geschenk') for (const r of RES) me[r] += 500; if (e.k === 'katastrophe') disaster(s, DISASTERS[e.what] ? e.what : 'meteor', clamp(tc.x + s.rand() * 16 - 8, 5, N - 5), clamp(tc.z + s.rand() * 16 - 8, 5, N - 5), 6); if (e.k === 'wetter') sb.weather = WEATHER[e.what] ? e.what : 'gewitter';
    if (e.k === 'welle' && s.players[e.p]) { const o = s.buildings.find((b) => b.owner === e.p && b.type === 'towncenter') || { x: N - tc.x, z: N - tc.z }; relate(s, 0, e.p, 'krieg', true); for (const u of troop(s, spread({ musketeer: 3, pikeman: 2, hussar: 1 }, clamp(e.n | 0, 1, 150)), e.p, o.x, o.z, 'haufen')) s.give(u, { t: 'amove', x: tc.x, z: tc.z, dir: null }); s.emit('sbnote', { text: 'Eine Angriffswelle ist unterwegs!', bad: true, x: o.x, z: o.z }); }
  }
  if (!sb.goals.length || sb.won) return;
  for (const g of sb.goals) if (!g.ok && goalDone(s, g, n)) { g.ok = true; s.emit('sbnote', { text: 'Ziel erreicht!' }); } if (sb.goals.every((g) => g.ok)) { sb.won = true; tell(s, 'Das Szenario ist geschafft.'); s.emit('sbwin', {}); }
}
export const goalNow = (s, g) => ({ zerstoeren: s.buildings.filter((b) => b.owner === g.p && !b.cells).length, ueberleben: Math.floor(s.tick / 1200), volk: s.players[0].pop, sammeln: Math.floor(s.players[0].stats.gathered), zeitalter: s.players[0].age + 1, siege: s.players[0].stats.kills })[g.k];
const goalDone = (s, g, n) => (g.k === 'zerstoeren' ? n > 5 && goalNow(s, g) === 0 : goalNow(s, g) >= g.n);
/** Schreibt wichtige Ereignisse der Simulation in die Chronik */
export function chronicle(s, e, d) {
  if (e === 'age') tell(s, `${title(s, d.p)} erreicht die ${AGES[d.age].name}.`); if (e === 'pact') tell(s, `${title(s, d.a)} und ${title(s, d.b)} verbünden sich.`); if (e === 'betray') tell(s, `${title(s, d.a)} bricht das Bündnis mit ${title(s, d.b)}.`); if (e === 'collapse' && d.b.type === 'towncenter') tell(s, `Ein Stadtzentrum von ${title(s, d.b.owner)} fällt.`);
}

// ---------- Befehle ----------
const TOGGLES = ['noPop', 'infinite', 'regen', 'consume', ...Object.keys(SYSTEME), 'god', 'godOwn', 'reveal', 'loose', 'regrow', 'wild', 'refound', 'revolt', 'clash', 'autoWeather'], SCOPES = ['free', 'build', 'train', 'tech', 'unlock'];
const RANGE = { maxPop: [10, 1000], income: [0, 5000], gather: [0.1, 20], season: [0, 3.99], yearMin: [0, 120], hour: [0, 23.99], dayMin: [0, 60], wind: [0, 3], windDir: [-10, 10], haze: [0, 1] };
export function sandboxCmd(s, c) {
  const sb = s.sb, es = (c.ids || []).map((i) => s.ents.get(i)).filter(Boolean), P = s.players[c.p]; let r = true;
  switch (c.do) {
    case 'begin': begin(s); return true; case 'undo': return turnBack(s, s.undo, s.redo); case 'redo': return turnBack(s, s.redo, s.undo);
    case 'set': if (TOGGLES.includes(c.k)) sb[c.k] = !!c.v; else if (SCOPES.includes(c.k)) sb[c.k] = clamp(c.v | 0, 0, 2); else if (c.k === 'weather' && WEATHER[c.v]) sb.weather = c.v; else if (RANGE[c.k] && Number.isFinite(+c.v)) sb[c.k] = clamp(+c.v, ...RANGE[c.k]); else return false; break;
    case 'rule': if (!['diplo', 'ships'].includes(c.k)) return false; s.rules[c.k] = !!c.v; s.opts.rules = { ...s.opts.rules, [c.k]: !!c.v }; return true;
    // Gelände und Natur
    case 'sculpt': r = sculpt(s, c); break; case 'ground': return paintGround(s, c); case 'bridge': r = bridge(s, c); break; case 'sea': land0(s); sea(s, c.d); drown(s, 0, 0, N, N); break;
    case 'nature': { const q = clamp(num(c.r, 3), 0, 30), n = q < 1 ? 1 : Math.max(1, Math.round(q * q * clamp(num(c.k, 0.3), 0.02, 1))); r = false; for (let i = 0; i < n; i++) { const a = s.rand() * 6.283, d = Math.sqrt(s.rand()) * (q < 1 ? 0 : q); if (natureAt(s, c.type, c.x + Mh.cos(a) * d, c.z + Mh.sin(a) * d)) r = true; } break; }
    case 'erase': { const q = clamp(num(c.r, 3), 0.5, 30), hit = (e) => Mh.hypot(e.x - c.x, e.z - c.z) < q + (e.kind === 'building' ? e.size / 2 - 0.5 : 0), l = [...(c.what !== 'natur' ? [...s.units, ...s.buildings] : []), ...(c.what !== 'truppen' ? [...s.res, ...s.treasures] : [])].filter(hit); for (const e of l) { touch(s, e); detach(s, e); } r = l.length > 0; break; }
    // Objekte
    case 'spawn': r = troop(s, c.mix || { [c.type]: clamp(c.n | 0 || 1, 1, 300) }, c.owner, num(c.x), num(c.z), c.form, num(c.dir), c.mod).map((u) => u.id); if (!r.length) r = false; break;
    case 'place': r = put(s, c)?.id || false; break;
    case 'walls': { if (!s.players[c.owner]) return false; const keep = s.players[c.owner].wood; s.players[c.owner].wood = 1e9; const art = Object.hasOwn(ZIEHBAR, c.art) ? c.art : 'wall', q = s.players[c.owner].w.lager, st = q.stone; q.stone = 1e9; const pl = s.wallPlan(c.owner, c.x, c.z, c.x1, c.z1, art); s.players[c.owner].wood = keep; if (st == null) delete q.stone; else q.stone = st; let n = 0; for (const k of pl.cells) if ((k.place || sb.loose) && clearFor(s, art, k.x, k.z, [[k.x, k.z]])) { made(s, s.addBuilding(art, c.owner, k.x, k.z, true)); n++; } if (n) s.players[c.owner].out = false; r = n; break; }
    case 'gear': for (const e of es) { touch(s, e); if (e.kind === 'unit') { gear(s, e, c); if (c.life != null) e.hp = Math.max(1, e.maxHp * clamp(num(c.life, 1), 0.01, 1)); } else if (e.kind === 'building') { if (c.life != null) { e.hp = Math.max(1, e.maxHp * clamp(num(c.life, 1), 0.01, 1)); if (!e.done && c.life >= 1) s.raise(e, 1); } if (c.god != null) e.god = !!c.god; if (c.rot != null) { e.rot = (c.rot | 0) % 4; s.emit('swap', { id: e.id }); s.emit('building+', { id: e.id }); } } else if (e.kind === 'res' && c.amount != null) { e.amount = clamp(num(c.amount, 100), 1, 1e6); e.max = Math.max(e.max, e.amount); } } break;
    case 'owner': if (c.to !== NEUTRAL && !s.players[c.to]) return false; for (const e of es) { touch(s, e); own(s, e, c.to); } break;
    case 'move': { const l = es.filter((e) => e.kind === 'unit'), b = es.find((e) => e.kind === 'building' && !e.cells); if (b) { const q = strip(b), [x, z] = s.snap(b.type, c.x, c.z); touch(s, b); detach(s, b); if (canPut(s, b.type, x, z)) { q.x = x; q.z = z; q.rally = null; const art = q.feld?.art; delete q.feld; attach(s, q); const n = s.ents.get(q.id); if (art && n?.feld) { n.feld.art = art; n.feld.c.fill(art); } regrid(s, x | 0, z | 0, x | 0, z | 0); } else { attach(s, q); r = false; } break; }
      if (!l.length) return false; const cx = l.reduce((a, u) => a + u.x, 0) / l.length, cz = l.reduce((a, u) => a + u.z, 0) / l.length; for (const u of l) { touch(s, u); s.path.who = u.owner; const f = s.path.nearestFree(clamp(c.x + u.x - cx, 3, N - 3), clamp(c.z + u.z - cz, 3, N - 3)); if (f) { u.x = u.px = f[0]; u.z = u.pz = f[1]; u.rx = u.rz = undefined; s.setOrder(u, null); u.queue = []; u.post = null; if (u.home) u.home = [u.x, u.z]; } } break; }
    case 'clone': { const l = es.filter((e) => e.kind === 'unit'), b = es.find((e) => e.kind === 'building' && !e.cells), ids = []; if (b) { r = put(s, { type: b.type, owner: b.owner, x: c.x, z: c.z, rot: b.rot, god: b.god })?.id || false; break; } if (!l.length) return false; const cx = l.reduce((a, u) => a + u.x, 0) / l.length, cz = l.reduce((a, u) => a + u.z, 0) / l.length; for (const u of l) for (const n of troop(s, { [u.type]: 1 }, u.owner, c.x + u.x - cx, c.z + u.z - cz, 'block', u.dir, u.mod)) { n.hp = n.maxHp * (u.hp / u.maxHp); ids.push(n.id); } r = ids; break; }
    case 'del': for (const e of es) { touch(s, e); detach(s, e); } break;
    case 'heal': for (const e of c.p != null ? [...s.units, ...s.buildings].filter((q) => q.owner === c.p) : c.all ? [...s.units, ...s.buildings] : es) if (e.maxHp && (e.kind === 'unit' || e.done)) e.hp = e.maxHp; break;
    case 'revive': { const l = sb.dead.filter((d) => c.p == null || d.owner === c.p).slice(-(c.n | 0 || 40)); for (const d of l) { s.emit('erwacht', { x: d.x, z: d.z }); const u = troop(s, { [d.type]: 1 }, d.owner, d.x, d.z)[0]; if (u && d.mod) { gear(s, u, d.mod); u.hp = u.maxHp; } } sb.dead = sb.dead.filter((d) => !l.includes(d)); r = l.length; break; }
    case 'killall': for (const u of [...s.units]) if (c.p == null || u.owner === c.p) s.kill(u, null); s.respawn = []; break;
    case 'razeall': for (const b of [...s.buildings]) if ((c.p == null || b.owner === c.p) && s.ents.has(b.id)) s.destroy(b, null); break;
    // Völker
    case 'side': r = addSide(s, { civ: CIVS[c.civ] ? c.civ : 'nordmark', name: c.name, color: c.color, ai: !!c.ai, style: STYLES[c.style] ? c.style : 'standard', level: LEVELS[c.level] ? c.level : undefined }); if (r < 0) return false; tell(s, `${title(s, r)} betritt die Welt.`); break;
    case 'found': if (!P) return false; r = !!found(s, c.p, num(c.x, M), num(c.z, M), 6, true); if (r) { for (const k of RES) P[k] = Math.max(P[k], 600); tell(s, `${title(s, c.p)} gründet eine Stadt.`); } break;
    case 'unside': if (!P || c.p === 0) return false; for (const e of [...s.units, ...s.buildings]) if (e.owner === c.p) detach(s, e); P.out = true; P.lived = false; P.fell = 0; steer(s, c.p, { on: false }); s.undo = []; s.redo = []; tell(s, `${title(s, c.p)} wurde entfernt.`); break;
    case 'player': if (!P) return false; if (c.name != null) P.name = cleanName(c.name); if (cleanColor(c.color)) { P.color = c.color; s.emit('recolor', {}); } if (CIVS[c.civ]) { for (const k of RES) P.gather[k] *= (CIVS[c.civ].gather?.[k] || 1) / (CIVS[P.civ].gather?.[k] || 1); P.civ = c.civ; s.opts.civs = s.opts.civs.map((v, i) => (i === c.p ? c.civ : v)); s.emit('recolor', {}); }
      if (c.res) for (const k of RES) if (c.res[k] != null) P[k] = clamp(num(c.res[k], P[k]), 0, 1e7); if (c.add) for (const k of RES) P[k] = Math.max(0, P[k] + num(c.add)); if (c.age != null) { P.age = clamp(c.age | 0, 0, 4); P.aging = false; for (const b of s.buildings) if (b.owner === c.p) b.queue = b.queue.filter((q) => !q.age); s.emit('age', { p: c.p, age: P.age }); }
      if (c.techs) for (const t in TECHS) if (!P.techs.has(t)) { P.techs.delete(t + '?'); P.techs.add(t); s.grant(P, TECHS[t]); } if (c.ships) P.ships += 5; if (c.bonus) for (const k of ['gather', 'dmg', 'hp', 'train']) if (c.bonus[k] != null) { const now = (P.bonus ||= { gather: 1, dmg: 1, hp: 1, train: 1 }), v = clamp(num(c.bonus[k], 1), 0.1, 10), f = v / now[k]; now[k] = v; if (k === 'gather') s.grant(P, { mods: { food: f, wood: f, coin: f } }); else s.grant(P, { [k]: k === 'train' ? 1 / f : f }); } break;
    case 'ai': if (!P) return false; r = steer(s, c.p, c); break; case 'aiall': for (const p of s.players) if (c.v.freeze != null ? sb.ai[p.id]?.on : !p.out) steer(s, p.id, c.v); break;
    case 'possess': r = possess(s, c.p); break; case 'split': r = split(s, c.p); break;
    case 'bless': { if (!P) return false; const f = c.bad ? 0.7 : 1.35; for (const k of RES) P.gather[k] *= f; P.dmg *= f; sb.jobs.push({ at: s.tick + 2400, k: 'segen', p: c.p, f }); tell(s, `${title(s, c.p)} wird ${c.bad ? 'verflucht' : 'gesegnet'}.`); break; }
    // Diplomatie
    case 'rel': r = relate(s, c.a, c.b, c.st); break; case 'relall': { const L = s.players.filter((p) => !p.out).map((p) => p.id); for (const a of L) for (const b of L) if (a < b) relate(s, a, b, c.st === 'teams' ? (a % 2 === b % 2 ? 'bund' : 'krieg') : c.st, true); tell(s, c.st === 'teams' ? 'Zwei Lager stehen sich gegenüber.' : `Überall: ${RELATIONS[c.st]}`); break; }
    case 'trade': { if (c.a === c.b || !s.players[c.a] || !s.players[c.b]) return false; const i = sb.trade.findIndex(([x, y]) => (x === c.a && y === c.b) || (x === c.b && y === c.a)); if (i >= 0) sb.trade.splice(i, 1); else { sb.trade.push([c.a, c.b]); if (relation(s, c.a, c.b) === 'krieg') relate(s, c.a, c.b, 'frieden'); } break; }
    case 'vassal': if (c.a === c.b || !s.players[c.a] || (c.b != null && !s.players[c.b])) return false; if (c.b == null) delete sb.vassal[c.a]; else { sb.vassal[c.a] = c.b; relate(s, c.a, c.b, 'bund'); } break;
    // Macht und Schlacht
    case 'disaster': r = disaster(s, c.k, num(c.x, M), num(c.z, M), c.r); break; case 'stopfire': sb.fires = []; for (const b of s.buildings) delete b.brand; break;
    case 'ereignis': { const E = Object.hasOwn(EREIGNIS, c.k) && EREIGNIS[c.k]; if (!E || !zaehltEreignis(s)) return false; r = false; for (const p of E.wer === 'land' ? s.players : [P]) if (p && !p.out && starte(s, p, c.k)) r = true; break; }
    case 'charge': sb.clash = true; for (const u of s.units) if (!u.def.tags.includes('civil') && u.owner !== NEUTRAL && u.type !== 'explorer') rush(s, u); break; case 'halt': sb.clash = false; for (const u of s.units) { u.eng = 0; u.post = null; if (u.order?.t === 'amove') s.setOrder(u, null); } break;
    case 'spawner': if (!s.players[c.owner]) return false; if (sb.spawners.length >= 24) return false; sb.spawners.push({ id: Math.max(0, ...sb.spawners.map((q) => q.id)) + 1, owner: c.owner, x: clamp(num(c.x), 4, N - 4), z: clamp(num(c.z), 4, N - 4), mix: Object.fromEntries(Object.entries(c.mix || {}).filter(([t]) => UNITS[t])), n: clamp(c.n | 0, 1, 80), every: clamp(c.every | 0, 5, 1200), t: 3 }); break; case 'unspawner': sb.spawners = c.id == null ? [] : sb.spawners.filter((q) => q.id !== c.id); break;
    // Szenario
    case 'goal': if (!GOALS[c.k]) return false; sb.goals.push({ k: c.k, n: clamp(num(c.n, 1), 1, 1e6), p: clamp(c.p | 0, 0, s.players.length - 1) }); sb.won = false; break; case 'ungoal': sb.goals.splice(c.i, 1); break;
    case 'script': if (!SCRIPT[c.k]) return false; sb.script.push({ k: c.k, at: clamp(num(c.at), 0, 600), n: clamp(c.n | 0 || 12, 1, 150), p: clamp(c.p | 0, 0, s.players.length - 1), text: String(c.text || '').slice(0, 300), what: String(c.what || '') }); break; case 'unscript': sb.script.splice(c.i, 1); break;
    case 'generate': { const m = generateMap(clamp(c.seed | 0, 1, 99999), { n: 2, plain: c.map === 'plain', flat: c.map === 'flat' }); land0(s); for (const e of [...s.units, ...s.buildings, ...s.res, ...s.treasures]) { touch(s, e); detach(s, e); } s.map.h.set(m.h); s.map.ground.fill(0); s.map.deck.fill(0); s.weg.fill(0); s.emit('ground', {}); regrid(s); for (const q of m.res) natureAt(s, q.type, q.x, q.z); s.path.who = 0; break; }
    case 'clearworld': for (const e of [...s.units, ...s.buildings, ...s.res, ...s.treasures]) { touch(s, e); detach(s, e); } sb.fires = []; break;
    default: return false;
  }
  after(s); return r;
}
/** Setzt eine exportierte Karte in eine leere Welt ein */
export function applyMap(s, d) {
  const h = new Float32Array(unpack(d.h).buffer), g = unrle(d.g), k = unrle(d.d); if (h.some((v) => !Number.isFinite(v)) || !Array.isArray(d.res) || d.res.length > 12000) throw new Error('Die Karte ist beschädigt.');
  for (const e of [...s.units, ...s.buildings, ...s.res, ...s.treasures]) detach(s, e); s.map.h.set(h.map((v) => clamp(v, -6, 12))); s.map.ground.set(g.map((v) => Math.min(4, v))); s.weg.fill(0); s.map.deck.set(k.map((v) => (v ? 1 : 0))); regrid(s); for (const r of d.res) if (Array.isArray(r) && RESOURCES[r[0]] && inside(+r[1], +r[2], 2)) natureAt(s, r[0], +r[1], +r[2]); after(s);
}
export const exportMap = (s) => ({ typ: 'age-of-lands-karte', v: 1, ...mapData(s), res: s.res.map((r) => [r.type, r.x, r.z]) });
