// HUD, Auswahl, Befehle und Tastatur.
import { zustand } from '../sim/wild.js';
import { sprache } from '../sprache/sprache.js';
import * as ein from './einstellungen.js';
import { taste, verlegt, FELD, name as tname } from './tasten.js';
import { RES, RES_NAME, AGES, UNITS, BUILDINGS, TECHS, CARDS, POLITICIANS, CIVS, RESOURCES, POST_RATE, MONO, GATE_COST, canHide, costText } from '../sim/data.js';
import { ICON, BILD, bild, ZEIGER } from './icons.js';
import { Versorgung, WEGE } from './versorgung.js';
import { Lage } from './lage.js';
import { Minimap } from './minimap.js';
import { TEAM_CSS, TEAM_NAME } from '../render/shared.js';
import { MODES, PACKS, packCost } from '../sim/modes.js';
import { SCENARIOS, list as missions, medalText } from '../sim/scenarios.js';
import { kopiere } from './kopie.js';
import * as saves from './saves.js';
import { SandboxUI } from './sandbox.js';
import { Kino, ARTEN } from './kino.js';
import { PERSPEKTIVEN, GRAD } from '../render/kamera.js';
import { Stadt, liste } from './stadt.js';
import { Werkzeuge } from './werkzeug.js';
import { planFrei } from '../sim/planung.js';
import { schiffText, seeBefehle } from './routen.js';
import { bordText, bordBefehle, absetzen, meerHinweis } from './passagiere.js';
import { anBord, getrennt } from '../sim/landung.js';
import { anrueckende } from '../sim/blick.js';
import { kaiFinden } from '../sim/see.js';
import { nameVon, baubar, vorrat } from '../sim/wirtschaft.js';
import { aktiv } from '../sim/buerger.js';
import { ruestplan, sperre, soldat, abgabe, gilt, freieLeute } from '../sim/ruestung.js';
/** Woher der nächste Rekrut seine Sachen bekommt */
const ausruestung = (q) => ['eigen', 'fremd'].filter((k) => Object.keys(q[k]).length).map((k) => `<div class="cost num ruest"><span>${k === 'eigen' ? 'Aus dem Lager' : 'Zugekauft, im Preis enthalten'}</span><div>${liste(q[k])}</div></div>`).join('') + (q.leute === 0 ? '<p class="ruest"><b>Keine freien Einwohner.</b> Söldner brauchen 15 % länger.</p>' : '');
import { istTor, istTurm, istMauer, istHoch, HOCHWERT, treppenSeite } from '../sim/burg.js';
import { Kopf } from './kopf.js';
import { hatPlaetze, hoechstens, belegt, liegt, FAELLEN, ENTASTEN } from '../sim/beruf.js';
import { goalText, goalNow } from '../sim/sandbox.js';

