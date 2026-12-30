import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as M from '../src/sim/mathe.js';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { befehl, regeln, vorgabe, sauber, hindernis, JE_ZUG } from '../src/net/regeln.js';
import { Netz, pruefsumme } from '../src/net/netz.js';

const PORT = 5391, warte = (ms) => new Promise((r) => setTimeout(r, ms));
async function bis(f, was, ms = 8000) { const e = Date.now() + ms; while (!f()) { if (Date.now() > e) assert.fail('Zeit abgelaufen: ' + was); await warte(15); } }
const mem = {}; globalThis.location = { protocol: 'http:', host: `127.0.0.1:${PORT}` }; globalThis.sessionStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v), removeItem: (k) => delete mem[k] };

/** Ein Mitspieler ohne Bild: echte Verbindung, echte Simulation */
class Spieler {
  constructor(hallo) {
    const n = (this.n = new Netz()); this.texte = []; this.bilder = [];
    n.on('platz', (m) => (this.token = m.token)).on('fehler', (m) => this.texte.push(m.text)).on('chat', (m) => this.texte.push(m.text)).on('bild?', (m) => this.bilder.push(m.fuer)).on('weiter', () => { this.weiter = true; this.bereit(); })
      .on('start', (m) => { this.start = m; this.sim = m.sim ? restore(m.sim) : new Sim(m.opts); this.sim.blick(m.ich); this.spiele(); this.bereit(); }).on('z', () => this.spiele()); n.verbinde(hallo);
  }
  bereit() { this.n.sende({ t: 'bereit', n: this.sim.tick / JE_ZUG | 0 }); }
  spiele() { const s = this.sim; if (!s || this.haelt) return; for (;;) { if (this.bilder.length && s.tick % JE_ZUG === 0) { const b = JSON.parse(JSON.stringify(snapshot(s))); for (const f of this.bilder.splice(0)) this.n.sende({ t: 'bild', fuer: f, n: s.tick / JE_ZUG, sim: b }); } if (!this.n.schritt(s)) break; s.events.length = 0; } }
  get code() { return this.n.raum?.code; }
  get ich() { return this.sim.players[this.sim.me]; }
}
let server, ordner;
test.before(async () => {
  ordner = mkdtempSync(path.join(tmpdir(), 'aol-')); writeFileSync(path.join(ordner, 'index.html'), '<!doctype html><p>Probe</p>');
  server = spawn(process.execPath, ['server/mitspielen.mjs', '--port', PORT, '--ohne-link', '--ohne-browser', '--ordner', ordner], { stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r) => server.stdout.once('data', r));
});
test.after(() => { server.kill(); rmSync(ordner, { recursive: true, force: true }); });

