import '@fontsource/im-fell-english-sc/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sans/800.css';
import './ui/style.css';
import { Sim } from './sim/sim.js';
import { DT, N } from './sim/data.js';
import { SUBMODES } from './sim/sandbox.js';
import { options } from './sim/scenarios.js';
import * as start from './ui/menu.js';
import { schirm, bilder } from './ui/laden.js';
import { starte } from './ui/auswahl.js';
import { aufView, bildDran, massstab } from './ui/einstellungen.js';
import { U } from './render/shared.js';
import { BASES } from './sim/map.js';
import { View, portraits, laden } from './render/view.js';
import { Game } from './ui/game.js';
import { Sound } from './audio/engine.js';
import { Soundscape } from './audio/world.js';
import { Music } from './music/player.js';
import { restore, snapshot } from './sim/save.js';
import { Netz } from './net/netz.js';
import { starte as spracheStarten, setze, fehlt } from './sprache/sprache.js';
import { JE_ZUG } from './net/regeln.js';

const ui = document.getElementById('ui'), sound = new Sound(), music = (sound.music = new Music()), scape = new Soundscape(sound);
let view, sim, game, netz = null, bilder_ = [], last = 0, acc = 0, time = 0;

/** Jede Partie bekommt eine frische Zeichenfläche, damit kein GPU-Zustand übrig bleibt. */
function newView(s) {
  if (view) { view.r.dispose(); view.r.forceContextLoss(); }
  const old = document.getElementById('gl'), c = old.cloneNode(); old.replaceWith(c);
  U.uFow.value = 1; const v = new View(c, s, sound); aufView(v); return v;
}
/** Klang startet mit der ersten Eingabe, vorher lässt der Browser ihn nicht zu. */
function wake() { sound.start(); music.start(sound.c); }
for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake, { once: true });
async function menu(tab) {
  if (tab === 'raum' && netz && !netz.zu) { netz.sende({ t: 'lobby' }); netz.spielt = false; tab = 'mehrspieler'; } else if (netz && tab !== 'mehrspieler') { netz.gehen(); netz = null; }
  game?.autosave(); game?.destroy(); game = null; const stand = schirm(ui); await stand(0.25, 'Die Karten werden ausgerollt …');
  sim = new Sim({ seed: 7, ai: [true, true], start: 'reich', level: 'hard' }); for (let i = 0; i < 20 * 200; i++) sim.step1();
  sim.events.length = 0; await stand(0.6, 'Das Land wird vermessen …'); view = newView(sim); view.menu = true; scape.enter(sim, view); view.look.dist = view.look.tdist = 26; view.focus(BASES[0].x, BASES[0].z + 2, true); view.abend(); view.ride = fahrt;
  await stand(0.95, 'Die Fahnen werden gehisst …'); await laden(); await Promise.race([bilder(), new Promise((r) => setTimeout(r, 6000))]); music.enter(null); start.show(ui, play, tab, { music, sound, view: () => view, netz: () => netz, trete, verlasse: () => { if (netz) netz.gehen(); netz = null; } });
}
const ruhig = matchMedia('(prefers-reduced-motion:reduce)'), maus = { x: 0, y: 0, gx: 0, gy: 0 };
addEventListener('pointermove', (e) => { maus.gx = e.clientX / innerWidth - 0.5; maus.gy = e.clientY / innerHeight - 0.5; });
/** Kamerafahrt im Hauptmenü: niedrig um das Stadtzentrum, die Stadt steht rechts der Tafeln; die Maus verschiebt den Blick leicht */
function fahrt(dt = 0) {
  const c = view.cam, b = BASES[0], t = ruhig.matches ? 0 : time, k = 1 - Math.exp(-dt * 2.5); maus.x += (maus.gx - maus.x) * k; maus.y += (maus.gy - maus.y) * k; const a = 0.42 + Math.sin(t * 0.045) * 0.42, r = 19 + Math.sin(t * 0.031) * 2.5, f = 40;
  if (c.fov !== f) { c.fov = f; view.resize(); } const x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, y = Math.max(0, sim.h(b.x, b.z)), l = innerWidth > innerHeight ? 5.5 : 0; c.position.set(x + Math.cos(a) * maus.x * 1.6, Math.max(y + 5.6, sim.h(x, z) + 3.4) - maus.y * 0.9, z - Math.sin(a) * maus.x * 1.6); c.lookAt(b.x - Math.cos(a) * l, y + 2.3, b.z + Math.sin(a) * l); c.updateMatrixWorld();
}
// ---------- Mehrspieler ----------
let laedt = null; // die zuletzt gemeldete Partie; eine neuere Meldung löst sie ab
/** Betritt oder eröffnet einen Raum. zeige(m) hält die Raumseite im Menü auf dem Laufenden. */
function trete(hallo, zeige) {
  if (netz) netz.gehen(); const n = (netz = new Netz()), G = () => (game?.netz === n ? game : null);
  n.zeige = zeige; n.on('raum', () => n.zeige?.()).on('start', (m) => { laedt = m; spiele(m); }).on('fehler', (m) => { if (netz !== n) return; if (m.ende) { netz = null; n.spielt = false; if (G() || laedt) { laedt = null; menu('mehrspieler').then(() => start.meldung(m.text)); return; } } n.zeige?.(m.text); })
    .on('weg', () => { G()?.netzStand(true); n.zeige?.('Verbindung unterbrochen. Neuer Versuch …'); }).on('warten', (m) => { G()?.netzStand(); const e = document.getElementById('ladetext'); if (e && m.auf.length) e.textContent = `Warten auf ${m.auf.join(', ')} …`; })
    .on('pause', () => G()?.netzStand()).on('weiter', () => { const g = G(); if (!g) return; netz.sende({ t: 'bereit', n: Math.floor(sim.tick / JE_ZUG) }); g.netzStand(); g.log('Die Verbindung steht wieder.'); }).on('info', (m) => G() ? G().log(m.text) : 0).on('chat', (m) => { (n.verlauf ||= []).push(m); if (n.verlauf.length > 60) n.verlauf.shift(); G() ? G().nachricht(m) : n.chat?.(m); })
    .on('bild?', (m) => { bilder_.push(m.fuer); if (verdeckt()) rechne(n); }).on('lobby', () => { if (G()) { G().log('Der Gastgeber ist zurück im Raum.'); } laedt = null; }).on('z', () => { if (verdeckt()) rechne(n); });
  n.verbinde(hallo); return n;
}
async function spiele(m) { const l = game && [view.look.tx, view.look.tz, view.look.tdist, view.look.tyaw], alt = game?.netz && game.sim; await play({ mehr: m, opts: m.opts, stand: m.sim, cam: l, alt }); }
/** Verdeckte Fenster zeichnen nicht, manche ohne sich als verborgen zu melden. Im Mehrspieler müssen sie trotzdem mitrechnen. */
const verdeckt = () => document.hidden || performance.now() - last > 700;
function rechne(n) { if (game?.netz !== n || laedt) return; const end = performance.now() + 400; while (performance.now() < end && netzSchritt()) leere(); acc = 0; }
function netzSchritt() {
  if (bilder_.length && sim.tick % JE_ZUG === 0) { const bild = snapshot(sim); for (const fuer of bilder_) netz.sende({ t: 'bild', fuer, n: sim.tick / JE_ZUG, sim: bild }); bilder_ = []; }
  const war = !!sim.over, r = netz.schritt(sim); if (sim.over && !war) netz.sende({ t: 'vorbei' }); return r;
}
function leere() { for (const e of sim.events) { view.handle(e); game?.event(e); if (game) music.event(e, game.speed, view.look); } sim.events.length = 0; }
/** Startet eine Partie: { sim, extra } aus einem Spielstand, { scenario } oder { opts, speed } aus dem Menü. */
async function play(what = { opts: start.build() }) {
  const mehr = what.mehr; if (!mehr && netz) { netz.gehen(); netz = null; } if (!mehr) laedt = null; const alt = () => mehr && mehr !== laedt; // während des Ladens kann schon eine neue Fassung eintreffen
  game?.destroy(); game = null; view.menu = false;
  wake(); const stand = schirm(ui, what); await stand(0.15, 'Die Schiffe legen an …'); await laden(); await stand(0.35, 'Das Land wird vermessen …'); if (alt()) return;
  const x = what.sim && (what.extra || {}), s = what.stand ? restore(what.stand) : what.sim ? restore(what.sim) : new Sim(what.scenario ? options(what.scenario) : what.opts); if (mehr) { s.blick(mehr.ich); if (what.alt?.me === s.me) { s.explored.set(what.alt.explored); s.updateVision(); } else karteHolen(s, mehr.lauf); if (!(await holeAuf(s, stand, alt))) return; } await stand(0.6, 'Die Truppen treten an …'); if (alt()) return; const pics = portraits(s.opts.civs[s.me]); await stand(0.8, 'Die Segel werden gerefft …'); if (alt()) return;
  sim = s; view = newView(sim); acc = 0; scape.enter(sim, view);
  if (x) {
    for (const id of x.known || []) { const v = view.b.get(id); if (v) v.g.visible = true; }
    const l = x.cam || [BASES[0].x, BASES[0].z, 27, 0]; view.focus(l[0], l[1], true); view.look.dist = view.look.tdist = l[2]; view.look.yaw = view.look.tyaw = l[3];
  } else { const us = sim.units.filter((u) => u.owner === sim.me), m = (k) => (us.length ? us.reduce((a, u) => a + u[k], 0) / us.length : N / 2); view.focus(m('x'), m('z') - 1, true); view.look.dist = 60; view.look.tdist = 27; if (what.cam) { view.focus(what.cam[0], what.cam[1], true); view.look.dist = view.look.tdist = what.cam[2]; view.look.yaw = view.look.tyaw = what.cam[3]; } }
  music.enter(sim); game = new Game(ui, sim, view, sound, pics, menu, play, x, mehr && netz); if (mehr) { laedt = null; game.speed = netz.tempo; netz.sende({ t: 'bereit', n: Math.floor(sim.tick / JE_ZUG) }); game.netzStand(); if (sim.over) { netz.sende({ t: 'vorbei' }); game.end(sim.over.winners?.includes(sim.me)); } else if (sim.players[sim.me].out) game.end(false); if (mehr.abgleich) game.log('Der Spielstand wurde mit den anderen abgeglichen.'); } if (what.speed) game.speed = what.speed;
  if (!x && sim.sb) return game.sb.begin(SUBMODES[sim.sb.sub]);
  if (!x) game.select(sim.units.filter((u) => u.owner === sim.me && u.type === 'settler').map((u) => u.id));
}
/** Nach einem Wiedereinstieg alle verpassten Züge abspielen, bevor die Welt gezeichnet wird. false: überholt oder abgebrochen */
async function holeAuf(s, stand, alt) {
  let t = performance.now(); while (!alt() && netz && netz.vorrat(s) > 0 && netz.schritt(s)) { s.events.length = 0; if (performance.now() - t > 120) { await stand(0.5, `Verpasste Züge werden nachgeholt, noch ${Math.ceil(netz.vorrat(s) / 20)} Sekunden Spielzeit …`); t = performance.now(); } }
  return !alt() && !!netz;
}
/** Nach dem Neuladen der Seite die eigene erkundete Karte behalten; andere kennen sie nicht */
function karteHolen(s, lauf) { try { const [l, k] = (sessionStorage.getItem('age-of-lands:erkundet') || '').split(':'); if (k && l === String(lauf)) { for (let i = 0; i < s.explored.length; i++) if (k[i] === '1') s.explored[i] = 1; } } catch { /* privates Fenster */ } }
function loop(now) {
  requestAnimationFrame(loop); if (!bildDran(now)) return; const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (!view) return; time += dt;
  const drain = leere;
  if (game?.netz) { // Der Server gibt den Takt vor. Ein kleiner Vorrat gleicht Schwankungen der Leitung aus.
    const v = netz ? netz.vorrat(sim) : 0, end = performance.now() + 30; if (v > 30) acc = Math.max(acc, Math.min(v - 6, 200) * DT); else acc = Math.min(acc + dt * game.speed * (1 + Math.max(-0.12, Math.min(0.4, (v - 4) * 0.04))), 0.6);
    while (acc >= DT) { if (!netz || !netzSchritt()) { acc = DT * 0.99; break; } acc -= DT; drain(); if (performance.now() > end) acc = Math.min(acc, DT * 0.99); }
  } else if (!game?.paused) { // hohe Tempi der Sandbox laufen so schnell, wie der Rechner es in 30 ms je Bild schafft
    const fast = !!sim.sb, end = performance.now() + 30; acc = Math.min(acc + dt * (game?.speed || 1), fast ? 5 : 0.4);
    while (acc >= DT) { acc -= DT; sim.step1(); drain(); if (fast && performance.now() > end) acc = Math.min(acc, DT * 0.99); }
  } else if (game.step) { game.step--; sim.step1(); acc = 0; }
  if (sim.events.length) drain(); // Befehle während der Pause sofort zeigen
  view.frame(dt, acc / DT, time); game?.frame(dt); sound.frame(dt, view.look); scape.frame(dt);
}
// Jeder Knopf klingt: überstreichen, drücken, gesperrt; Auswahllisten rasten ein
const btn = (e) => e.target.closest?.('button, summary');
addEventListener('pointerover', (e) => { const b = btn(e); if (b && !b.contains(e.relatedTarget)) sound.play('ui_hover'); });
addEventListener('pointerdown', (e) => { const b = btn(e); if (b) sound.play(b.disabled ? 'ui_deny' : b.matches('[data-seite], #zurueck, [data-panel], [data-pan]') ? 'ui_paper' : 'ui_wood'); });
addEventListener('change', (e) => { if (e.target.matches?.('select, input')) sound.play('ui_brass'); });
// Sicherung jede Minute und beim Schließen oder Neuladen der Seite
setInterval(() => { if (game && !game.netz && !game.paused) game.autosave(); }, 60000);
addEventListener('pagehide', () => { game?.autosave(); if (game?.netz) try { sessionStorage.setItem('age-of-lands:erkundet', netz.lauf + ':' + sim.explored.map((v) => (v ? 1 : 0)).join('')); } catch { /* voll */ } });
addEventListener('resize', () => { massstab(); if (!game) view?.resize(); });
massstab(); starte(); Promise.race([spracheStarten(), new Promise((r) => setTimeout(r, 4000))]).then(() => menu(start.gerufen() ? 'mehrspieler' : undefined)); requestAnimationFrame(loop);
if (import.meta.env.DEV) Object.defineProperty(window, 'aol', { get: () => ({ sim, view, game, play, menu, music, sound, scape, netz, setze, fehlt }) });