// Das Spiel kennt nur die gewohnten Tasten; welche der Spieler dafür drückt, regelt tasten.js
const KAM = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF'];
const TAG = { inf: 'Infanterie', heavy: 'schwere Infanterie', light: 'leichte Infanterie', cav: 'schwere Reiterei', lightcav: 'leichte Reiterei', artillery: 'Artillerie', guardian: 'Wächter' };
const GAIN = { xp: 'Erfahrung', food: 'Nahrung', wood: 'Holz', coin: 'Münzen' };
const $ = (s, r = document) => r.querySelector(s);
const MEDAL = { gold: 'Goldmedaille', silver: 'Silbermedaille', bronze: 'Bronzemedaille', none: 'Keine Medaille' }, clock = (s) => { s = Math.max(0, Math.ceil(s)); return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`; };
const GRABEN_HINT = 'Graben mit gedrückter Maustaste ziehen. Umschalt: mehrere. Rechtsklick: abbrechen.';
const WALL_HINT = 'Mauer mit gedrückter Maustaste ziehen. Umschalt: mehrere. Rechtsklick: abbrechen.';
const TIER = ['', 'Veteran: ', 'Garde: ', 'Kaiserlich: '];

const wildHinweis = (s, e) => { const z = zustand(s, e); return `<div class="stats"><span>Zustand <b>${{ lebt: 'Lebendig', haltbar: 'Erlegt', frisch: 'Frisch erlegt', verdirbt: 'Verdirbt' }[z.name]}</b></span>${z.rest ? `<span>Verdirbt in <b>${(z.rest / 60) | 0}:${String(z.rest % 60).padStart(2, '0')}</b></span>` : ''}</div>`; };
export class Game {
  constructor(root, sim, view, sound, pics, onExit, onLoad, extra, netz) {
    Object.assign(this, { root, sim, view, sound, pics, onExit, onLoad, netz }); this.p = sim.players[sim.me]; this.sel = []; this.groups = {}; this.mode = null; this.page = null; this.paused = false; this.speed = 1; this.sig = {}; this.keys = new Set(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false }; this.ac = new AbortController();
    root.innerHTML = `<div id="top" class="platte on"></div><div id="links"><div id="lage" hidden></div><div id="log" aria-live="polite"></div></div>
    <div id="rechts"><div id="waren" class="platte on"></div><div id="side" class="on" hidden></div></div><div id="hint" hidden></div><div id="mono"></div><div id="story" class="paper on" hidden></div>
    <div id="hud"><div id="mapbox"><div id="map"><canvas aria-label="Übersichtskarte"></canvas></div><button id="kompass" data-tip="kompass" aria-label="Kamera zurücksetzen"><svg viewBox="0 0 40 40"><path d="M20 4l6 16H14z" fill="#d6452c"/><path d="M20 36l6-16H14z" fill="#f1e3c0"/><circle cx="20" cy="20" r="2.6" fill="#3a200f"/></svg></button><button id="kamb" data-tip="kamera" aria-label="Kamera"><svg viewBox="0 0 40 40"><path d="M5 13h7l3-5h10l3 5h7v20H5z" fill="none" stroke="#f1e3c0" stroke-width="2.6" stroke-linejoin="round"/><circle cx="20" cy="22" r="6.4" fill="none" stroke="#f1e3c0" stroke-width="2.6"/></svg></button><div id="kam" class="paper on" hidden></div></div><div id="mitte"><div id="bau" class="platte on" hidden></div><div id="werk" class="platte on" role="toolbar" aria-label="Bauwerkzeuge" hidden></div><div id="leiste" class="platte on" role="toolbar" aria-label="Bauen"></div></div><div id="wahl" class="platte" hidden><div id="sel"></div><div id="cmd"></div></div></div><div id="wirt" class="on" role="dialog" aria-label="Statistik" hidden></div>
    <div id="tip" class="paper" hidden></div><div id="dlg"></div>`;
    this.kopf = new Kopf(this, $('#top', root), $('#waren', root));
    this.el = {}; for (const k of ['log', 'shipb', 'idle', 'hint', 'hud', 'wahl', 'sel', 'cmd', 'tip', 'dlg', 'menub', 'mono', 'side', 'story', 'dipb', 'kompass', 'kamb', 'kam', 'werk']) this.el[k] = $('#' + k, root);
    this.map = new Minimap($('#map canvas', root), sim, view); this.kino = new Kino(this); this.stadt = new Stadt(this); this.werkzeuge = new Werkzeuge(this); this.versorgung = new Versorgung(this); this.lage = new Lage(this, $('#lage', root)); this.orte = []; this.marken = extra?.marken || {}; this.ov = $('#overlay').getContext('2d'); this.bind(); this.resize();
    if (sim.sb) this.sb = new SandboxUI(this, extra?.keep); const R = sim.rules; if (!R.ships) this.el.shipb.style.display = 'none'; if (sim.players.length < 3 || sim.sc || sim.sb) this.el.dipb.style.display = 'none';
    this.el.dipb.onclick = () => this.diplomacy(); this.el.story.onclick = () => this.nextStory(); this.stories = [];
    this.el.mono.onclick = (e) => { const b = e.target.closest('[data-k]')?.dataset.k; if (b === 'hill') return view.focus(sim.hill.x, sim.hill.z); if (b !== 'mono') return; const l = sim.buildings.filter((b) => b.def.post && b.owner === sim.mono?.p); if (l.length) { this.mi = ((this.mi ?? -1) + 1) % l.length; view.focus(l[this.mi].x, l[this.mi].z); } };
    if (extra) { this.groups = extra.groups || {}; this.speed = extra.speed || 1; this.log('Spielstand geladen.'); this.sb?.open(this.sb.panel); } else if (!sim.sc && !sim.sb) this.log(`${CIVS[this.p.civ].leader} entsendet Euch. ${{ supremacy: 'Sammelt Nahrung für den Aufstieg in die Handelszeit.', treaty: `Der Vertrag gilt ${R.treaty} Minuten.`, hill: 'Nehmt die Festung in der Kartenmitte ein.', regicide: 'Bringt Euren Regenten in Sicherheit.', empire: 'Eure Bauwagen errichten je ein Gebäude ohne Kosten.', tycoon: `Erreicht als Erste ${R.score.toLocaleString(sprache())} Punkte.`, diplomacy: 'Sucht Euch einen Verbündeten.' }[sim.opts.mode] || MODES[sim.opts.mode].text}`);
  }
  get me() { return this.sim.me; }
  who(i) { const P = this.sim.players, p = P[i]; return i === this.me && (this.netz || !p.name) ? 'Ihr' : p.name || CIVS[p.civ].name + (P.some((q) => q !== p && q.civ === p.civ) ? ` (${TEAM_NAME[i]})` : ''); }
  isFoe(e) { return !!e && this.sim.isEnemy({ owner: this.me }, e); }
  extra() { return { groups: this.groups, marken: this.marken, speed: this.kino.lup ? this.kino.tempo : this.speed, cam: this.view.lage(), known: [...this.view.b.values()].filter((v) => v.b.owner && v.g.visible).map((v) => v.b.id) }; }
  autosave() { if (!this.netz && !this.over && !this.sim.over) saves.write(this.sb ? 'sandbox' : 'auto', this.sim, this.extra()); }
  slots(save) {
    this.close(); const m = this.open(`<h2>${save ? 'Partie speichern' : 'Partie laden'}</h2><p>${save ? 'Belegte Plätze werden überschrieben.' : 'Die laufende Partie wird vorher automatisch gesichert.'}</p>${saves.list(save)}<div class="row"><button class="btn alt" id="bk">Zurück</button></div>`, true);
    $('#bk', m).onclick = () => { this.close(); this.menu(); };
    m.addEventListener('click', (e) => { const k = e.target.closest('.slot')?.dataset.slot; if (!k) return; if (!save) { const d = saves.read(k); if (k !== 'auto') this.autosave(); return this.onLoad(d); } const ok = saves.write(k, this.sim, this.extra()); this.close(); this.sound.play(ok ? 'done' : 'error'); this.log(ok ? `Gespeichert auf Platz ${k}.` : 'Speichern fehlgeschlagen. Der Speicher des Browsers ist voll oder gesperrt.', !ok); });
  }
  destroy() { this.dead = true; this.kino.destroy(); document.body.classList.remove('nohud'); this.sb?.destroy(); clearTimeout(this.st); this.ac.abort(); this.root.innerHTML = ''; this.ov.clearRect(0, 0, 9999, 9999); }
  resize() { const c = this.ov.canvas, d = Math.min(2, devicePixelRatio); c.width = innerWidth * d; c.height = innerHeight * d; this.ov.setTransform(d, 0, 0, d, 0, 0); }
  /** Im Mehrspieler geht der Befehl erst an den Server und wirkt mit dem nächsten gemeinsamen Zug */
  cmd(c, quiet) { if (this.netz) { const ok = !this.p.out && !this.wartet && this.netz.befehl(c); if (!ok && !quiet) this.sound.play('error'); return ok; } const r = this.sim.cmd(0, c); if (!r && !quiet) this.sound.play('error'); return r; }

  // ---------- Eingaben ----------
  bind() {
    const o = { signal: this.ac.signal }, on = (t, e, f, x = {}) => t.addEventListener(e, f, { ...o, ...x }), cv = this.view.canvas, m = this.mouse;
    on(window, 'resize', () => { this.view.resize(); this.resize(); });
    on(window, 'blur', () => this.keys.clear()); on(window, 'contextmenu', (e) => e.preventDefault());
    on(document.documentElement, 'mouseleave', () => (m.in = false));
    on(window, 'pointermove', (e) => { m.in = true; m.dx = e.clientX - m.x; m.dy = e.clientY - m.y; m.x = e.clientX; m.y = e.clientY; m.over = e.target === cv; if (this.midDrag) { const t = performance.now(), dt = Math.min(0.1, (t - (this.midT || t)) / 1000); this.midT = t; if (this.kino.an) this.kino.zieh(m.dx, m.dy); else if (e.shiftKey) { const k = this.view.look.dist / 620; this.view.pan(-m.dx * k, -m.dy * k * 1.25); } else this.view.k.zieh(m.dx, m.dy * (ein.anzeige.neigen === '1' ? -1 : 1), dt); } if (this.kino.an) this.kino.wach(); if (this.mapDrag && e.buttons & 1) { const w = this.map.world(e); this.view.focus(w.x, w.z); } this.tipFor(e); });
    on(cv, 'pointerdown', (e) => {
      if (this.over || this.modal) return; cv.setPointerCapture(e.pointerId); if (document.activeElement?.closest?.('#sb')) document.activeElement.blur(); if (this.sb?.down(e)) return;
      if (e.button === 1) { this.midDrag = true; this.midT = performance.now(); this.view.k.griff(true); e.preventDefault(); return; }
      if (e.button === 2) { if (this.mode) return this.werkzeuge.zurueck() || this.setMode(null); return this.order(e.clientX, e.clientY, e.shiftKey); }
      if (this.werkzeuge.an) return this.werkzeuge.down(e);
      if (this.mode?.t === 'wall' || this.mode?.t === 'strasse') { const g = this.view.ground(e.clientX, e.clientY); if (g) { this.mode.from = g; } return; }
      if (this.mode) return this.modeClick(e.clientX, e.clientY, e.shiftKey);
      this.drag = { x: e.clientX, y: e.clientY };
    });
    on(window, 'pointerup', (e) => { if (e.button === 1 && this.midDrag) { this.midDrag = false; this.view.k.griff(false); } }); on(cv, 'pointercancel', () => { this.drag = null; if (this.midDrag) { this.midDrag = false; this.view.k.griff(false); } });
    on(cv, 'pointerup', (e) => { if (this.sb?.up(e)) return; if (e.button === 0 && this.werkzeuge.an) return this.werkzeuge.up(e); if (e.button === 0 && this.mode?.from) return this.mode.t === 'strasse' ? this.versorgung.lege() : this.placeWall(e.shiftKey); if (e.button === 0 && this.drag) { const d = this.drag; this.drag = null; Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 ? this.box(d, { x: e.clientX, y: e.clientY }, e.shiftKey) : this.click(e.clientX, e.clientY, e.shiftKey, e.ctrlKey); } });
    on(cv, 'wheel', (e) => { e.preventDefault(); const d = Math.sign(e.deltaY) * Math.min(1.6, Math.abs(e.deltaY) / 90); if (this.kino.an) return this.kino.rad(d); this.view.zoom(Math.exp(d * 0.13), this.view.ground(e.clientX, e.clientY)); }, { passive: false });
    const mc = this.map.cv;
    on(mc, 'pointerdown', (e) => { const w = this.map.world(e); if (e.button === 2) { this.orderAt(w, null, e.shiftKey); return; } if (this.mode && !this.werkzeuge.an && !['build', 'wall', 'strasse'].includes(this.mode.t)) { this.modeAt(w, null, e.shiftKey); return; } this.mapDrag = true; this.view.focus(w.x, w.z); }); on(window, 'pointerup', () => (this.mapDrag = false));
    on(this.el.cmd, 'click', (e) => { const b = e.target.closest('.c'); if (b) this.runCmd(+b.dataset.i, e.shiftKey); });
    on(this.el.sel, 'click', (e) => { const q = e.target.closest('.q'), u = e.target.closest('.uc'); if (u?.dataset.ab) { absetzen(this, u.dataset.ab, e.shiftKey); this.sig = {}; return; } if (q) { this.cmd({ c: 'cancel', b: this.sel[0], i: +q.dataset.i }); this.sig = {}; this.sound.play('click'); } if (u) { const l = this.ents().filter((n) => n.type === u.dataset.t).map((n) => n.id), rest = this.ents().filter((n) => n.type !== u.dataset.t).map((n) => n.id); this.select(e.shiftKey ? rest : l); } });
    on(this.el.kompass, 'click', () => this.normal()); on(this.el.kamb, 'click', () => this.kameras()); on(this.el.kam, 'click', (e) => { const d = e.target.closest('[data-p],[data-kino],[data-m]')?.dataset; if (!d) return; if (d.p) this.perspektive(d.p); else if (d.kino) { this.el.kam.hidden = true; this.kino.start(d.kino); } else this.marke(d.m, e.target.closest('[data-setz]')); });
    on(this.el.idle, 'click', () => this.idle()); on(this.el.shipb, 'click', () => this.deck()); on(this.el.menub, 'click', () => this.menu());
    on(window, 'keydown', (e) => this.key(e)); on(window, 'keyup', (e) => this.keys.delete(taste(e.code)));
  }
  key(e) {
    if (e.target.matches('input:not([type=range],[type=checkbox]),select,textarea')) return; if (!this.over && this.sb?.key(e)) return; const c = taste(e.code); if (c === 'F11' || c === 'F10') { e.preventDefault(); if (e.repeat || this.modal || this.over) return; if (c === 'F11') this.nurBild(!document.body.classList.contains('nohud')); else if (this.kino.an) this.kino.stop(); else this.kino.start('regie'); return; }
    if (e.code === 'Escape') { if (this.modal) this.zurueck ? this.zurueck() : this.close(); else if (this.kino.an) this.kino.stop(); else if (document.body.classList.contains('nohud')) this.nurBild(false); else if (!this.el.kam.hidden) this.el.kam.hidden = true; else if (!this.stadt.bau.hidden || this.stadt.statistik.offen) { this.stadt.auf(false); this.stadt.wirtschaft(false); } else if (this.versorgung.dienst) this.versorgung.schalte(null); else if (this.mode || this.page) { if (this.werkzeuge.zurueck()) return; this.setMode(null); this.page = null; } else if (!this.el.werk.hidden) this.werkzeuge.auf(false); else if (this.sel.length) this.select([]); else this.menu(); return; }
    if (e.code === 'Enter' && !this.modal && this.werkzeuge.reisse()) return e.preventDefault();
    if (['Enter', 'KeyT'].includes(c) && this.netz && !this.modal && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); return this.chat(e.shiftKey); } if (this.modal || this.over) return; if (c) this.keys.add(c);
    if (/^Arrow|Space|Tab|^F\d+$/.test(e.code) && e.code !== 'F5' && e.code !== 'F12' || e.code === 'Home' || e.code === 'Backspace' || (KAM.includes(c) && (e.ctrlKey || e.altKey)) || (verlegt(e.code) && !e.ctrlKey)) e.preventDefault(); if (this.kino.an) this.kino.taste(c);
    if (c === 'F9' && !e.repeat) return this.stadt.wirtschaft(); if (c === 'F8' && !e.repeat) return this.stadt.auf(); if (c === 'F7' && !e.repeat) return this.werkzeuge.auf();
    if (/^F[1-4]$/.test(e.code)) { if (!e.repeat) this.marke(e.code[1], e.ctrlKey || e.shiftKey); return; }
    if (/^Digit\d$/.test(e.code)) { const n = e.code[5]; e.preventDefault(); if (e.ctrlKey || e.altKey) { if (this.sel.length) { this.groups[n] = [...this.sel]; this.log(`Gruppe ${n} zugewiesen`); } } else if (this.groups[n]) { const l = this.groups[n].filter((i) => this.sim.get(i)), again = this.lastG === n && performance.now() - this.lastT < 350; this.lastG = n; this.lastT = performance.now(); this.select(l); if (again) this.center(); } return; }
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    if (c === 'KeyF') return this.folge(); if (c === 'Space') return this.letzterOrt(); if (c === 'Home') return this.normal();
    if (c === 'Period') return this.idle(); if (c === 'Tab') return this.sim.rules.ships && this.deck(); if (c === 'Comma') return this.sim.players.length > 2 && !this.sim.sc && !this.sb && this.diplomacy(); if (c === 'KeyN') return this.alarm(); if (c === 'KeyP') return this.pause();
    if (c === 'Backspace') { const l = this.sim.buildings.filter((b) => b.owner === this.me && b.type === 'towncenter'); if (l[0]) { this.select([l[0].id]); this.center(); } return; } if (c === 'Delete') return this.del();
    if (c === 'KeyM') return this.select(this.sim.units.filter((u) => u.owner === this.me && !u.def.tags.includes('civil') && u.type !== 'explorer').map((u) => u.id));
    if (c === 'KeyR' && ['build', 'umzug'].includes(this.mode?.t)) { this.mode.rot = ((this.mode.rot || 0) + 1) % 4; this.view.ghost.rotation.y = (this.mode.rot * Math.PI) / 2; return this.sound.play('click'); }
    const i = FELD.indexOf(c); if (i >= 0) this.runCmd(i, e.shiftKey);
  }
  /** Umschalt: schnell, Strg oder Alt: langsam (Strg + W schließt in Browsern den Tab, deshalb auch Alt) */
  tempoTaste() { const k = this.keys; return k.has('ShiftLeft') || k.has('ShiftRight') ? 2.6 : k.has('ControlLeft') || k.has('ControlRight') || k.has('AltLeft') ? 0.35 : 1; }
  camera(dt) {
    const k = this.keys, m = this.mouse, K = this.view.k, n = (a, b) => (k.has(a) || k.has(b) ? 1 : 0); if (this.modal || this.kino.an || this.sb?.lenkt()) { K.schub(0, 0); K.dreh(0); return; } let x = n('KeyD', 'ArrowRight') - n('KeyA', 'ArrowLeft'), z = n('KeyS', 'ArrowDown') - n('KeyW', 'ArrowUp');
    if (ein.anzeige.rand !== '0' && m.in && document.hasFocus() && !this.drag && !this.midDrag) { if (m.x < 3) x--; if (m.x > innerWidth - 4) x++; if (m.y < 3) z--; if (m.y > innerHeight - 4) z++; }
    K.schub(Math.sign(x), Math.sign(z), this.tempoTaste()); K.dreh((k.has('KeyQ') ? 1 : 0) - (k.has('KeyE') ? 1 : 0), (k.has('PageUp') ? 1 : 0) - (k.has('PageDown') ? 1 : 0));
    const g = Math.round((K.look.yaw * 180) / Math.PI); if (g !== this.kg) { this.kg = g; this.el.kompass.firstElementChild.style.transform = `rotate(${g}deg)`; }
  }
  // ---------- Kamera ----------
  nurBild(an) { document.body.classList.toggle('nohud', an); if (an) { this.el.tip.hidden = true; this.ov.clearRect(0, 0, 9999, 9999); } }
  normal() { if (this.kino.an) this.kino.stop(); this.view.k.normal(); this.sound.play('click'); }
  /** F: Auswahl wird Drehpunkt; laufende Einheiten verfolgt die Kamera, bis der Spieler sie verschiebt */
  folge(dist) { const l = this.ents(); if (this.kino.an) this.kino.stop(); if (!l.length || !this.view.folge(l.map((e) => e.id), dist)) { this.log('Wählt zuerst eine Einheit oder ein Gebäude aus.', 1); return false; } return true; }
  ort(x, z) { const L = this.orte, q = L[L.length - 1]; if (q && Math.hypot(q.x - x, q.z - z) < 8) { q.x = x; q.z = z; q.t = performance.now(); return; } L.push({ x, z, t: performance.now() }); if (L.length > 8) L.shift(); this.oi = null; }
  /** Leertaste: letztes Ereignis; mehrmals kurz hintereinander: die davor */
  letzterOrt() { const L = this.orte, t = performance.now(); if (!L.length) return this.center(); this.oi = this.oi != null && t - this.ot < 2500 ? (this.oi - 1 + L.length) % L.length : L.length - 1; this.ot = t; this.view.focus(L[this.oi].x, L[this.oi].z); }
  marke(n, setz) { if (setz) { this.marken[n] = this.view.lage(); this.log(`Kameraplatz ${n} gemerkt.`); if (!this.el.kam.hidden) this.kameras(true); } else if (this.marken[n]) { if (this.kino.an) this.kino.stop(); this.view.stelleLage(this.marken[n]); } }
  kameras(offen = this.el.kam.hidden) {
    const el = this.el.kam; el.hidden = !offen; if (!offen) return; el.innerHTML = `<h3>Kamera</h3><div class="gr">${Object.entries(PERSPEKTIVEN).map(([k, p]) => `<button class="mini" data-p="${k}">${p.name}</button>`).join('')}</div><h3>Kameraplätze</h3><div class="pl">${[1, 2, 3, 4].map((n) => `<span><button class="mini" data-m="${n}" ${this.marken[n] ? '' : 'disabled'}><b>F${n}</b></button><button class="mini" data-m="${n}" data-setz="1">Merken</button></span>`).join('')}</div><h3>Kinokamera</h3><div class="gr">${['regie', 'frei', 'drohne', 'orbit', 'ziel', 'flug'].map((k) => `<button class="mini" data-kino="${k}">${ARTEN[k]}</button>`).join('')}</div>`;
  }
  perspektive(k) {
    const p = PERSPEKTIVEN[k], K = this.view.k, l = this.view.look, nah = (L) => L.reduce((a, e) => (!a || Math.hypot(e.x - l.x, e.z - l.z) < Math.hypot(a.x - l.x, a.z - l.z) ? e : a), null), s = { pitch: p.pitch * GRAD, dist: p.dist, fov: p.fov || K.fovNorm }; if (this.kino.an) this.kino.stop();
    if (p.g != null) { const b = this.ents().find((e) => e.kind === 'building') || nah(this.sim.buildings.filter((q) => !q.cells && this.view.b.get(q.id)?.g.visible)); if (!b) return this.log('Hier steht kein Gebäude.', 1); this.view.folge([b.id]); s.yaw = (((b.rot || 0) + p.g) * Math.PI) / 2; s.dist = b.size * 1.9 + b.def.h * 1.2; }
    else if (p.u) { const u = this.ents().find((e) => e.kind === 'unit') || nah(this.sim.units.filter((q) => q.owner === this.me)); if (!u) return this.log('Wählt zuerst eine Einheit aus.', 1); this.view.folge([u.id], p.dist * (u.def.mounted ? 1.3 : 1)); s.dist = p.dist * (u.def.mounted ? 1.3 : 1); if (!p.hinten) s.yaw = (u.rd ?? u.dir ?? 0) + 0.45; }
    else if (p.kampf) { const o = this.kino.regie.brennpunkt(); if (o) this.view.focus(o.x, o.z); } if (p.eck) s.yaw = (Math.round(l.yaw / (Math.PI / 2) - 0.5) + 0.5) * (Math.PI / 2);
    K.stelle(s); if (p.hinten) K.hinten = true; this.sound.play('click');
  }
  ents() { return this.sel.map((i) => this.sim.get(i)).filter(Boolean); }
  select(ids) { this.sel = [...new Set(ids)].slice(0, 200); this.view.sel = new Set(this.sel); this.page = null; if (this.mode) this.setMode(null); if (ids.length && this.versorgung?.dienst) this.versorgung.schalte(null); this.sig.cmd = null; this.el.tip.hidden = true; if (ids.length) this.voice('sel'); }
  /** Antwort der Auswahl: Einheiten sprechen, Pferde schnauben, Gebäude klingen nach ihrem Handwerk */
  voice(kind) {
    const e = this.ents()[0], S = this.sound; if (!e) return; if (e.kind === 'building') { const n = { towncenter: 'bell', market: 'coins', barracks: 'sig_drum', stable: 'neigh', foundry: 'anvil', mill: 'rustle', plantation: 'rustle', tower: 'flag', gate: 'lock', wall: 'hit_stone', post: 'crate' }[e.type] || 'door'; return S.play(e.done ? n : 'hammer', 0.6); }
    if (e.kind !== 'unit') return S.play(e.type === 'tree' ? 'rustle' : e.type === 'mine' ? 'debris' : e.type === 'deer' ? 'deer' : 'rustle', 0.6); if (e.type === 'wolf') return S.play('growl'); if (e.owner !== this.me) return S.play('ui_wood'); if (e.def.mounted && Math.random() < 0.5) S.play('snort'); if (e.def.tags.includes('artillery') || e.type === 'wagon') S.play('wheel', 0.7); if (e.def.see) return S.play('ship', 0.4); S.say(kind, this.p.civ, e.x, e.z);
  }
  click(x, y, add, all) {
    const e = this.view.pick(x, y), now = performance.now(), dbl = e && this.lastC === e.id && now - this.lastCT < 330; this.lastC = e?.id; this.lastCT = now;
    if (!e) return add ? 0 : this.select([]);
    if (e.id < 0) return this.log('Die Festung nimmt ein, wer hier allein mit Truppen steht.'); if (e.owner === this.me && e.kind === 'unit' && (dbl || all)) { const l = this.sim.units.filter((u) => { if (u.owner !== this.me || u.type !== e.type) return false; const p = this.view.project(u.x, this.sim.h(u.x, u.z), u.z); return p[0] > 0 && p[0] < innerWidth && p[1] > 0 && p[1] < innerHeight; }); return this.select(l.map((u) => u.id)); }
    if (this.sb && add && e.kind === 'unit') return this.select(this.sel.includes(e.id) ? this.sel.filter((i) => i !== e.id) : [...this.sel, e.id]);
    if (add && e.owner === this.me && e.kind === 'unit' && this.ents().every((u) => u.owner === this.me && u.kind === 'unit')) return this.select(this.sel.includes(e.id) ? this.sel.filter((i) => i !== e.id) : [...this.sel, e.id]); this.select([e.id]);
  }
  box(a, b, add) {
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    let l = this.sim.units.filter((u) => { if (u.owner !== this.me) return false; const p = this.view.project(u.x, this.sim.h(u.x, u.z) + 0.6, u.z); return p[2] < 1 && p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1; });
    if (this.sb && !l.length) l = this.sim.units.filter((u) => { const p = this.view.project(u.x, this.sim.h(u.x, u.z) + 0.6, u.z); return p[2] < 1 && p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1; }); // Sandbox: auch fremde Truppen
    const mil = l.filter((u) => u.type !== 'settler'); if (mil.length > 1 || (mil.length && mil[0].type !== 'explorer')) l = mil; this.select([...(add ? this.sel : []), ...l.map((u) => u.id)]);
  }
  order(mx, my, q) { const e = this.view.pick(mx, my), g = this.view.ground(mx, my); if (g || e) this.orderAt(g || { x: e.x, z: e.z }, e, q); }
  orderAt(g, e, q) {
    const l = this.ents(); if (!l.length || l[0].owner !== this.me) return;
    if (l[0].kind === 'building') { if (l[0].def.trains) { this.cmd({ c: 'rally', b: l[0].id, x: g.x, z: g.z, t: e?.kind === 'res' || e?.def?.gather || e?.def?.jobs ? e.id : 0 }); this.view.mark(g.x, g.z); this.sound.play('order'); } return; }
    const atk = this.isFoe(e); this.cmd({ c: 'smart', ids: this.sel, x: g.x, z: g.z, t: e?.id, q }); if (!e?.def?.traegt) meerHinweis(this, e ? e.x : g.x, e ? e.z : g.z); this.view.mark(e ? e.x : g.x, e ? e.z : g.z, atk); this.sound.play('order'); this.voice(atk ? 'atk' : e && (e.kind === 'res' || (e.kind === 'building' && (!e.done || e.def.gather || e.def.jobs))) ? 'work' : 'go');
  }
  placeWall(q) {
    if (this.planen) { const m = this.mode, a = m.from, g = m.to || a; m.from = m.to = null; return this.sound.play(this.cmd({ c: 'plan', type: m.type, x: a.x, z: a.z, x1: g.x, z1: g.z }, true) ? 'place' : 'error'); }
    const m = this.mode, g = m.to || m.from, a = m.from, why = this.buildWhy(m.type), ids = (m.ids ||= this.bauleute(a.x, a.z)), n = !why && ids.length && this.cmd({ c: 'wall', art: m.type, ids, x: a.x, z: a.z, x1: g.x, z1: g.z, q: m.used }, true); m.from = m.to = null;
    if (!n) { this.sound.play('error'); return this.log(why || (ids.length ? 'Hier lässt sich keine Mauer bauen.' : 'Kein Siedler ist frei zum Bauen.'), 1); }
    this.sound.play('build'); m.used = true; if (!q) { this.setMode(null); this.page = null; }
  }
  /** Wer baut: die gewählten Siedler oder Bauwagen, sonst die nächsten freien Siedler, notfalls ein Sammler aus der Nähe */
  bauleute(x, z) {
    const s = this.sim, w = this.ents().filter((u) => u.owner === this.me && (u.type === 'settler' || u.type === 'wagon')); if (w.length) return w.map((u) => u.id);
    const L = s.units.filter((u) => u.owner === this.me && u.type === 'settler' && u.order?.t !== 'build' && !getrennt(s, u.x, u.z, x, z)).map((u) => [Math.hypot(u.x - x, u.z - z), u]).sort((a, b) => a[0] - b[0]), frei = L.filter((q) => !q[1].order); return (frei.length ? frei.slice(0, 3) : L.slice(0, 1)).map((q) => q[1].id);
  }
  /** Planungsmodus: Gesetztes wird nur gezeichnet */
  get planen() { return !!this.werkzeuge?.planen; }
  bauHinweis(t) { return this.planen ? `${BUILDINGS[t]?.name} einplanen. ${tname('KeyR')}: drehen. Rechtsklick: beenden.` : `${BUILDINGS[t]?.name} platzieren. ${tname('KeyR')}: drehen. Umschalt: mehrere. Rechtsklick: abbrechen.`; }
  setMode(m) { if (m && this.sb?.tool) this.sb.setTool(null); /* sonst bekäme das Sandkasten-Werkzeug die Klicks */ this.view.walls.ghost(null); this.view.reich.strasse(null); if (m && this.versorgung?.dienst) this.versorgung.schalte(null); this.mode = m; this.werkzeuge?.wechsel(m); this.view.setGhost(m?.t === 'build' || m?.t === 'umzug' ? m.type : null, this.me, m?.rot || 0, m?.b && this.sim.get(m.b)); this.view.canvas.style.cursor = m ? ZEIGER.ziel : ''; this.hint(m ? this.werkzeuge?.hinweis(m) || { build: this.bauHinweis(m.type), wall: WALL_HINT, strasse: this.versorgung?.hinweis(m.art), garrison: 'Eigenes Stadtzentrum oder eigenen Wachturm wählen', amove: 'Ziel für den Angriffsmarsch wählen', patrol: 'Wendepunkt der Patrouille wählen', landen: 'Landestelle oder Ziel an Land wählen' }[m.t] : ''); this.sig.cmd = null; }
  modeClick(mx, my, q) { const g = this.view.ground(mx, my); if (g) this.modeAt(g, this.view.pick(mx, my), q); }
  modeAt(g, e, q) {
    const m = this.mode;
    if (m.t === 'build' && this.planen) { const n = this.cmd({ c: 'plan', type: m.type, x: g.x, z: g.z, rot: m.rot | 0 }, true); this.sound.play(n ? 'place' : 'error'); if (!n) this.log('Hier ist kein Platz für diesen Plan.', 1); return; }
    if (m.t === 'build') { const why = this.buildWhy(m.type) || (this.sim.canPlace(m.type, ...this.sim.snap(m.type, g.x, g.z)) ? '' : m.type === 'post' ? 'Handelsposten stehen nur auf Handelsplätzen (goldene Rauten auf der Übersichtskarte).' : BUILDINGS[m.type]?.kueste && !kaiFinden(this.sim, m.type, ...this.sim.snap(m.type, g.x, g.z)) ? 'Dieses Gebäude steht nur am Ufer. Der Steg muss tiefes Wasser erreichen.' : 'Hier ist kein Platz für dieses Gebäude.'); if (why) { this.sound.play('error'); return this.log(why, 1); } const ids = (m.ids ||= this.bauleute(g.x, g.z)); if (!ids.length) { m.ids = null; this.sound.play('error'); return this.log('Kein Siedler ist frei zum Bauen.', 1); } this.cmd({ c: 'build', ids, type: m.type, x: g.x, z: g.z, rot: m.rot, q: q && m.used }); m.used = true; this.sound.play('build'); if (!q) { this.setMode(null); this.page = null; } return; }
    if (m.t === 'garrison') { if (e?.owner !== this.me || !e.def?.hold || !e.done) { this.sound.play('error'); return this.log('Nur Stadtzentrum und Wachturm nehmen Einheiten auf.', 1); } if (this.sim.room(e) <= 0) { this.sound.play('error'); return this.log('Dieses Gebäude ist voll besetzt.', 1); } this.cmd({ c: 'garrison', ids: this.sel, t: e.id, q }); this.view.mark(e.x, e.z); this.sound.play('order'); if (!q) this.setMode(null); return; }
    if (e?.done && e.def?.gang === 1 && !this.isFoe(e)) g = { x: e.x, z: e.z, o: 1 };
    if (m.t === 'amove' && this.isFoe(e) && e.id > 0) this.cmd({ c: 'attack', ids: this.sel, t: e.id, q }); else this.cmd({ c: m.t, ids: this.sel, x: g.x, z: g.z, o: g.o, q }); this.view.mark(g.x, g.z, m.t === 'amove'); this.sound.play('order'); this.voice(m.t === 'amove' ? 'atk' : 'go'); if (!q) this.setMode(null);
  }
  alarm() { const war = !!this.p.alarm; if (this.cmd({ c: 'alarm' })) { const an = this.netz ? !war : this.p.alarm; this.sound.play(an ? 'bell' : 'done'); this.log(an ? 'Alarm! Die Siedler suchen Schutz.' : 'Entwarnung. Die Siedler kehren zur Arbeit zurück.'); } else this.log('Kein Siedler findet einen freien Schutzplatz.', 1); this.sig.cmd = null; }
  idle() { const l = this.sim.units.filter((u) => u.owner === this.me && u.type === 'settler' && !u.order); if (!l.length) return; this.ii = ((this.ii ?? -1) + 1) % l.length; this.select([l[this.ii].id]); this.center(); }
  center() { const l = this.ents(); if (l.length) this.view.focus(l.reduce((s, e) => s + e.x, 0) / l.length, l.reduce((s, e) => s + e.z, 0) / l.length); }
  del() { const l = this.ents().filter((e) => e.owner === this.me); if (!l.length) return; if (l[0].type === 'towncenter' && l[0].done) return this.log('Das Stadtzentrum lässt sich nicht aufgeben.', 1); this.cmd({ c: 'delete', t: l[0].id }); }
  pause() { if (this.netz) return this.netz.sende({ t: 'pause' }); this.paused = !this.paused; this.hint(this.paused ? 'Pause. Weiter mit P. Befehle sind weiterhin möglich.' : ''); }
  hint(t) { this.el.hint.hidden = !t; this.el.hint.textContent = t || ''; }

  // ---------- Befehlsfeld ----------
  missing(c) { if (this.sim.gratis(this.p)) return ''; const m = RES.filter((r) => this.p[r] < (c[r] || 0)); return m.length ? `Es fehlt: ${m.map((r) => `${Math.ceil(c[r] - this.p[r])} ${RES_NAME[r]}`).join(', ')}` : ''; }
  /** Ausbau der Mauer: Torhaus, Treppe, Türme, Verstärkung */
  burgTasten(e, out) {
    const taste = (i, t, name, desc, c, why = '', preis = null) => { const d = BUILDINGS[t], W = preis ? preis[1] : d.waren; out[i] = { pic: this.pics[t], name, desc, cost: preis ? preis[0] : d.cost, waren: this.sim.waren(W), why: why || (!this.sim.aged(this.p, d.age) ? `Benötigt: ${AGES[d.age].name}` : this.stadt.fehlt(preis ? preis[0] : this.sim.cost(this.p, t), W)), fn: () => { const id = this.cmd({ ...c, b: e.id }); if (id) { if (id !== true && c.c !== 'treppe') this.select([id]); this.sound.play(c.c === 'treppe' ? 'build' : 'done'); this.sig.cmd = null; } else this.sound.play('error'); } }; };
    if (e.type === 'wall' || e.type === 'niedermauer') { taste(1, 'burgmauer', 'Zur Burgmauer verstärken', 'Ersetzt dieses Stück durch eine begehbare Steinmauer.', { c: 'staerken' }); taste(2, 'burgmauer', 'Ganze Mauer verstärken', 'Verstärkt alle verbundenen Stücke und Tore, solange Holz und Stein reichen. Preis je Stück.', { c: 'staerken', alle: true }); out[2].badge = '∞'; }
    if (e.type === 'gate') taste(1, 'burgtor', 'Zum Torhaus verstärken', BUILDINGS.burgtor.desc, { c: 'staerken' });
    if (istMauer(e)) taste(0, 'burgtor', 'In Torhaus umwandeln', 'Das gewählte Stück wird zur Mitte eines Torhauses über drei Felder.', { c: 'gate' }, this.sim.gateSpan(e) ? '' : 'Braucht drei fertige Mauerstücke in gerader Linie');
    if (e.type === 'graben') taste(0, 'zugbruecke', 'Zugbrücke bauen', 'Das gewählte Stück wird zur Mitte einer Zugbrücke über drei Felder.', { c: 'gate' }, this.sim.gateSpan(e) ? '' : 'Braucht drei fertige Grabenstücke in gerader Linie');
    if (e.def.gang === 1 && !istHoch(e)) { const n = e.cells.length + (istTurm(e) ? 1 : 0), H = [{ wood: HOCHWERT.preis.wood * n }, { stone: HOCHWERT.waren.stone * n }]; taste(3, 'hochmauer', 'Erhöhen', 'Hebt den Wehrgang an: mehr Reichweite, bessere Deckung, mehr Trefferpunkte.', { c: 'erhoehen' }, '', H); taste(4, 'hochmauer', 'Ganze Mauer erhöhen', 'Erhöht alle verbundenen Stücke, Türme und Torhäuser, solange Holz und Stein reichen. Preis je Stück.', { c: 'erhoehen', alle: true }, '', H); out[4].badge = '∞'; }
    if (istMauer(e) || istTurm(e)) { taste(1, 'treppe', 'Steintreppe anbauen', BUILDINGS.treppe.desc, { c: 'treppe' }, treppenSeite(this.sim, e) ? '' : 'Neben diesem Stück ist kein Platz für eine Treppe'); ['mauerturm', 'rundturm', 'kanonenturm'].forEach((t, k) => { if (t !== e.type) taste(5 + k, t, BUILDINGS[t].name, BUILDINGS[t].desc, { c: 'turm', art: t }); }); }
  }
  buildWhy(t) { if (this.planen) return t === 'towncenter' || t === 'weg0' ? 'Lässt sich nicht einplanen' : ''; if (WEGE[t]) return this.versorgung.warum(t); const d = BUILDINGS[t], wagon = this.ents().some((u) => u.type === 'wagon'); if (wagon) return d.wall || t === 'towncenter' ? 'Kann ein Bauwagen nicht errichten' : !this.sim.aged(this.p, d.age) ? `Benötigt: ${AGES[d.age].name}` : ''; if (d.post && !this.sim.sites.some((q) => !this.sim.occ[(q.z | 0) * 160 + (q.x | 0)])) return this.sim.sites.length ? 'Alle Handelsplätze sind belegt' : 'Diese Karte hat keine Handelsplätze'; if (!this.sim.aged(this.p, d.age)) return `Benötigt: ${AGES[d.age].name}`; if (d.limit && !this.sb && this.sim.buildings.filter((b) => b.owner === this.me && b.type === t).length >= d.limit) return `Höchstens ${d.limit} erlaubt`; if (!baubar(this.sim, this.p, t)) return `Benötigt: ${BUILDINGS[d.braucht].name}`; return this.stadt.fehlt(this.sim.cost(this.p, t), d.waren); }
  commands() {
    const l = this.ents(), e = l[0], out = Array(15).fill(null), p = this.p; if (!e || e.owner !== this.me) return out; let i = 0;
    if (e.kind === 'unit') {
      if (this.page === 'build') { for (const t of this.stadt.schnell()) out[i++] = WEGE[t] ? { pic: this.pics[t], name: WEGE[t].name, desc: WEGE[t].desc, cost: WEGE[t].cost, waren: this.sim.waren(WEGE[t].waren), more: 'Preis je Feld', why: this.buildWhy(t), act: this.mode?.type === t, fn: () => this.setMode({ t: 'strasse', type: t, art: WEGE[t].art }) } : { pic: this.pics[t], name: BUILDINGS[t].name, desc: BUILDINGS[t].desc, cost: l.some((u) => u.type === 'wagon') ? null : this.sim.cost(p, t), why: this.buildWhy(t), act: this.mode?.type === t, waren: l.some((u) => u.type === 'wagon') ? null : this.sim.waren(BUILDINGS[t].waren), fn: () => this.setMode({ t: BUILDINGS[t].wall ? 'wall' : 'build', type: t }) }; out[13] = { icon: 'build', name: 'Bauverzeichnis', desc: 'Alle Gebäude nach Bereichen, mit Suche und Warenwegen.', fn: () => this.stadt.auf(true) }; out[14] = { icon: 'back', name: 'Zurück', fn: () => { this.page = null; this.setMode(null); } }; return out; }
      const S = l.some((u) => u.type === 'settler'), hold = l.every((u) => u.stance === 'hold'), def = l.every((u) => u.stance === 'defensive');
      if (S || (this.sim.rules.wagons && l.some((u) => u.type === 'wagon'))) out[0] = { icon: 'build', name: 'Bauen', desc: 'Öffnet die Gebäudeauswahl.', fn: () => { this.page = 'build'; } };
      out[5] = { icon: 'amove', name: 'Angriffsmarsch', desc: 'Marschiert zum Ziel und greift unterwegs alle Feinde an.', act: this.mode?.t === 'amove', fn: () => this.setMode({ t: 'amove' }) }; out[6] = { icon: 'stop', name: 'Halt', desc: 'Bricht alle Befehle ab.', fn: () => this.cmd({ c: 'stop', ids: this.sel }) }; out[7] = { icon: 'patrol', name: 'Patrouille', desc: 'Pendelt zwischen Standort und Ziel.', act: this.mode?.t === 'patrol', fn: () => this.setMode({ t: 'patrol' }) };
      if (l.some((u) => canHide(u.def))) out[8] = { icon: 'garrison', name: 'Einquartieren', desc: 'Schickt Siedler und Infanterie in ein Stadtzentrum oder einen Wachturm. Sie heilen dort und verstärken den Beschuss.', act: this.mode?.t === 'garrison', fn: () => this.setMode({ t: 'garrison' }) };
      if (!S && l.some((u) => !u.def.tags.includes('civil'))) { const st = (s) => () => this.cmd({ c: 'stance', ids: this.sel, s }); out[10] = { icon: 'aggressive', name: 'Angriffslustig', desc: 'Greift Feinde in Sichtweite an und verfolgt sie bis zur Leine ihres Postens.', act: !hold && !def, fn: st('aggressive') }; out[11] = { icon: 'hold', name: 'Defensiv', desc: 'Bekämpft nur nahe Feinde.', act: def, fn: st('defensive') }; out[12] = { icon: 'stand', name: 'Stellung halten', desc: 'Bewegt sich nicht vom Fleck.', act: hold, fn: st('hold') }; }
      const Sold = l.filter((u) => soldat(u.type)); if (Sold.length) { const nah = Sold.filter((u) => !u.eng && abgabe(this.sim, u)); out[13] = { icon: 'eject', name: 'Ins Zivilleben entlassen', desc: 'Die Soldaten werden wieder Einwohner, ihre Ausrüstung kommt ins Lager.', why: nah.length ? '' : 'Nur nahe einer eigenen Kaserne und außerhalb des Gefechts', fn: () => this.cmd({ c: 'entlassen', ids: nah.map((u) => u.id) }) }; }
      seeBefehle(this, l, out); bordBefehle(this, l, out); out[14] = { icon: 'delete', name: 'Entlassen', desc: 'Entfernt die erste gewählte Einheit.', fn: () => this.del() }; return out;
    }
    if (e.kind !== 'building') return out; if (!e.done) { out[14] = { icon: 'delete', name: 'Bau abbrechen', desc: 'Erstattet 75 % der Kosten.', fn: () => this.del() }; return out; }
    if (e.type === 'towncenter') out[10] = { icon: 'bell', name: `${p.alarm ? 'Entwarnung' : 'Alarm läuten'} (${tname('KeyN')})`, desc: p.alarm ? 'Alle Siedler kehren an ihre Arbeit zurück.' : 'Alle Siedler suchen Schutz in Stadtzentrum und Wachtürmen.', act: p.alarm, fn: () => this.alarm() };
    if (e.def.post) ['xp', 'food', 'wood', 'coin'].forEach((r, k) => { out[k] = { icon: r, name: `Ertrag: ${GAIN[r]}`, desc: `Liefert ${(POST_RATE[r] * 60).toLocaleString(sprache())} ${GAIN[r]} pro Minute.`, act: e.give === r, fn: () => this.cmd({ c: 'post', b: e.id, res: r }) }; });
    if (e.def.hold) out[11] = { icon: 'eject', name: 'Besatzung entlassen', desc: 'Siedler nehmen ihre frühere Arbeit wieder auf.', why: e.inside.length ? '' : 'Niemand ist einquartiert', fn: () => this.cmd({ c: 'ungarrison', b: e.id }) };
    if (istTor(e)) out[0] = { icon: e.locked ? 'unlock' : 'lock', name: e.locked ? 'Tor entriegeln' : 'Tor verriegeln', desc: e.locked ? 'Eigene Einheiten können wieder hindurch.' : 'Das Tor bleibt auch für eigene Einheiten geschlossen.', act: e.locked, fn: () => { const war = !!e.locked; if (this.cmd({ c: 'lock', b: e.id })) { this.sound.play('lock'); this.log((this.netz ? !war : e.locked) ? 'Tor verriegelt.' : 'Tor entriegelt.'); this.sig.cmd = null; } } };
    if (e.type === 'wall' || e.type === 'niedermauer') out[0] = { pic: this.pics.gate, name: 'In Tor umwandeln', desc: 'Das gewählte Stück wird zur Mitte eines Tores über drei Felder.', cost: GATE_COST, why: this.sim.gateSpan(e) ? this.missing(GATE_COST) : 'Braucht drei fertige Mauerstücke in gerader Linie', fn: () => { const id = this.cmd({ c: 'gate', b: e.id }); if (id) { if (id !== true) this.select([id]); this.sound.play('done'); } } };
    this.burgTasten(e, out);
    if (e.feld && this.page === 'frucht') return this.stadt.fruechte(e, out); this.stadt.befehle(e, out);
    for (const t of e.def.trains || []) { const d = UNITS[t], plan = soldat(t) ? { ...ruestplan(this.sim, p, t), leute: gilt(this.sim) && aktiv(this.sim) ? freieLeute(this.sim, p) : null } : ruestplan(this.sim, p, t), c = plan.cost; out[i++] = { pic: this.pics[t], name: d.name, desc: d.desc, cost: c, pop: d.pop, plan, more: 'Umschalt: fünf auf einmal', why: !this.sim.aged(p, d.age) ? `Benötigt: ${AGES[d.age].name}` : sperre(p, plan) ? 'Eigene Ausrüstung fehlt' : this.missing(c), fn: (n) => this.cmd({ c: 'train', b: e.id, type: t, n: n ? 5 : 1 }) }; }
    if (e.type === 'towncenter' && this.sim.nextAge(p)) out[4] = { icon: 'age', name: `Aufstieg: ${AGES[p.age + 1].name}`, desc: 'Schaltet Gebäude, Einheiten und Lieferungen frei. Ein Ratgeber gewährt einen Vorteil.', cost: AGES[p.age + 1].cost, why: p.aging ? 'Aufstieg läuft bereits' : this.missing(AGES[p.age + 1].cost), fn: () => this.politician(e.id) };
    i = e.def.trains ? 5 : 0; for (const t of e.def.techs || []) { const d = TECHS[t]; if (p.techs.has(t)) { if (e.def.trains) continue; i++; continue; } out[i++] = { icon: t, name: d.name, desc: d.text, cost: d.cost, act: p.techs.has(t + '?'), why: p.techs.has(t + '?') ? 'Wird erforscht' : !this.sim.aged(p, d.age) ? `Benötigt: ${AGES[d.age].name}` : d.need && !p.techs.has(d.need) ? `Benötigt: ${TECHS[d.need].name}` : this.missing(d.cost), fn: () => this.cmd({ c: 'research', b: e.id, tech: t }) }; }
    if (e.def.trade && this.sim.rules.packages) PACKS.forEach((k, j) => { const c = packCost(p, j); out[6 + j] = { icon: k.icon, badge: `+${10 * ((p.packs[k.id] || 0) + 1)} %`, name: k.name, desc: `${k.text} Der Preis steigt mit jedem Kauf.`, cost: c, why: this.missing(c), fn: () => { if (this.cmd({ c: 'package', i: j })) this.sound.play('coins'); } }; });
    if (e.def.trade) ['food', 'wood'].forEach((r, k) => { const b = Math.round(130 * p.rate[r]), s = Math.round(70 * p.rate[r]); out[10 + k * 2] = { icon: r, badge: '+', name: `100 ${RES_NAME[r]} kaufen`, desc: 'Der Kurs steigt mit jedem Kauf.', cost: { coin: b }, why: this.missing({ coin: b }), fn: () => this.cmd({ c: 'trade', res: r, buy: true }) }; out[11 + k * 2] = { icon: r, badge: '−', name: `100 ${RES_NAME[r]} verkaufen`, desc: `Bringt ${s} Münzen. Der Kurs fällt mit jedem Verkauf.`, why: p[r] < 100 ? this.missing({ [r]: 100 }) : '', fn: () => this.cmd({ c: 'trade', res: r }) }; });
    if (e.def.trains && e.type !== 'towncenter' && gilt(this.sim)) out[13] = { icon: p.w.nurEigen ? 'lock' : 'unlock', name: p.w.nurEigen ? 'Zukauf erlauben' : 'Nur eigene Ausrüstung', desc: p.w.nurEigen ? 'Fehlende Waffen und Uniformen kauft die Kaserne wieder bei Händlern zu.' : 'Die Kaserne nimmt nur Rekruten auf, deren Ausrüstung schon im Lager liegt.', act: !!p.w.nurEigen, fn: () => this.cmd({ c: 'ruestung', v: !p.w.nurEigen }) };
    if (e.type !== 'towncenter') out[14] = { icon: 'delete', name: 'Abreißen', desc: 'Zerstört das eigene Gebäude ohne Erstattung.', fn: () => this.del() }; return out;
  }
  runCmd(i, shift) {
    const c = this.commands()[i]; if (!c) return; if (c.why) { this.sound.play('error'); this.log(c.why, 1); if (c.cost) for (const r of RES) if (this.p[r] < (c.cost[r] || 0)) this.kopf.blitz(r); if (c.waren) for (const r in c.waren) if (vorrat(this.p, r) < c.waren[r]) this.kopf.blitz(r); return; }
    this.sound.play('click'); c.fn(shift); this.sig = {}; this.refresh();
  }

  // ---------- Fenster ----------
  open(html, pause) { this.sound.play('ui_paper'); this.modal = true; this.zurueck = null; this.wasPaused = this.paused; if (pause && !this.netz) this.paused = true; this.el.tip.hidden = true; this.el.dlg.innerHTML = `<div class="modal on"><div class="win wood" role="dialog" aria-modal="true">${html}</div></div>`; const m = $('.modal', this.el.dlg); m.addEventListener('pointerdown', (e) => { if (e.target === m) this.close(); }); $('button:not(:disabled)', m)?.focus({ preventScroll: true }); return m; }
  close() { if (this.over && !this.schaut) return; if (this.modal) this.sound.play('ui_paper', 0.6); this.modal = false; this.paused = this.wasPaused; this.el.dlg.innerHTML = ''; this.keys.clear(); }
  politician(b) {
    const a = this.p.age + 1, m = this.open(`<img class="oben" src="${bild(BILD.zeit[a])}" alt=""><h2>${AGES[a].name}</h2><p>Wählt einen Ratgeber für den Aufstieg.</p><div class="pols">${POLITICIANS[a].map((x, i) => `<button class="pol paper" data-i="${i}"><h3>${x.name}</h3>${x.text}</button>`).join('')}</div>`);
    m.addEventListener('click', (e) => { const x = e.target.closest('.pol'); if (x) { this.cmd({ c: 'age', b, pol: +x.dataset.i }); this.sound.play('seal'); this.close(); } });
  }
  deck() {
    const p = this.p, m = this.open(`<h2>Heimatstadt</h2><p>${p.ships ? `${p.ships} ${p.ships > 1 ? 'Lieferungen' : 'Lieferung'} verfügbar.` : `Noch ${Math.ceil(this.sim.xpNeed(p) - p.xp)} Erfahrung bis zur nächsten Lieferung.`} Ankunft am Stadtzentrum nach ${this.sim.rules.shipTime} Sekunden.</p><div class="deck">${Object.entries(CARDS).map(([k, c]) => { const used = c.uses && (p.used[k] || 0) >= c.uses, u = c.units && Object.keys(c.units)[0]; return `<button class="card paper" data-k="${k}" ${used || p.age < c.age || !p.ships ? 'disabled' : ''}><i>${AGES[c.age].short}</i><span class="pic">${u ? `<img src="${this.pics[u]}" alt="">` : c.give ? ICON[Object.keys(c.give)[0]] : ICON[c.kind]}</span>${c.name}<small>${used ? 'Verschickt' : c.text || (c.uses ? '' : 'Unbegrenzt')}</small></button>`; }).join('')}</div>`);
    m.addEventListener('click', (e) => { const x = e.target.closest('.card'); if (x && this.cmd({ c: 'ship', card: x.dataset.k })) { this.sound.play('ui_quill'); this.sound.play('ship'); this.log(`Unterwegs: ${CARDS[x.dataset.k].name}`); this.close(); if (p.ships) this.deck(); } });
  }
  /** Einladungscode im Menü: verdeckt, damit ihn beim Übertragen niemand mitliest. Kopieren geht auch verdeckt. */
  einladung(m) {
    const code = this.netz.raum.code, o = $('#ezahl', m), a = $('#eauge', m), zeige = (an) => { o.textContent = an ? code : '•'.repeat(code.length); a.setAttribute('aria-pressed', an); a.title = an ? 'Code verbergen' : 'Code anzeigen'; a.setAttribute('aria-label', a.title); };
    zeige(false); a.onclick = () => zeige(a.getAttribute('aria-pressed') !== 'true'); $('#ekopie', m).onclick = (e) => kopiere(e.currentTarget, code);
  }
  /** Optionen aus der Pause heraus; Zurück und Esc führen wieder in die Pause */
  optionen() {
    const u = { sound: this.sound, music: this.sound.music, view: () => this.view, tempo: () => (this.netz ? null : this.speed), setTempo: (v) => { this.speed = v; this.sb?.drawBar(); } }, m = this.open(`<header class="okopf"><button class="btn alt" id="zurueck">Zurück</button><h2>Optionen</h2></header>${ein.html(u)}`, true);
    ein.binde(m, u); this.zurueck = () => { this.close(); this.menu(); $('#ta', this.el.dlg)?.focus({ preventScroll: true }); }; $('#zurueck', m).onclick = this.zurueck; $('[aria-selected=true]', m)?.focus({ preventScroll: true });
  }
  menu() {
    const N = this.netz, T = [['go', 'weiter', 'Weiterspielen'], ...(N ? [['pa', 'pause', N.wer ? 'Partie fortsetzen' : 'Partie anhalten']] : [['sv', 'speichern', 'Speichern'], ['ld', 'laden', 'Laden']]), ['ta', 'einstellungen', 'Optionen'], ...(this.sb || this.p.out || this.over ? [] : [['gi', 'rally', 'Aufgeben']]), ['ex', 'back', 'Partie verlassen']];
    const m = this.open(`<h2>${N ? 'Menü' : 'Pause'}</h2><div class="pausen"><div class="links"><nav class="tafeln">${T.map(([id, i, n]) => `<button class="tafel" id="${id}"><span class="bild">${ICON[i]}</span><b>${n}</b></button>`).join('')}</nav>${N?.raum?.code ? `<div class="codefeld"><span>Einladungscode</span><output id="ezahl" translate="no"></output><button class="mini auge" id="eauge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12q10-14 20 0-10 14-20 0z"/><circle cx="12" cy="12" r="3.2"/><path class="zu" d="M4 21 20 3"/></svg></button><button class="mini" id="ekopie" aria-live="polite">Kopieren</button></div>` : ''}</div></div>`, true);
    if (N?.raum?.code) this.einladung(m);
    if (N) $('#pa', m).onclick = () => { this.close(); this.pause(); }; if ($('#gi', m)) $('#gi', m).onclick = () => { this.close(); this.open(`<h2>Wirklich aufgeben?</h2><p>Die Partie zählt als Niederlage.</p><div class="row"><button class="btn" id="no">Weiterspielen</button><button class="btn alt" id="yes">Aufgeben</button></div>`, true); $('#no', this.el.dlg).onclick = () => this.close(); $('#yes', this.el.dlg).onclick = () => { this.close(); this.paused = false; this.cmd({ c: 'resign' }); }; };
    $('#go', m).onclick = () => this.close(); if (!N) { $('#sv', m).onclick = () => this.slots(true); $('#ld', m).onclick = () => this.slots(false); } $('#ta', m).onclick = () => { this.close(); this.optionen(); }; $('#ex', m).onclick = () => (N && !this.over && !this.p.out ? this.verlassen() : this.onExit(this.sb ? 'sandbox' : this.sim.sc && SCENARIOS[this.sim.sc.id].group));
  }
  /** Aufstieg in ein neues Zeitalter: Gemälde rollt kurz herab, das Spiel läuft weiter */
  feier(a) { $('#feier', this.root)?.remove(); const d = document.createElement('div'); d.id = 'feier'; d.innerHTML = `<img class="b" src="${bild(BILD.zeit[a])}" alt=""><div>${ICON['zeit' + a]}<b class="rom" translate="no">${AGES[a].short}</b><h2>${AGES[a].name}</h2><p>${['', 'Märkte öffnen, die ersten Regimenter treten an.', 'Mauern wachsen, Geschütze rollen aus der Gießerei.', 'Schlote rauchen, die Werkstätten arbeiten Tag und Nacht.', 'Euer Name wird an fernen Höfen mit Achtung genannt.'][a]}</p>${this.stadt.freigabe(a)}</div>`; this.el.dlg.before(d); this.fahrt(); setTimeout(() => d.remove(), 6600); }
  /** Aufstieg: Die Kamera besucht kurz das Stadtzentrum. Jede Eingabe, ein Kampf oder ein laufender Bauplan verhindert oder beendet das. */
  fahrt() {
    const v = this.view, s = this.sim, tc = s.buildings.find((b) => b.owner === this.me && b.type === 'towncenter' && b.done); if (ein.anzeige.aufstieg === '0' || !tc || this.modal || this.mode || this.kino.an || this.over || !this.stadt.bau.hidden || s.buildings.concat(s.units).some((e) => e.owner === this.me && s.tick - (e.hit || -999) < 200)) return;
    const alt = v.lage(), weg = new AbortController(), aus = (zurueck) => { clearTimeout(t); weg.abort(); if (zurueck && !this.dead) v.stelleLage(alt); }, t = setTimeout(() => aus(true), 5600); for (const e of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(e, () => aus(false), { signal: weg.signal, capture: true }); this.ac.signal.addEventListener('abort', () => aus(false));
    v.stelleLage([tc.x, tc.z, 25, alt[3] + 0.7, 0.5]);
  }
  end(win, how, over = {}) {
    this.sound.play(win ? 'sig_win' : 'sig_loss'); if (win) this.sound.play('cheer');
    if (!this.netz) saves.drop('auto'); const s = this.sim, sc = s.sc, d = sc && SCENARIOS[sc.id];
    const P = s.players.filter((p) => p.id === this.me || !s.rules.bare[p.id]), st = [['Gesammelte Rohstoffe', 'gathered'], ['Ausgebildete Einheiten', 'trained'], ['Besiegte Einheiten', 'kills'], ['Verlorene Einheiten', 'lost'], ['Zerstörte Gebäude', 'razed']], L = P.map((p) => p.stats.line), mx = Math.max(1, ...L.flat().map((q) => q[1])), W = 520, H = 110, pl = (l) => l.map((q, i) => `${((i / Math.max(1, l.length - 1)) * W).toFixed(1)},${(H - (q[1] / mx) * (H - 6)).toFixed(1)}`).join(' ');
    const by = this.who(s.over?.winner ?? (this.me ? 0 : 1)), text = { mono: win ? 'Euer Handelsmonopol beherrscht das Land.' : `${by} beherrscht den Handel des Landes.`, hill: win ? 'Ihr habt die Festung gehalten.' : `${by} hat die Festung gehalten.`, punkte: win ? 'Ihr habt die Punktzahl zuerst erreicht.' : `${by} hat die Punktzahl zuerst erreicht.`, zeit: win ? 'Die Zeit ist um. Ihr habt die meisten Punkte.' : `Die Zeit ist um. ${by} hat die meisten Punkte.`, aufgabe: win ? 'Der Gegner gibt auf.' : 'Ihr habt aufgegeben.', ziele: 'Alle Hauptziele sind erreicht.' }[how] || how || (win ? { regent: 'Der letzte feindliche Regent ist gefallen.', all: 'Der Gegner ist völlig vernichtet.' }[s.rules.win] || 'Das feindliche Stadtzentrum ist gefallen. Das Land gehört Euch.' : { regent: 'Euer Regent ist gefallen.', all: 'Eure Kolonie ist völlig vernichtet.' }[s.rules.win] || 'Euer Stadtzentrum ist gefallen. Die Kolonie ist verloren.');
    let extra = ''; if (win && sc) { const r = saves.record(sc.id, over, d.medal?.high); if (d.medal) extra = `<div class="medal ${over.medal}"><i></i><div><b>${MEDAL[over.medal]}</b><br>Ergebnis: ${medalText(sc.id, over.value)}. ${r.fresh ? 'Neuer Bestwert!' : `Bestwert: ${medalText(sc.id, r.best)}`}<br><small>Gold ${medalText(sc.id, d.medal.gold)}, Silber ${medalText(sc.id, d.medal.silver)}, Bronze ${medalText(sc.id, d.medal.bronze)}</small></div></div>`; }
    const g = d && missions(d.group), nx = win && d?.group === 'kampagne' && g[g.indexOf(sc.id) + 1];
    const table = d?.medal ? '' : `<div class="paper blatt tabelle"><table><tr><th></th>${P.map((p) => `<th><i class="fb" style="background:${TEAM_CSS[p.id]}"></i>${this.who(p.id)}</th>`).join('')}</tr>${st.map(([n, k]) => `<tr><td>${n}</td>${P.map((p) => `<td class="num">${Math.round(p.stats[k]).toLocaleString(sprache())}</td>`).join('')}</tr>`).join('')}${sc ? '' : `<tr><td><b>Punkte</b></td>${P.map((p) => `<td class="num"><b>${s.score(p).toLocaleString(sprache())}</b></td>`).join('')}</tr>`}</table>${mx > 1 && L[0].length > 2 ? `<div>Militärstärke im Verlauf</div><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Militärstärke aller Seiten">${P.map((p, i) => `<polyline points="${pl(L[i])}" fill="none" stroke="${TEAM_CSS[p.id]}" stroke-width="3"/>`).join('')}</svg>` : ''}</div>`;
    this.schaut = false; this.over = false; this.close(); const weiter = this.netz && !s.over, m = this.open(`<img class="oben" src="${bild(win ? 'triumph' : 'untergang')}" alt=""><h2>${win ? 'Sieg' : 'Niederlage'}</h2><p>${text}</p>${extra}${table}<div class="row">${nx ? `<button class="btn" id="nx">Weiter: ${SCENARIOS[nx].name}</button>` : ''}${sc ? '<button class="btn alt" id="re">Noch einmal</button>' : ''}${weiter ? '<button class="btn alt" id="zs">Weiter zuschauen</button>' : ''}${this.netz && s.over ? '<button class="btn alt" id="lo">Zurück in den Raum</button>' : ''}<button class="btn ${nx ? 'alt' : ''}" id="ex">Zum Hauptmenü</button></div>`); this.over = true; if (weiter) $('#zs', m).onclick = () => { this.schaut = true; this.over = false; this.close(); this.select([]); s.blick(this.me, true); this.log('Ihr schaut zu und seht die ganze Karte.'); }; if ($('#lo', m)) $('#lo', m).onclick = () => this.onExit('raum'); $('#ex', m).onclick = () => this.onExit(d?.group); if (nx) $('#nx', m).onclick = () => this.onLoad({ scenario: nx }); if (sc) $('#re', m).onclick = () => this.onLoad({ scenario: sc.id });
  }
  log(t, bad, at) { const d = document.createElement(at ? 'button' : 'div'), w = document.createElement('div'); w.className = bad ? 'bad' : ''; if (at) { this.ort(at.x, at.z); d.textContent = t; d.onclick = () => this.view.focus(at.x, at.z); w.append(d); } else w.textContent = t; if (this.lastLog === t && this.el.log.lastChild) this.el.log.lastChild.remove(); this.lastLog = t; this.el.log.append(w); while (this.el.log.children.length > 5) this.el.log.firstChild.remove(); setTimeout(() => w.remove(), bad && at ? 14000 : 6500); }
  event(e) {
    this.kino.event(e); { const t = e.p === this.me && (e.e === 'built' && !e.wall ? this.sim.get(e.id) : e.e === 'treasure' ? e : ['age', 'ship'].includes(e.e) ? this.kino.regie.zentrum(this.me) : null); if (t) this.ort(t.x, t.z); }
    if (this.netz && e.e === 'out' && e.p === this.me && !this.sim.over) { setTimeout(() => this.dead || this.sim.over || this.end(false, e.how), 1500); return; }
    if (e.e === 'over') return setTimeout(() => this.dead || this.end(e.winners.includes(this.me), e.how, e), 2500); if (e.e === 'say') { if (e.p) this.log(`${this.sim.players[e.p].name || CIVS[this.sim.players[e.p].civ].leader}: „${e.text}“`); return; }
    if (this.sb?.event(e) || this.modeEvent(e)) return;
    if (e.e === 'ereignis') return void this.lage.event(e);
    if (e.e === 'natur') { if (e.p != null && e.p !== this.me) return; if (e.x != null) this.map.ping(e.x, e.z, '#ffb347'); this.sound.play(e.bad ? 'alert' : 'bell'); return this.log(e.text, e.bad, e.x != null ? e : null); }
    if (e.e === 'mono') { this.sound.play(e.on ? 'bell' : 'done'); return this.log(e.on ? (!this.sim.friend(this.me, e.p) ? `${this.who(e.p)} errichtet ein Handelsmonopol! Zerstört einen der Handelsposten.` : `Euer Handelsmonopol beginnt. Haltet ${MONO.need} Posten ${MONO.time / 60} Minuten lang.`) : !this.sim.friend(this.me, e.p) ? 'Das gegnerische Monopol ist gebrochen.' : 'Euer Handelsmonopol ist gebrochen.', e.on === !this.sim.friend(this.me, e.p)); } if (e.e === 'age' && e.p !== this.me) return this.log(`${this.who(e.p)}: ${AGES[e.age].name} erreicht.`, !this.sim.friend(this.me, e.p)); if (e.p !== this.me) return;
    switch (e.e) {
      case 'stimmung': if (e.p === this.me) { if (!e.auf) this.sound.play('bell'); this.log(`Die Stimmung in der Stadt: ${e.name}`, !e.auf); } break;
      case 'hunger': if (e.p === this.me) { this.sound.play('alert'); this.log('Die Einwohner hungern! Beschafft Nahrung oder senkt die Ration.', 1); } break;
      case 'unfall': if (e.p === this.me && !(this.sim.tick - (this.unfallT ?? -9999) < 1200)) { this.unfallT = this.sim.tick; const b = this.sim.get(e.b); this.sound.at?.('crack', e.x, e.z); this.log(`Arbeitsunfall: ${b ? nameVon(b) : 'Betrieb'}. ${e.arzt ? 'Der Verletzte geht zum Arzt.' : 'Eine Apotheke würde die Genesung beschleunigen.'}`, 1, { x: e.x, z: e.z }); } break;
      case 'streik': if (e.p === this.me) { this.sound.play('bell'); this.log('Streik! Betriebe stehen still, bis die Stimmung steigt.', 1); } break;
      case 'entlassen': if (e.p === this.me) this.sound.play('done'); break;
      case 'erstesschiff': if (e.p === this.me) { this.sound.play('ship'); this.log('Der Hafen ist fertig, das erste Handelsschiff liegt am Kai. Legt unter Wirtschaft eine Handelsroute an.', 0, this.sim.get(e.id)); } break;
      case 'anland': if (e.p === this.me) { this.sound.play('order'); this.log('Alle sind an Land.', 0, { x: e.x, z: e.z }); } break;
      case 'stapellauf': if (e.p === this.me) { this.sound.play('ship'); this.log('Ein neues Schiff läuft vom Stapel.', 0, this.sim.get(e.id)); } break;
      case 'gelandet': if (e.p === this.me && (e.coin || e.n)) this.sound.play('coins', 0.6); break;
      case 'gekapert': if (e.p === this.me) { this.sound.play('coins'); this.log(`Schiff aufgebracht. Beute: ${e.n} Münzen`, 0, e); } else if (e.von === this.me) { this.sound.play('alert'); this.log('Eines unserer Handelsschiffe wurde aufgebracht!', 1, e); } break;
      case 'lagerweg': if (e.p === this.me) this.log(`Mit dem Lager gingen Vorräte verloren: ${e.n}`, 1, e); break;
      case 'aufruhr': if (e.p === this.me) { this.sound.play('alert'); this.log(`Aufruhr! Plünderer rauben ${e.n} Münzen.`, 1); } break;
      case 'kueste': if (e.p === this.me) { this.gewarnt = this.sim.tick; this.map.ping(e.x, e.z); this.sound.play('alert'); this.log('Küstenwache: Fremde Truppen landen an unserer Küste! Zum Ort springen', 1, e); } break;
      case 'alert': this.gewarnt = this.sim.tick; this.map.ping(e.x, e.z); this.sound.play('alert'); this.log('Wir werden angegriffen! Zum Ort springen', 1, e); break;
      case 'planfertig': if (e.p === this.me) { this.log('Alle Baupläne sind in Arbeit.'); this.sound.play('done'); } break;
      case 'age': this.sound.play('age'); this.feier(e.age); this.stadt.zeitalter(e.age); this.log(`Willkommen in der ${AGES[e.age].name}!`); break; case 'tech': this.sound.play('seal'); this.sound.play('done'); this.log(`Erforscht: ${TECHS[e.tech].name}`); break;
      case 'built': if (e.p !== this.me) break; if (!e.wall) { this.sound.play('place', 0.6); this.sound.play('done'); } break; case 'trained': if (e.p === this.me) this.sound.play('sig_ready', 0.7); break; case 'ship': this.sound.play('ship'); this.log(`Eingetroffen: ${CARDS[e.card].name}`); break; case 'shipready': this.sound.play('ship'); this.log(`Eine Lieferung aus der Heimat steht bereit (${tname('Tab')}).`); break;
      case 'treasure': this.sound.play('coins'); this.log(`Schatz geborgen: ${e.amt} ${RES_NAME[e.res]}`); break; case 'hero': this.log('Der Kundschafter ist zurückgekehrt.'); break;
    }
  }

  // ---------- Modi, Missionen, Diplomatie ----------
  modeEvent(e) {
    const s = this.sim, L = (t, bad, snd) => { if (snd) this.sound.play(snd); this.log(t, bad); return true; };
    switch (e.e) {
      case 'deny': return e.p === this.me ? L(e.text, 1) : true;
      case 'war': return L('Der Vertrag ist abgelaufen. Es herrscht Krieg!', 1, 'sig_drum');
      case 'out': return e.p !== this.me ? L(`${this.who(e.p)} ${e.how === 'aufgabe' ? 'gibt auf' : 'ist besiegt'}.`, 0, 'done') : true;
      case 'hill': return L(e.p === this.me ? 'Die Festung ist in Eurer Hand. Haltet sie!' : `${this.who(e.p)} hält die Festung.`, !s.friend(this.me, e.p), s.friend(this.me, e.p) ? 'done' : 'bell');
      case 'mile': return e.p !== this.me ? true : L(`Meilenstein: ${e.n.toLocaleString(sprache())} Punkte. Eine Lieferung steht bereit.`, 0, 'done');
      case 'pack': return e.p !== this.me ? true : L(`${PACKS[e.i].name} erworben.`);
      case 'offer': if (e.p !== this.me) return true; this.sound.play('bell'); this.log(`${this.who(e.from)} bietet Euch ein Bündnis an.`); if (!this.modal) this.diplomacy(); return true;
      case 'pact': return L(`${this.who(e.a)} und ${this.who(e.b)} sind jetzt Verbündete.`, 0, 'done');
      case 'betray': return L(e.a === this.me ? `Ihr habt das Bündnis mit ${this.who(e.b)} gebrochen. Noch 30 Sekunden Schonfrist.` : `${this.who(e.a)} bricht das Bündnis mit ${e.b === this.me ? 'Euch' : this.who(e.b)}!`, 1, 'bell');
      case 'refuse': return e.to === this.me ? L(`${this.who(e.p)} lehnt ab. Tribut könnte helfen.`, 1) : true;
      case 'tribute': return e.p === this.me ? L(`${this.who(e.from)} schickt Euch ${e.n} ${RES_NAME[e.res]}.`, 0, 'done') : true;
      case 'story': this.stories.push(e); if (this.el.story.hidden) this.nextStory(); return true;
      case 'look': this.map.ping(e.x, e.z, '#ffd35c'); return true;
      case 'goal': return L(`${e.ok ? 'Ziel erreicht' : e.opt ? 'Nebenziel verfehlt' : 'Ziel verfehlt'}: ${e.text}`, !e.ok, e.ok ? 'done' : 'error');
    }
    return false;
  }
  // ---------- Mehrspieler ----------
  /** Mitspieler, mit denen Ihr gerade verbündet seid und die mitlesen können */
  bund() { const s = this.sim; return s.players.filter((p) => p.id !== this.me && !p.out && !s.ais[p.id] && s.friend(this.me, p.id)); }
  /** Chatbox: T oder Enter für alle, mit Umschalt gleich der Bündnis-Chat; Tab wechselt den Kanal */
  chat(bund = false) {
    if ($('#chat', this.root)) return; const f = document.createElement('form'); f.id = 'chat'; f.className = 'on paper'; this.keys.clear(); this.kanal = bund;
    f.innerHTML = '<div class="verlauf" aria-live="polite"></div><div class="kanaele"><button type="button" data-k="">An alle</button><button type="button" data-k="1">Bündnis</button><small></small></div><input type="text" maxlength="160" autocomplete="off">'; this.el.dlg.before(f);
    const i = $('input', f), zeige = () => {
      const L = this.bund(); if (!L.length) this.kanal = false;
      for (const b of f.querySelectorAll('[data-k]')) { b.setAttribute('aria-pressed', !!b.dataset.k === this.kanal); b.disabled = !!b.dataset.k && !L.length; }
      $('small', f).textContent = this.kanal ? 'Nur Eure Verbündeten lesen mit.' : L.length ? 'Tab wechselt den Kanal.' : 'Der Bündnis-Chat öffnet sich, sobald Ihr ein Bündnis mit einem Mitspieler habt.';
      i.placeholder = this.kanal ? 'Nachricht an Verbündete, senden mit Enter' : 'Nachricht an alle, senden mit Enter'; i.setAttribute('aria-label', i.placeholder); f.classList.toggle('bund', this.kanal);
    };
    this.zeigeVerlauf(); zeige(); i.focus(); f.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { this.kanal = !!b.dataset.k; zeige(); } i.focus(); };
    f.onsubmit = (e) => { e.preventDefault(); const text = i.value.trim(), L = this.bund(); if (this.kanal && !L.length) return zeige(); if (text) this.netz.sende({ t: 'chat', text, ...(this.kanal && { bund: L.map((p) => p.id) }) }); f.remove(); };
    i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') f.remove(); if (e.key === 'Tab') { e.preventDefault(); this.kanal = !this.kanal; zeige(); } }; f.onfocusout = () => setTimeout(() => { if (!f.contains(document.activeElement)) f.remove(); }, 120);
  }
  zeile(m) { const d = document.createElement('div'); d.className = m.bund ? 'bund' : ''; if (m.bund) { const k = document.createElement('em'); k.textContent = 'Bündnis'; d.append(k, ' '); } const t = document.createElement('span'), b = document.createElement('b'), n = this.sim.players.findIndex((p) => p.name === m.von); t.translate = false; b.textContent = m.von + ': '; if (n >= 0) b.style.color = TEAM_CSS[n]; t.append(b, m.text); d.append(t); return d; }
  zeigeVerlauf() { const v = $('#chat .verlauf', this.root); if (!v) return; v.replaceChildren(...(this.netz.verlauf || []).slice(-40).map((m) => this.zeile(m))); v.scrollTop = 1e6; }
  /** Eingegangene Nachricht: kurz im Bild, dauerhaft im Verlauf der Chatbox */
  nachricht(m) { this.sound.play(m.bund ? 'bell' : 'ui_quill', m.bund ? 0.5 : 1); this.zeigeVerlauf(); if ($('#chat', this.root)) return; const w = this.zeile(m); w.classList.add('chatzeile'); this.lastLog = ''; this.el.log.append(w); while (this.el.log.children.length > 6) this.el.log.firstChild.remove(); setTimeout(() => w.remove(), 12000); }
  verlassen() { this.close(); this.open('<h2>Partie verlassen?</h2><p>Eure Seite gibt damit auf. Die anderen spielen weiter.</p><div class="row"><button class="btn" id="no">Weiterspielen</button><button class="btn alt" id="yes">Verlassen</button></div>'); $('#no', this.el.dlg).onclick = () => this.close(); $('#yes', this.el.dlg).onclick = () => this.onExit(); }
  /** Zeigt an, worauf gerade gewartet wird; während einer Störung sind Befehle gesperrt */
  netzStand(weg) { const n = this.netz; this.wartet = !!weg; const t = weg ? 'Verbindung unterbrochen. Sie wird wiederhergestellt …' : n.wer ? `${n.wer} hat die Partie angehalten. Weiter mit P.` : n.wartet.length ? `Warten auf ${n.wartet.join(', ')} …` : ''; if (t || this.netzT) this.hint(t); this.netzT = t; }
  nextStory() { const e = this.stories.shift(), el = this.el.story; clearTimeout(this.st); el.hidden = !e; if (!e) return; el.innerHTML = '<h3></h3><p></p>'; el.firstChild.textContent = e.who; el.lastChild.textContent = e.text; this.st = setTimeout(() => this.nextStory(), 3000 + e.text.length * 55); }
  diplomacy() {
    const s = this.sim, R = s.rules; this.close(); const btn = (a, i, t, x = '') => `<button class="mini" data-a="${a}" data-i="${i}" ${x}>${t}</button>`;
    const m = this.open(`<h2>Mitspieler</h2><p>${R.diplo ? 'Jeder darf einen Verbündeten haben. Nach einem Bruch gilt eine halbe Minute Schonfrist.' : 'Verbündeten könnt Ihr Rohstoffe schicken.'} Von jedem Tribut kommen 90 % an.</p><div class="paper blatt tabelle"><table class="dip"><tr><th>Seite</th><th>Verhältnis</th><th>Punkte</th><th>Tribut (100)</th><th></th></tr>${s.players.filter((p) => p.id !== this.me).map((p) => { const f = s.friend(this.me, p.id), i = p.id, tr = !p.out && (f || R.diplo); return `<tr class="${p.out ? 'gone' : ''}"><td><i class="fb" style="background:${TEAM_CSS[i]}"></i>${this.who(i)}</td><td>${p.out ? 'Ausgeschieden' : f ? 'Verbündet' : s.hostile(this.me, i) ? 'Feind' : 'Waffenstillstand'}</td><td class="num">${s.score(p).toLocaleString(sprache())}</td><td>${tr ? RES.map((r) => `<button class="mini ic" data-a="${r}" data-i="${i}" aria-label="100 ${RES_NAME[r]} an ${this.who(i)}" ${this.p[r] < 100 ? 'disabled' : ''}>${ICON[r]}</button>`).join('') : ''}</td><td>${!R.diplo || p.out ? '' : f ? btn('break', i, 'Bündnis brechen') : s.offers[i] === this.me ? btn('ally', i, 'Angebot annehmen') : btn('ally', i, 'Bündnis anbieten', s.ally(this.me) || s.ally(i) ? 'disabled' : '')}</td></tr>`; }).join('')}</table></div><div class="row"><button class="btn" id="go">Schließen</button></div>`);
    $('#go', m).onclick = () => this.close();
    m.addEventListener('click', (e) => { const b = e.target.closest('.mini'); if (!b) return; const to = +b.dataset.i, a = b.dataset.a; if (RES.includes(a)) this.cmd({ c: 'tribute', to, res: a, n: 100 }); else this.cmd({ c: a, to }); this.sound.play('click'); if (this.netz) setTimeout(() => this.modal && $('.dip', this.el.dlg) && this.diplomacy(), 450); else this.diplomacy(); });
  }
  drawMode() {
    const s = this.sim, R = s.rules, L = [], pill = (k, t, sec, foe) => L.push(`<button class="on ${foe ? 'foe' : ''}" data-k="${k}">${t} <b class="num">${clock(sec)}</b></button>`), t = s.tick / 20;
    if (R.treaty && t < R.treaty * 60) pill('treaty', 'Waffenstillstand', R.treaty * 60 - t);
    if (s.mono) pill('mono', s.friend(this.me, s.mono.p) ? 'Euer Handelsmonopol' : `Monopol: ${this.who(s.mono.p)}`, (s.mono.end - s.tick) / 20, !s.friend(this.me, s.mono.p));
    if (s.hill && s.hill.p !== null) pill('hill', s.hill.busy ? 'Festung umkämpft' : s.friend(this.me, s.hill.p) ? 'Eure Festung' : `Festung: ${this.who(s.hill.p)}`, s.hill.left[s.hill.p], !s.friend(this.me, s.hill.p));
    if (R.time) pill('time', 'Restzeit', R.time * 60 - t);
    this.set('mono', this.el.mono, L.join(''));
    let h = ''; if (s.sc) { const d = SCENARIOS[s.sc.id], c = s.sc; h = `<h3>${d.name}</h3>` + d.goals.filter((g) => !g.from || c.goals[g.id] || g.from(s, c.v)).map((g) => { const st = c.goals[g.id]; return `<div class="goal ${st || ''}"><i>${st === 'ok' ? ICON.haken : st ? ICON.kreuz : ''}</i><span>${g.opt ? '<em>Nebenziel</em> ' : ''}${g.text}</span><b class="num">${!st && g.show ? g.show(s, c.v) : ''}</b></div>`; }).join(''); }
    else if (s.sb) h = s.sb.goals.length ? `<h3>Ziele</h3>${s.sb.goals.map((g) => `<div class="goal ${g.ok ? 'ok' : ''}"><i>${g.ok ? ICON.haken : ''}</i><span>${goalText(s, g, (i) => this.who(i))}</span><b class="num">${g.ok ? '' : goalNow(s, g).toLocaleString(sprache())}</b></div>`).join('')}` : '';
    else if (s.players.length > 2 || R.score || s.hill || R.time) h = s.players.map((p) => `<div class="goal ${p.out ? 'fail' : ''}"><i style="background:${TEAM_CSS[p.id]}"></i><span>${this.who(p.id)}${p.id !== this.me && s.friend(this.me, p.id) ? ' <em>verbündet</em>' : ''}</span><b class="num">${p.out ? 'besiegt' : s.hill ? clock(s.hill.left[p.id]) : s.score(p).toLocaleString(sprache()) + (R.score ? ` / ${R.score.toLocaleString(sprache())}` : '')}</b></div>`).join('');
    this.el.side.hidden = !h; this.el.side.classList.toggle('quest', !!s.sc); this.set('side', this.el.side, h);
  }

  // ---------- Anzeige ----------
  set(k, el, html) { if (this.sig[k] !== html) { this.sig[k] = html; el.innerHTML = html; } }
  refresh() {
    const s = this.sim; if (this.sel.some((i) => !s.get(i))) { this.sel = this.sel.filter((i) => s.get(i)); this.view.sel = new Set(this.sel); }
    this.kopf.takt(); this.drawSel(); this.versorgung.takt(); this.lage.takt(); this.drawMode();
    const c = this.commands(), voll = [0, 1, 2].filter((r) => c.slice(r * 5, r * 5 + 5).some(Boolean)); this.cc = c; // leere Reihen fallen weg, die Tasten behalten ihren Platz
    this.set('cmd', this.el.cmd, voll.flatMap((r) => c.slice(r * 5, r * 5 + 5).map((x, k) => (x ? `<button class="c ${x.why ? 'no' : ''} ${x.act ? 'act' : ''}" data-i="${r * 5 + k}" aria-label="${x.name}">${x.pic ? `<img src="${x.pic}" alt="">` : ICON[x.icon] || ICON.tech}<kbd>${tname(FELD[r * 5 + k])}${x.badge ? ` ${x.badge}` : ''}</kbd></button>` : '<div class="c e"></div>'))).join('')); this.map.draw();
  }
  drawSel() {
    this.stadt.takt(); const l = this.ents(), e = l[0], el = this.el.sel;
    this.el.wahl.hidden = !e; if (!e) return this.set('sel', el, '');
    if (l.length > 1) { const g = {}; for (const u of l) (g[u.type] ||= []).push(u); if (l.length > 16) return this.set('sel', el, `<div class="cards">${Object.entries(g).map(([t, a]) => `<button class="uc" data-t="${t}" title="${UNITS[t].name}"><img src="${this.pics[t]}" alt="${UNITS[t].name}"><em>${a.length}</em><u><i style="transform:scaleX(${(a.reduce((q, u) => q + u.hp / u.maxHp, 0) / a.length).toFixed(2)})"></i></u></button>`).join('')}</div>`); return this.set('sel', el, `<div class="cards">${l.map((u) => `<button class="uc" data-t="${u.type}" title="${UNITS[u.type].name}"><img src="${this.pics[u.type]}" alt="${UNITS[u.type].name}"><u><i style="transform:scaleX(${(u.hp / u.maxHp).toFixed(2)})"></i></u></button>`).join('')}</div>`); }
    const bar = (v, m, c = '', t = `${Math.ceil(v)} / ${Math.round(m)}`) => `<div class="bar num ${c}"><i style="transform:scaleX(${Math.min(1, v / m).toFixed(3)})"></i><span>${t}</span></div>`;
    if (e.kind === 'res') { const d = RESOURCES[e.type]; return this.set('sel', el, `<div class="port">${ICON[e.res]}</div><div class="info"><h2>${d.name}</h2>${bar(e.amount, e.max, 'go', `${Math.ceil(e.amount)} ${RES_NAME[e.res]}`)}${hatPlaetze(e) ? `<div class="stats"><span>Arbeitsplätze <b>${belegt(this.sim, e)}/${hoechstens(e)}</b></span>${e.type === 'tree' ? `<span>${!liegt(e) ? 'Steht noch' : e.k < FAELLEN + ENTASTEN ? 'Äste werden abgeschlagen' : 'Stamm wird zersägt'}</span>` : ''}</div>` : ''}${e.type === 'deer' ? wildHinweis(this.sim, e) : ''}<p>Siedler auswählen und mit rechts anklicken, um zu sammeln.</p></div>`); }
    if (e.kind === 'treasure') { const g = e.guards.filter((i) => this.sim.get(i)).length; return this.set('sel', el, `<div class="port">${ICON[e.res]}</div><div class="info"><h2>Schatz</h2><p><b>${e.amt} ${RES_NAME[e.res]}</b></p><p>${g ? `Bewacht von ${g} ${g > 1 ? 'Wächtern' : 'Wächter'}.` : 'Unbewacht.'} Nur der Kundschafter kann ihn bergen.</p></div>`); }
    const d = e.def, mine = e.owner === this.me; let x = '';
    if (e.kind === 'unit') { const P = this.sim.players[e.owner], mil = !d.tags.includes('civil'), k = P && mil ? P.dmg : 1, a = d.r || d.m || d.s; if (!a && d.traegt && mine) x = e.inside?.length ? '' : `<p>${d.desc}</p>`; else if (!a) x = `<div class="stats num"><span>Tempo <b>${d.speed.toLocaleString(sprache())}</b></span></div><p>${d.desc}</p>`; else { const best = Object.entries(a.mult).filter(([t, v]) => v > 1 && TAG[t]).map(([t, v]) => `×${v.toLocaleString(sprache())} gegen ${TAG[t]}`).join(', '); x = `<div class="stats num"><span>Schaden <b>${Math.round(a.dmg * k)}</b></span><span>Reichweite <b>${a.range < 2 ? 'Nahkampf' : a.range}</b></span><span>Tempo <b>${d.speed.toLocaleString(sprache())}</b></span>${d.s ? `<span>Belagerung <b>${Math.round(d.s.dmg * k)}</b></span>` : ''}${d.armor.ranged ? `<span>Fernkampfrüstung <b>${d.armor.ranged * 100 | 0} %</b></span>` : ''}</div><p>${best || d.desc}</p>`; } }
    else { if (!e.done) x = bar(e.prog, 1, 'go', `Im Bau: ${Math.round(e.prog * 100)} %`); else if (mine && e.queue.length) x = `<div class="queue">${e.queue.map((q, i) => `<button class="q" data-i="${i}" title="Abbrechen" style="--p:${i ? 0 : (q.t / q.total).toFixed(2)}">${q.unit ? `<img src="${this.pics[q.unit]}" alt="${UNITS[q.unit].name}">` : q.tech ? ICON[q.tech] : ICON.age}${q.n > 1 ? `<em>${q.n}</em>` : ''}</button>`).join('')}</div>${e.blocked ? '<p><b>Mehr Wohnhäuser nötig.</b></p>' : ''}`; else x = `<p>${d.desc}</p>`; if (mine && e.inside.length) { const n = {}; for (const u of e.inside) n[u.type] = (n[u.type] || 0) + 1; x = x.replace(`<p>${d.desc}</p>`, '') + `<div class="stats"><span>Besatzung <b>${e.inside.length}/${d.hold}</b></span>${Object.entries(n).map(([t, k]) => `<span>${k} ${UNITS[t].name}</span>`).join('')}</div>`; }
      if (e.done && d.post) x += `<div class="stats"><span>Ertrag <b>${(POST_RATE[e.give || 'xp'] * 60).toLocaleString(sprache())} ${GAIN[e.give || 'xp']}</b> pro Minute</span></div>`;
      if (e.done && mine) x = (d.jobs || d.stapel || e.umbau ? x.replace(`<p>${d.desc}</p>`, '') : x) + this.stadt.feld(e);
      if (e.done && d.gather) x += `<p>Siedler: <b>${e.workers}/10</b></p>`; if (e.done && mine && e.feld) x += this.stadt.acker(e); }
    this.set('sel', el, `<div class="port"><img src="${this.pics[e.type]}" alt=""></div><div class="info"><h2>${e.kind === 'unit' && this.sim.players[e.owner] && !d.tags.includes('civil') && e.type !== 'explorer' ? TIER[this.sim.players[e.owner].tier] : ''}${e.kind === 'building' ? nameVon(e) : d.name}</h2>${bar(e.hp, e.maxHp)}${e.kind === 'unit' ? schiffText(this, e) + bordText(this, e) : ''}${e.wund ? `<p><b>${!e.wund.bis ? (e.wund.arzt ? 'Verletzt, auf dem Weg zum Arzt.' : 'Verletzt, auf dem Weg nach Hause.') : `Genest noch ${Math.max(1, Math.ceil((e.wund.bis - this.sim.tick) / 20))} Sekunden.`}</b> Danach geht die Arbeit weiter.</p>` : ''}${e.krank ? '<p><b>Krank.</b> Ein Feldscher in der Nähe heilt schneller.</p>' : ''}${x}</div>`);
  }
  tipFor(e) {
    let t = e.target.closest?.('[data-tip]'); const c = e.target.closest?.('.c[data-i]'), el = this.el.tip; let h = '';
    if (c && this.cc) { const x = this.cc[+c.dataset.i]; if (x) h = `<h3>${x.name}</h3>${x.cost ? `<div class="cost num">${RES.filter((r) => x.cost[r]).map((r) => `<span class="${this.p[r] < x.cost[r] ? 'miss' : ''}">${ICON[r]}${x.cost[r]}</span>`).join('')}${x.pop ? `<span>${ICON.pop}${x.pop}</span>` : ''}</div>` : ''}${x.waren ? `<div class="cost num">${liste(x.waren)}</div>` : ''}${x.plan ? ausruestung(x.plan) : ''}${x.desc || ''}${x.more ? `<div><b>${x.more}</b></div>` : ''}${x.why ? `<div class="why">${x.why}</div>` : ''}`; }
    else if (t) { const k = t.dataset.tip; h = { kompass: `<h3>Kompass (${tname('Home')})</h3>Die rote Spitze zeigt nach Norden. Ein Klick stellt die gewohnte Ansicht wieder her.`, kamera: `<h3>Kamera</h3>Perspektiven, gemerkte Plätze und die Kinokamera (${tname('F10')}).` }[k] || this.kopf.tip(k); }
    else if ((t = e.target.closest?.('[data-gruppe]')) && (this.stadt.bau.hidden || t.dataset.w)) h = t.dataset.w ? this.werkzeuge.tip(t) : `<h3>${t.dataset.gruppe}</h3>`; else t = null;
    el.hidden = !h; if (!h) return; if (this.tipH !== h) { this.tipH = h; el.innerHTML = h; } const z = ein.lupe(), r = (c || t).getBoundingClientRect(), H = el.offsetHeight, o = r.top / z; el.style.left = Math.max(8, Math.min(innerWidth / z - 320, (r.left + r.width / 2) / z - 155)) + 'px'; el.style.top = (o > H + 14 ? o - H - 10 : r.bottom / z + 10) + 'px';
  }
  overlay() {
    const c = this.ov, v = this.view, s = this.sim, m = this.mouse; c.clearRect(0, 0, innerWidth, innerHeight);
    const bar = (e, y, w) => { const p = v.project(e.rx ?? e.x, y, e.rz ?? e.z); if (p[2] > 1) return; const k = Math.max(0, e.hp / e.maxHp), x = p[0] - w / 2; const y0 = Math.round(p[1]), x0 = Math.round(x); c.fillStyle = '#b0843c'; c.fillRect(x0 - 2, y0 - 2, w + 4, 8); c.fillStyle = '#1a0a04'; c.fillRect(x0 - 1, y0 - 1, w + 2, 6); c.fillStyle = s.friend(this.me, e.owner) ? (k > 0.6 ? '#76b83c' : k > 0.3 ? '#e0a92e' : '#dc4a28') : '#cf3425'; c.fillRect(x0, y0, w * k, 4); c.fillStyle = '#ffffff55'; c.fillRect(x0, y0, w * k, 1); };
    for (const u of s.units) if ((v.sel.has(u.id) || v.hover === u.id || s.tick - (u.hit || -999) < 60) && v.shown(u) && u.rx != null) bar(u, (u.fuss ?? s.h(u.rx, u.rz)) + (u.def.see ? 3.2 : u.def.mounted ? 2.2 : 1.55), u.def.pop > 1 ? 34 : 25);
    for (const q of v.b.values()) if (q.g.visible && (v.sel.has(q.b.id) || v.hover === q.b.id || s.tick - (q.b.hit || -999) < 60)) bar(q.b, q.b.y + q.b.def.h + 0.4, 64);
    c.font = "800 15px 'Alegreya Sans'"; c.textAlign = 'center'; // Besatzungsstärke über dem Gebäude
    for (const b of s.buildings) if (b.owner === this.me && b.inside.length) { const q = v.project(b.x, b.y + b.def.h + 0.9, b.z); if (q[2] > 1) continue; const t = `${b.inside.length}/${b.def.hold}`, w = c.measureText(t).width + 14; c.fillStyle = '#1e0d07e6'; c.fillRect(q[0] - w / 2, q[1] - 22, w, 20); c.strokeStyle = '#c99b48'; c.lineWidth = 1; c.strokeRect(q[0] - w / 2, q[1] - 22, w, 20); c.fillStyle = '#f4e6c3'; c.fillText(t, q[0], q[1] - 7); }
    for (const u of s.units) if (u.inside?.length && u.owner === this.me && u.rx != null) { const q = v.project(u.rx, (u.fuss ?? 0) + 3.4, u.rz); if (q[2] > 1) continue; const t = `${anBord(u)}/${u.def.traegt}`, w = c.measureText(t).width + 14; c.fillStyle = '#1e0d07e6'; c.fillRect(q[0] - w / 2, q[1] - 26, w, 20); c.strokeStyle = '#c99b48'; c.lineWidth = 1; c.strokeRect(q[0] - w / 2, q[1] - 26, w, 20); c.fillStyle = '#f4e6c3'; c.fillText(t, q[0], q[1] - 11); }
    if (this.drag && Math.hypot(m.x - this.drag.x, m.y - this.drag.y) > 6) { const d = this.drag; const X = Math.min(d.x, m.x), Y = Math.min(d.y, m.y), w = Math.abs(m.x - d.x), h = Math.abs(m.y - d.y), e = Math.min(14, w / 2, h / 2); c.fillStyle = '#ffe0901c'; c.fillRect(X, Y, w, h); c.strokeStyle = '#1a0a04aa'; c.lineWidth = 3; c.strokeRect(X, Y, w, h); c.strokeStyle = '#f3d58a'; c.lineWidth = 1.5; c.strokeRect(X, Y, w, h); c.lineWidth = 4; c.beginPath(); for (const [a, b, q, r] of [[X, Y, 1, 1], [X + w, Y, -1, 1], [X, Y + h, 1, -1], [X + w, Y + h, -1, -1]]) { c.moveTo(a + q * e, b); c.lineTo(a, b); c.lineTo(a, b + r * e); } c.stroke(); }
  }
  /** Warnt, sobald ein feindlicher Trupp in Sicht kommt, bevor er angreift. Höchstens alle anderthalb Minuten. */
  spaehen() {
    const s = this.sim; if (s.tick < (this.gewarnt ?? -9999) + 1800 || s.sc || this.schaut) return; const L = anrueckende(s, this.me); if (L.length < 4) return;
    const u = L[0]; this.gewarnt = s.tick; this.map.ping(u.x, u.z); this.sound.play('alert'); this.log('Feindliche Truppen in Sicht! Zum Ort springen', 1, { x: u.x, z: u.z });
  }
  frame(dt) {
    this.camera(dt); this.werkzeuge.frame(); this.kino.frame(dt); this.sb?.frame(dt); const m = this.mouse;
    if (this.mode?.t === 'build') { const g = this.view.ground(m.x, m.y); if (g && BUILDINGS[this.mode.type]?.kueste) { const k = kaiFinden(this.sim, this.mode.type, ...this.sim.snap(this.mode.type, g.x, g.z)); if (k) this.view.ghost.rotation.y = (k.rot * Math.PI) / 2; } if (g) this.view.moveGhost(g.x, g.z, this.planen ? planFrei(this.sim, this.p, this.mode.type, ...this.sim.snap(this.mode.type, g.x, g.z)) && 'plan' : !this.buildWhy(this.mode.type) && this.sim.canPlace(this.mode.type, ...this.sim.snap(this.mode.type, g.x, g.z))); }
    if (this.mode?.t === 'strasse') { const g = this.view.ground(m.x, m.y); if (g) this.versorgung.strasse(this.mode, g); }
    if (this.mode?.t === 'wall') {
      const g = this.view.ground(m.x, m.y); if (g) { const a = this.mode.from || g; if (this.mode.from) this.mode.to = g; const p = this.sim.wallPlan(this.me, a.x, a.z, g.x, g.z, this.mode.type); if (this.planen) for (const c of p.cells) c.ok = c.place; this.view.walls.ghost(p.cells); if (this.planen) this.hint(this.mode.from ? `${p.cells.filter((c) => c.ok).length} Mauerstücke einplanen` : WALL_HINT); else if (this.mode.from) { const short = p.cells.some((c) => c.place && !c.ok); this.hint(`${p.n} ${this.mode.type === 'graben' ? (p.n === 1 ? 'Grabenstück' : 'Grabenstücke') : p.n === 1 ? 'Mauerstück' : 'Mauerstücke'}, ${p.wood} Holz${p.stone ? `, ${p.stone} Stein` : ''}${short ? (p.stone || this.mode.type === 'burgmauer' ? '. Für den gelben Teil fehlt Baustoff.' : '. Für den gelben Teil fehlt Holz.') : ''}`); } else this.hint(this.mode.type === 'graben' ? GRABEN_HINT : WALL_HINT); }
    }
    if ((this.ht = (this.ht || 0) - dt) <= 0) { this.ht = 0.07; const e = m.over && !this.drag && !this.midDrag ? this.view.pick(m.x, m.y) : null; this.view.hover = e?.id || 0; if (!this.mode) { const own = this.ents()[0]?.owner === this.me; this.view.canvas.style.cursor = own && this.isFoe(e) ? ZEIGER.angriff : e ? ZEIGER.wahl : ''; } }
    if ((this.spaehT = (this.spaehT || 0) - dt) <= 0) { this.spaehT = 1; this.spaehen(); }
    if ((this.rt = (this.rt || 0) - dt) <= 0) { this.rt = 0.12; this.refresh(); } if (!document.body.classList.contains('nohud')) this.overlay();
  }
}
export { costText };