test('Eigene Winkelfunktionen stimmen mit Math überein', () => {
  for (let i = 0; i < 20000; i++) { const a = Math.sin(i * 7.77) * 500, b = Math.cos(i * 3.3) * 200; assert.ok(Math.abs(M.sin(a) - Math.sin(a)) < 1e-12 && Math.abs(M.cos(a) - Math.cos(a)) < 1e-12); assert.ok(Math.abs(M.atan2(a, b) - Math.atan2(a, b)) < 1e-14); }
  for (const [y, x] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]]) assert.equal(M.atan2(y, x), Math.atan2(y, x));
});
test('Prüfregeln: Namen, Regeln und Befehle aus dem Netz', () => {
  assert.equal(sauber('<img src=x onerror="a()">'), 'img src=x onerror=a('); const v = vorgabe(); assert.deepEqual(regeln(v, { mode: '__proto__', level: 'constructor', start: 5, seed: 'x', tempo: 99 }), { ...v, seed: 7 }); assert.equal(regeln(v, { mode: 'sandbox' }).mode, v.mode);
  for (const c of [null, 5, {}, { c: 'sb' }, { c: 'cmd' }, { c: 'move', ids: [1] }, { c: 'move', ids: [1], x: NaN, z: 1 }, { c: 'move', ids: 'x', x: 1, z: 1 }, { c: 'tribute', to: 1, res: 'food', n: -500 }, { c: 'train', b: 1, type: 'constructor' }, { c: 'stance', ids: [1], s: 'x' }]) assert.equal(befehl(c), null, JSON.stringify(c));
  assert.deepEqual(befehl({ c: 'move', ids: [3], x: 9999, z: 5, boese: 1 }).boese, undefined); assert.ok(hindernis([{ art: 'mensch', team: 0 }, { art: 'mensch', team: 0 }], v)); assert.equal(hindernis([{ art: 'mensch', team: 0 }, { art: 'ki', team: 1 }], v), '');
});
test('Jeder Befehl der Oberfläche kommt unverändert durch die Prüfung', () => {
  const UI = readdirSync('src/ui').filter((f) => f.endsWith('.js')).map((f) => readFileSync('src/ui/' + f, 'utf8')).join('\n'), alle = new Set([...UI.matchAll(/\{ c: '([a-z]+)'/g)].map((m) => m[1])); alle.delete('sb'); assert.ok(alle.size > 40);
  const voll = { ids: [1], x: 5, z: 6, x1: 7, z1: 8, b: 3 }; for (const c of alle) assert.ok(befehl({ c, ...voll, ...(c === 'stance' && { s: 'hold' }), ...(c === 'tribute' && { n: 100 }) }), c);
  for (const c of [{ c: 'stadt', k: 'steuer', v: 7 }, { c: 'regel', g: 'bread', k: 'kauf', v: false }, { c: 'regel', g: 'bread', k: 'max', v: 300 }, { c: 'werk', b: 4, k: 'last', v: 3, alle: true }, { c: 'ware', g: 'bread', n: 10, buy: true }, { c: 'strasse', art: 0, x: 5, z: 5, x1: 9, z1: 5 }, { c: 'wall', art: 'burgmauer', ids: [1], x: 5, z: 5, x1: 9, z1: 5 }, { c: 'plan', type: 'weg2', x: 5, z: 5, x1: 9, z1: 5 }, { c: 'plan', type: 'house', x: 5, z: 5, rot: 3 }, { c: 'planweg', alle: true }, { c: 'planbau', an: true }, { c: 'versetzen', b: 4, x: 5, z: 5, rot: 1 }, { c: 'route', k: 'neu', ziel: 'nordhaven', aus: 'food', min: 500, ein: 'ore', max: 100, hafen: 7 }, { c: 'route', id: 1, k: 'schiff', d: -1 }, { c: 'route', id: 1, k: 'ziel', v: 'nordhaven' }, { c: 'ereignis', k: 'haendler', ja: true }, { c: 'frucht', b: 4, art: 'grain' }, { c: 'turm', b: 4, art: 'rundturm' }, { c: 'landen', ids: [4], nur: [9, 10] }, { c: 'bord', ids: [4], t: 9 }, { c: 'ruestung', v: true }, { c: 'smart', ids: [1], x: 5, z: 5, o: true }]) assert.deepEqual(befehl(c), c);
  for (const c of [{ c: 'stadt', k: 'constructor', v: 1 }, { c: 'stadt', k: 'steuer', v: 1.5 }, { c: 'stadt', k: 'steuer', v: {} }, { c: 'strasse', art: '<b>', x: 5, z: 5, x1: 9, z1: 5 }, { c: 'strasse', art: 1, x: 5, z: 5 }, { c: 'route', k: 'neu', ziel: '__proto__' }, { c: 'landen', ids: [4], nur: 'x' }, { c: 'versetzen', x: 5, z: 5 }]) assert.equal(befehl(c), null, JSON.stringify(c));
});
test('Beliebige zugelassene Befehle bringen keine Simulation zum Absturz', () => {
  let r = 7; const z = (n) => ((r = (r * 48271) % 2147483647) % n), s = new Sim({ ai: [false, false], civs: ['albion', 'sahran'], seed: 3, start: 'reich' }), W = ['steuer', 'ration', 'kauf', 'max', 'last', 'vorrang', 'neu', 'an', 'aus', 'ein', 'weg', 'ziel', 'schiff', 'fest', 'haendler', 'bread', 'food', 'ore', 'nordhaven', 'house', 'farm', 'weg1', 'burgmauer', 'rundturm', 'mauerturm', 'graben', 'settler', 'grain', 'quatsch'];
  s.players[0].age = 3; const C = ['ausbau', 'stadt', 'regel', 'werk', 'pause', 'ware', 'ruestung', 'entlassen', 'strasse', 'plan', 'planweg', 'planbau', 'versetzen', 'route', 'bord', 'landen', 'ereignis', 'frucht', 'treppe', 'turm', 'staerken', 'build', 'wall', 'train', 'research', 'trade']; let durch = 0;
  for (let i = 0; i < 6000; i++) { const c = { c: C[z(C.length)] }; for (const k of ['x', 'z', 'x1', 'z1']) if (z(8)) c[k] = z(160) + 0.5; for (const k of ['t', 'b', 'i', 'id', 'n', 'rot', 'min', 'hafen']) if (z(2)) c[k] = z(2) ? s.buildings[z(s.buildings.length)].id : z(9); for (const k of ['type', 'k', 'g', 'ziel', 'aus', 'ein', 'art', 'res', 'tech']) if (z(3)) c[k] = W[z(W.length)]; if (z(2)) c.art = z(4); if (z(2)) c.v = z(3) ? z(12) : W[z(W.length)]; for (const k of ['an', 'ja', 'alle', 'buy', 'q']) if (z(2)) c[k] = true; if (z(2)) c.d = 1; if (z(6)) c.ids = [s.units[z(s.units.length)].id]; const q = befehl(c); if (q) { durch++; assert.doesNotThrow(() => s.cmd(0, q), JSON.stringify(q)); } if (i % 10 === 0) { s.step1(); s.events.length = 0; } }
  assert.ok(durch > 1500, `${durch} zugelassen`); JSON.stringify(snapshot(s)); assert.ok(s.players.every((p) => [p.food, p.wood, p.coin].every((q) => Number.isFinite(q) && q >= 0)));
});
test('Auslieferung: nur der Spielordner, mit Auskunft über den Link', async () => {
  const u = `http://127.0.0.1:${PORT}`, h = async (p, o) => (await fetch(u + p, o)).status; assert.equal(await h('/?raum=ABCD'), 200); assert.equal((await (await fetch(u + '/api/mitspielen')).json()).spiel, 'age-of-lands');
  for (const p of ['/..%2f..%2fpackage.json', '/%2e%2e/package.json', '/..%5cpackage.json', '/package.json', '/index.html%00.js']) assert.ok((await h(p)) >= 400, p); assert.equal(await h('/', { method: 'POST' }), 405);
});
test('Zwei Menschen und eine KI bleiben gleich, auch nach Abriss, Neuladen und Abweichung', async () => {
  const a = new Spieler({ neu: true, name: 'Anna' }); await bis(() => a.code, 'Raum'); const b = new Spieler({ raum: a.code, name: 'Anna<b>' }); await bis(() => b.n.raum && a.n.raum.plaetze[1].art === 'mensch', 'zweiter Spieler');
  assert.equal(a.n.raum.plaetze[1].name, 'Annab'); b.n.sende({ t: 'regeln', r: { mode: 'treaty' } }); b.n.sende({ t: 'los' }); b.n.sende({ t: 'ich', civ: 'sahran', team: 1 }); a.n.sende({ t: 'platz', i: 2, art: 'ki', team: 0 }); a.n.sende({ t: 'regeln', r: { seed: 11, tempo: 2 } });
  await bis(() => a.n.raum.plaetze[2].art === 'ki' && a.n.raum.r.tempo === 2, 'Regeln'); assert.equal(a.n.raum.r.mode, 'supremacy', 'nur der Gastgeber ändert Regeln'); assert.ok(!a.n.raum.laeuft); a.n.sende({ t: 'los' }); await bis(() => a.sim?.tick > 40 && b.sim?.tick > 40, 'Beginn');
  assert.deepEqual([a.sim.me, b.sim.me], [0, 1]); assert.equal(b.ich.civ, 'sahran');
  const leute = (s) => s.sim.units.filter((u) => u.owner === s.sim.me && u.type === 'settler').map((u) => u.id), gleich = async (x, y, was) => { let ok = false; await bis(() => { x.haelt = y.haelt = false; x.spiele(); y.spiele(); return (ok = x.sim.tick === y.sim.tick); }, was); assert.equal(pruefsumme(x.sim), pruefsumme(y.sim), was); assert.ok(ok); };
  const ziel = b.sim.units.find((u) => u.owner === 1), v = { x: ziel.x, z: ziel.z }; a.n.befehl({ c: 'move', ids: [ziel.id], x: 80, z: 80 }); await warte(400); assert.ok(Math.hypot(ziel.x - v.x, ziel.z - v.z) < 6, 'fremde Truppen gehorchen nicht');
  a.n.befehl({ c: 'move', ids: leute(a), x: 60, z: 100 }); b.n.befehl({ c: 'move', ids: leute(b), x: 100, z: 60 }); await warte(500); await gleich(a, b, 'nach Befehlen'); assert.ok(a.sim.units.some((u) => leute(b).includes(u.id) && u.order), 'Befehl von B wirkt bei A');
  // Wirtschaft, Straßen und Baupläne laufen über dieselbe Leitung
  const zb = b.sim.buildings.find((q) => q.owner === 1 && q.type === 'towncenter'), frei = (t, r0) => { for (let r = r0; r < 40; r++) for (let k = 0; k < 40; k++) { const [x, z] = b.sim.snap(t, zb.x + Math.sin(k * 0.157) * r, zb.z + Math.cos(k * 0.157) * r); if (b.sim.canPlace(t, x, z, 1)) return [x, z]; } }, [hx, hz] = frei('house', 9);
  b.n.befehl({ c: 'stadt', k: 'steuer', v: 7 }); a.n.befehl({ c: 'stadt', k: 'ration', v: 6 }); b.n.befehl({ c: 'plan', type: 'house', x: hx, z: hz, rot: 1 }); b.n.befehl({ c: 'planbau', an: true }); b.n.befehl({ c: 'stop', ids: leute(b) }); b.n.befehl({ c: 'strasse', art: 1, x: zb.x + 5.5, z: zb.z + 5.5, x1: zb.x + 9.5, z1: zb.z + 5.5 }); await warte(500); await gleich(a, b, 'nach Wirtschaftsbefehlen');
  assert.equal(a.sim.players[1].w.stadt.steuer, 7); assert.equal(b.sim.players[0].w.stadt.ration, 6); assert.ok(a.sim.players[1].w.plan?.length || a.sim.buildings.some((q) => q.owner === 1 && q.type === 'house'), 'Bauplan kommt an'); await bis(() => { a.spiele(); return a.sim.buildings.some((q) => q.owner === 1 && q.type === 'house'); }, 'Haus aus dem Plan', 15000); await gleich(a, b, 'nach dem Bauplan');
  b.n.ws.close(); await bis(() => b.weiter, 'Wiederverbindung'); await gleich(a, b, 'nach kurzem Abriss');
  // Seite neu geladen: Token vorhanden, Simulation weg
  b.n.zu = true; b.n.ws.close(); await warte(300); const c = new Spieler({ raum: a.code, token: b.token }); await bis(() => c.sim, 'Neuladen'); assert.ok(c.start.sim, 'Stand kommt vom Mitspieler'); assert.equal(c.sim.me, 1); await gleich(a, c, 'nach Neuladen');
  // Künstliche Abweichung wird erkannt und behoben
  const war = c.start; c.sim.players[0].food += 77; await bis(() => c.start !== war, 'Abgleich', 15000); assert.ok(c.start.abgleich); await gleich(a, c, 'nach Abgleich');
  a.n.sende({ t: 'pause' }); await bis(() => c.n.wer === 'Anna', 'Pause'); const t = c.n.bis; await warte(350); assert.ok(c.n.bis - t <= 1); c.n.sende({ t: 'pause' }); await bis(() => c.n.bis > t + 3, 'Weiter');
  c.n.sende({ t: 'chat', text: 'Hallo <Anna>' }); await bis(() => a.texte.includes('Hallo Anna'), 'Nachricht');
  c.n.gehen(); await bis(() => a.sim.over, 'Aufgabe beendet die Partie'); assert.ok(a.sim.over.winners.includes(0)); a.n.sende({ t: 'lobby' }); await bis(() => !a.n.raum.laeuft && a.n.raum.plaetze[1].art === 'offen', 'zurück im Raum'); a.n.gehen();
});
test('Allein im Raum: Nach dem Neuladen wird die Partie aus den Zügen aufgebaut; falsche Räume werden abgewiesen', async () => {
  const x = new Spieler({ raum: 'QQQQQ', name: 'X' }); await bis(() => x.texte.length, 'Absage'); assert.match(x.texte[0], /gibt es nicht/);
  const a = new Spieler({ neu: true, name: 'Solo' }); await bis(() => a.code, 'Raum'); a.n.sende({ t: 'platz', i: 1, art: 'ki' }); a.n.sende({ t: 'los' }); await bis(() => a.sim?.tick > 60, 'Beginn'); const code = a.code; a.n.zu = true; a.n.ws.close(); await warte(200);
  const b = new Spieler({ raum: code, token: a.token }); await bis(() => b.sim?.tick > a.sim.tick + 20, 'Fortsetzung'); assert.ok(!b.start.sim); b.n.gehen();
});
test('Mehrspieler: Die Partie endet erst, wenn alle Menschen ausgeschieden sind', () => {
  const s = new Sim({ mp: true, civs: ['albion', 'sahran', 'nordmark'], teams: [0, 1, 2], ai: [false, false, true], seed: 3 }); s.cmd(0, { c: 'resign' }); for (let i = 0; i < 40; i++) s.step1(); assert.ok(s.players[0].out && !s.over); s.cmd(1, { c: 'resign' }); for (let i = 0; i < 40; i++) s.step1(); assert.ok(s.over);
});
