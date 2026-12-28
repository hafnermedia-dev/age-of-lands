// Hauptmenü über der lebendigen Spielwelt: Titel, Gefecht, Kampagne, Schlachten, Übungen, Sandbox, Laden, Einstellungen.
import { sprache } from '../sprache/sprache.js';
import { CIVS, LEVELS, TRAITS, AGES } from '../sim/data.js';
import { MODES, STARTS, BASE } from '../sim/modes.js';
import { SCENARIOS, GROUPS, list, medalText } from '../sim/scenarios.js';
import { TEAM_CSS } from '../render/shared.js';
import * as saves from './saves.js';
import * as W from './worlds.js';
import { KARTE, LANDE, GROESSEN, HIRSCHE, WOELFE, KATASTROPHEN, HAEUFIG, SIEDLER, TRUPPEN, FRIEDEN, karte } from '../sim/karten.js';
import { kartenfeld, male } from './kartenbild.js';
import { SUBMODES, sandboxOptions } from '../sim/sandbox.js';
import { ICON, UI, BILD, bild } from './icons.js';
import * as ein from './einstellungen.js';
import * as mehr from './mehrspieler.js';
import { sauber } from '../net/regeln.js';
import { auswahl } from '../sprache/sprache.js';
import { app } from '../net/netz.js';
export { meldung, gerufen } from './mehrspieler.js';

// Aufstellungen: Team je Spieler, der Mensch ist immer Spieler 0
const FORM = {
  '1v1': { name: 'Duell, 1 gegen 1', teams: [0, 1] }, '2v1': { name: 'Mit Verbündetem, 2 gegen 1', teams: [0, 1, 0] }, '2v2': { name: 'Teamgefecht, 2 gegen 2', teams: [0, 1, 0, 1] },
  ffa3: { name: 'Jeder gegen jeden, 3 Spieler', teams: [0, 1, 2] }, ffa4: { name: 'Jeder gegen jeden, 4 Spieler', teams: [0, 1, 2, 3] },
  '1v2': { name: 'Allein gegen 2', teams: [0, 1, 1] }, '1v3': { name: 'Allein gegen 3', teams: [0, 1, 1, 1] },
};
const forms = (m) => Object.keys(FORM).filter((k) => MODES[m].min ? k.startsWith('ffa') : true);
const defaults = (m) => { const r = { ...BASE, ...MODES[m].rules }; return { start: MODES[m].start, startAge: r.startAge, endAge: r.endAge, mono: r.mono, time: r.time, treaty: r.treaty, score: r.score, hill: r.hill }; };
export const opt = { tab: 'gefecht', civ: 'albion', mode: 'supremacy', form: '1v1', foes: ['', '', ''], level: 'normal', seed: 7, speed: 1, handicap: 1, open: false, landauf: false, sub: 'creative', sbSides: 0, sbMap: '', sbStart: '', sbAge: -1, sbLevel: 'normal', ...KARTE, ort: 0, ...defaults('supremacy') };
{ const s = saves.settings(); for (const k in opt) if (k in s && typeof s[k] === typeof opt[k]) opt[k] = s[k]; if (!MODES[opt.mode] || !CIVS[opt.civ]) { opt.mode = 'supremacy'; opt.civ = 'albion'; } if (!forms(opt.mode).includes(opt.form)) opt.form = forms(opt.mode)[0]; if (opt.tab !== 'gefecht' && opt.tab !== 'sandbox' && !GROUPS[opt.tab]) opt.tab = 'gefecht'; if (!SUBMODES[opt.sub]) opt.sub = 'creative'; Object.assign(opt, karte(KARTE, opt)); if (!FRIEDEN.includes(+opt.treaty)) opt.treaty = 0; opt.ort = Math.min(3, Math.max(0, opt.ort | 0)); }

const ORTE = [[0, 1, 2, 3], [1, 0, 3, 2], [2, 3, 0, 1], [3, 2, 1, 0]]; // eigener Startpunkt zuerst, der erste Gegner gegenüber
/** Übersetzt die Auswahl in Startwerte der Simulation. */
export function build() {
  const o = opt, teams = FORM[o.form].teams, all = Object.keys(CIVS), used = [o.civ, ...o.foes.slice(0, teams.length - 1)];
  const civs = teams.map((_, i) => used[i] || (() => { const free = all.filter((c) => !used.includes(c)); const c = free.length ? free[o.seed % free.length] : all[(o.seed + i) % all.length]; used[i] = c; return c; })());
  const rules = { startAge: +o.startAge, endAge: Math.max(+o.startAge, +o.endAge), mono: !!o.mono, time: +o.time, handicap: +o.handicap }; rules.treaty = +o.treaty || MODES[o.mode].rules.treaty || 0; for (const k of ['score', 'hill']) if (MODES[o.mode].rules[k]) rules[k] = +o[k];
  for (const k in KARTE) rules[k] = o[k]; if (o.ort) rules.orte = teams.map((_, i) => ORTE[o.ort][i]);
  return { mode: o.mode, civs, teams, ai: teams.map((_, i) => i > 0), level: o.level, start: o.start, seed: o.seed, rules };
}

const sel = (k, label, items, v = opt[k]) => `<label class="feld"><span>${label}</span><select data-o="${k}">${items.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
const seed = () => `<label class="feld"><span>Kartennummer</span><span class="zahl"><input type="number" min="1" max="99999" data-o="seed" value="${opt.seed}"><button type="button" class="mini" id="wuerfel" title="Neue Nummer würfeln">Würfeln</button></span></label>`;
const namen = (L) => Object.entries(L).map(([k, l]) => [k, l.name]), vorschau = () => { const L = FORM[opt.form].teams.length, n = L > 2 || opt.ort > 1 ? 4 : 2; return { seed: opt.seed, land: opt.land, groesse: opt.groesse, hirsche: opt.hirsche, woelfe: opt.woelfe, mode: opt.mode, n }; };
const mins = (a) => a.map((v) => [v, v ? `${v} Minuten` : 'Keine']);
const gemaelde = (b, titel, text, x = '') => `<figure class="gem" data-bild="${b}"><img src="${bild(b)}" alt=""><figcaption><h3>${titel}</h3><p>${text}</p>${x}</figcaption></figure>`;
const karten = (L, attr, akt, bilder) => `<div class="bildwahl">${L.map(([k, c]) => `<button data-${attr}="${k}" aria-pressed="${k === akt}"><img src="${bild(bilder[k])}" alt="" loading="lazy"><span>${c.name}</span></button>`).join('')}</div>`;

function skirmish() {
  const o = opt, m = MODES[o.mode], n = FORM[o.form].teams;
  return `<div class="spalten drei"><section class="volk"><h3 class="ueb">Euer Volk</h3><div class="banner">${Object.entries(CIVS).map(([k, c]) => `<button data-civ="${k}" aria-pressed="${k === o.civ}" aria-label="${c.name}, ${c.leader}"><img src="${UI}banner_${k}.webp" alt=""><b>${c.name}</b></button>`).join('')}</div><div class="paper blatt volktext"><h3>${CIVS[o.civ].name}</h3><small>${CIVS[o.civ].leader}</small><p>${CIVS[o.civ].text}</p></div></section>
  <section><h3 class="ueb">Spielmodus</h3>${gemaelde(BILD.modus[o.mode], m.name, m.text)}${karten(Object.entries(MODES).filter(([, c]) => !c.hide), 'mode', o.mode, BILD.modus)}</section>
  <section class="paper blatt regelblatt"><h3>Aufstellung</h3>${sel('form', 'Seiten', forms(o.mode).map((k) => [k, FORM[k].name]))}<div class="runde"><div class="platz"><i style="background:${TEAM_CSS[0]}"></i><img src="${UI}wappen_${o.civ}.webp" alt=""><span><b>Ihr</b>${CIVS[o.civ].name}</span></div>${n.slice(1).map((t, i) => `<label class="platz"><i style="background:${TEAM_CSS[i + 1]}"></i>${o.foes[i] ? `<img src="${UI}wappen_${o.foes[i]}.webp" alt="">` : `<span class="bild">${ICON.pop}</span>`}<span><b>${t === 0 ? 'Verbündeter' : `Gegner${n.filter((q) => q).length > 1 ? ` ${n.slice(1, i + 2).filter((q) => q).length}` : ''}`}</b><select data-foe="${i}" aria-label="Volk von Spieler ${i + 2}"><option value="">Zufall</option>${Object.entries(CIVS).map(([k, c]) => `<option value="${k}" ${k === o.foes[i] ? 'selected' : ''}>${c.name}, ${TRAITS[k].name}</option>`).join('')}</select></span></label>`).join('')}</div>${sel('level', 'Stärke der KI', Object.entries(LEVELS).map(([k, l]) => [k, l.name]))}
  <details ${o.open ? 'open' : ''}><summary>Regeln der Partie</summary>${sel('treaty', 'Waffenstillstand', FRIEDEN.filter((v) => v || !m.rules.treaty).map((v) => [v, v ? `${v} Minuten` : 'Keiner']))}${m.rules.hill ? sel('hill', 'Haltezeit der Festung', mins([3, 5, 8, 10])) : ''}${m.rules.score ? sel('score', 'Punktziel', [2500, 5000, 8000, 12000].map((v) => [v, v.toLocaleString(sprache())])) : ''}
  ${sel('start', 'Vorräte', Object.entries(STARTS).map(([k, s]) => [k, s.name]))}${sel('startAge', 'Beginn', AGES.map((a, i) => [i, a.name]))}${sel('endAge', 'Letztes Zeitalter', AGES.map((a, i) => [i, a.name]).filter(([i]) => i >= +o.startAge))}
  ${sel('time', 'Zeitgrenze (meiste Punkte)', mins([0, 20, 30, 45, 60, 90]))}${o.mode === 'tycoon' || o.mode === 'diplomacy' ? '' : sel('mono', 'Sieg durch Handelsmonopol', [['true', 'Möglich'], ['false', 'Aus']])}${sel('handicap', 'Eure Sammelrate', [[0.8, '80 %'], [1, 'Normal'], [1.25, '125 %'], [1.5, '150 %']])}
  ${sel('siedler', 'Siedler', SIEDLER.map((v) => [v, v]))}${sel('truppen', 'Truppen', TRUPPEN.map((v) => [v, v || 'Keine']))}${sel('speed', 'Spieltempo', ein.TEMPO)}</details>
  <details class="land" ${o.landauf ? 'open' : ''}><summary>Karte, Tiere, Katastrophen</summary>${kartenfeld(vorschau(), ORTE.slice(0, vorschau().n).map((_, i) => ({ farbe: i === o.ort ? 0 : null, kurz: 'Ihr', ich: i === o.ort, frei: true, text: i === o.ort ? `Startpunkt ${i + 1}: Euer Platz` : `Startpunkt ${i + 1}: frei` })))}${sel('land', 'Landschaft', namen(LANDE))}<p>${LANDE[o.land].text}</p>${sel('groesse', 'Größe', namen(GROESSEN))}${seed()}${sel('hirsche', 'Hirsche', namen(HIRSCHE))}${sel('woelfe', 'Wölfe', namen(WOELFE))}<div class="haken">${Object.entries(KATASTROPHEN).map(([k, c]) => `<label><input type="checkbox" data-h="${k}" ${o[k] ? 'checked' : ''}><span>${c.name}</span></label>`).join('')}</div>${Object.keys(KATASTROPHEN).some((k) => o[k]) ? sel('haeufig', 'Häufigkeit', namen(HAEUFIG)) : ''}</details></section></div>`;
}
function sandbox(worlds) {
  const o = opt, d = SUBMODES[o.sub], auto = 'Automatisch';
  return `<div class="spalten zwei"><section><h3 class="ueb">Spielart</h3>${gemaelde(BILD.spielart[o.sub], d.name, d.text)}${karten(Object.entries(SUBMODES), 'sub', o.sub, BILD.spielart)}</section>
  <section class="paper blatt regelblatt"><h3>Eure Welt</h3><p>Jede Spielart ist nur ein Anfang: Alle Werkzeuge stehen immer bereit.</p>${sel('civ', 'Euer Volk', Object.entries(CIVS).map(([k, c]) => [k, c.name]))}${sel('sbSides', 'Völker', [[0, `${auto} (${d.n || 2})`], ...[1, 2, 3, 4].map((v) => [v, v])])}${sel('sbMap', 'Land', [['', auto], ['natur', 'Naturlandschaft'], ['plain', 'Ebene'], ['flat', 'Leeres Eiland']])}${sel('sbStart', 'Vorräte', [['', auto], ...Object.entries(STARTS).map(([k, s]) => [k, s.name])])}${sel('sbAge', 'Beginn', [[-1, auto], ...AGES.map((a, i) => [i, a.name])])}${sel('sbLevel', 'Stärke der KI', Object.entries(LEVELS).map(([k, l]) => [k, l.name]))}${seed()}
  <h3>Gespeicherte Welten</h3><div class="welten">${worlds.map((w) => `<button class="welt" data-world="${W.esc(w.name)}"><img src="${w.thumb?.startsWith('data:image/') ? W.esc(w.thumb) : bild(BILD.spielart[w.sub] || 'weite')}" alt=""><span><b translate="no">${W.esc(w.name)}</b>${SUBMODES[w.sub]?.name || ''}, ${new Date(w.at).toLocaleDateString(sprache())}</span></button>`).join('') || '<p>Noch keine. Speichert Eure Welt im Spiel im Feld „Welt“.</p>'}</div><button class="mini" id="imp">Weltdatei einlesen</button><p id="impmsg" role="status"></p></section></div>`;
}
function missions(g, cur) {
  const P = saves.progress(), L = list(g), d = SCENARIOS[cur], shut = (i) => g === 'kampagne' && i && !P[L[i - 1]];
  return `<div class="spalten zwei weit"><section class="paper blatt weg ${g}"><h3>${GROUPS[g].title}</h3><p>${GROUPS[g].text}</p><div class="etappen">${L.map((k, i) => { const s = SCENARIOS[k], p = P[k], z = shut(i); return `<button data-sc="${k}" aria-pressed="${k === cur}" ${z ? 'disabled' : ''}><i class="${s.medal && p ? 'med ' + p.medal : p ? 'siegel' : z ? 'zu' : ''}">${s.medal && p && p.medal !== 'none' ? '' : z ? ICON.lock : p ? '' : i + 1}</i><b>${s.name.replace(/^\d\. /, '')}</b><span>${z ? 'Verschlossen' : s.medal ? (p ? `Bestwert ${medalText(k, p.value)}` : 'Noch offen') : p ? 'Gewonnen' : s.date || 'Offen'}</span></button>`; }).join('')}</div></section>
  <section class="auftrag">${gemaelde(BILD.mission[cur], d.name.replace(/^\d\. /, ''), d.date || GROUPS[g].title)}<div class="paper blatt brief"><p>${d.brief}</p>${d.tip ? `<p>${d.tip}</p>` : ''}<ul>${d.goals.filter((q) => !q.from).map((q) => `<li class="${q.opt ? 'neben' : ''}">${q.opt ? '<em>Nebenziel</em> ' : ''}${q.text}</li>`).join('')}</ul>${d.medal ? `<div class="stufen">${[['gold', 'Gold'], ['silver', 'Silber'], ['bronze', 'Bronze']].map(([k, n]) => `<span><i class="med ${k}"></i>${n}<b>${medalText(cur, d.medal[k])}</b></span>`).join('')}</div>` : ''}${d.note ? `<p><small>${d.note}</small></p>` : ''}</div></section></div>`;
}
const SEITEN = { gefecht: ['Gefecht', 'gefecht', 'Partie beginnen'], mehrspieler: ['Mehrspieler', 'pact'], kampagne: ['Kampagne', 'kampagne', 'Mission beginnen'], historisch: ['Schlachten', 'schlacht', 'Schlacht beginnen'], uebung: ['Übungen', 'uebung', 'Übung beginnen'], sandbox: ['Sandbox', 'sandbox', 'Welt betreten'], laden: ['Spielstand laden', 'laden'], einstellungen: ['Einstellungen', 'einstellungen'] };
const UNTER = { gefecht: 'Freie Partie mit eigenen Regeln', mehrspieler: 'Mit Freunden über einen Code', kampagne: 'Die Kolonie am Strom', historisch: 'Breitenfeld, Wien, Yorktown', uebung: 'Kurze Aufgaben mit Medaillen', sandbox: 'Eine Welt nach Euren Gesetzen', laden: 'Gesicherte Partien', einstellungen: 'Klang, Bild, Tasten' };

/** umwelt: { music, sound, view: () => View } */
export function show(ui, play, tab, umwelt) {
  let seite = tab || '', cur = null, worlds = [], alt = null, ac = new AbortController(); if (tab) opt.tab = tab; const $ = (q) => ui.querySelector(q), store = () => saves.settings(opt), raus = (w) => { ac.abort(); play(w); };
  const letzter = () => ['auto', 'sandbox', ...saves.SLOTS].map(saves.info).filter(Boolean).sort((a, b) => b.at - a.at)[0];
  const gehe = (s) => { umwelt.sound.play('ui_paper'); if (s && SEITEN[s][2]) { opt.tab = s; store(); } const von = seite; if (von === 'mehrspieler') umwelt.verlasse(); seite = s; draw(s ? '#zurueck' : `[data-seite=${von}]`); };
  const titel = () => { const l = letzter(); return `<div id="menu" class="titel"><img class="logo" src="${UI}titel.webp" alt="Age of Lands"><nav class="tafeln on" aria-label="Hauptmenü">${l ? `<button class="tafel erste" id="cont"><span class="bild">${ICON.fortsetzen}</span><b>Fortsetzen</b><small>${l.title}</small></button>` : ''}${Object.entries(SEITEN).map(([k, [n, i]]) => `<button class="tafel" data-seite="${k}" ${k === 'laden' && !l ? 'disabled' : ''}><span class="bild">${ICON[i]}</span><b>${n}</b><small>${k === 'laden' && !l ? 'Noch keine Partie gesichert' : UNTER[k]}</small></button>`).join('')}</nav><div class="ecke"><img class="fahne" src="${UI}banner_${opt.civ}.webp" alt="" aria-hidden="true">${app() ? `<div class="programm on">${app().neu() ? `<button class="btn" id="neustart">Neue Fassung einspielen</button>` : ''}<button class="btn alt" id="beenden">Spiel beenden</button><small translate="no">${app().fassung}</small></div>` : ''}</div><section class="namenfeld paper on"><label><span>Euer Name</span><input type="text" id="spieler" maxlength="20" autocomplete="nickname" value="${sauber(mehr.lies())}" placeholder="Name im Spiel"></label><label><span>Sprache</span>${auswahl()}</label></section></div>`; };
  const blatt = () => {
    const g = GROUPS[seite], [n, i, los] = SEITEN[seite]; if (g) { const L = list(seite), P = saves.progress(); if (!L.includes(cur)) cur = L.find((k) => !P[k]) || L[0]; }
    return `<div id="menu" class="offen"><div class="tisch on ${los ? '' : 'klein'}" role="region" aria-label="${n}"><header><button class="btn alt" id="zurueck">Zurück</button><h2><span class="bild">${ICON[i]}</span>${n}</h2>${los ? `<button class="btn" id="play">${los}</button>` : '<span></span>'}</header><div class="in">${g ? missions(seite, cur) : seite === 'sandbox' ? sandbox(worlds) : seite === 'mehrspieler' ? '' : seite === 'gefecht' ? skirmish() : seite === 'laden' ? saves.list(false) : ein.html(umwelt) + ein.tasten()}</div></div></div>`;
  };
  const draw = (focus) => {
    const oben = [...ui.querySelectorAll('.tisch .in, .tisch .regelblatt, .bildwahl, .weg, .auftrag')].map((e) => e.scrollTop), gleich = alt === seite; ui.innerHTML = seite ? blatt() : titel(); if (gleich) { $('#menu').classList.add('ruhig'); [...ui.querySelectorAll('.tisch .in, .tisch .regelblatt, .bildwahl, .weg, .auftrag')].forEach((e, i) => (e.scrollTop = oben[i] || 0)); } alt = seite;
    if (focus) $(focus)?.focus({ preventScroll: true }); const each = (q, f) => ui.querySelectorAll(q).forEach(f), go = (f, sel2) => () => { f(); store(); draw(sel2); };
    if ($('#beenden')) $('#beenden').onclick = () => app().beenden(); if ($('#neustart')) $('#neustart').onclick = () => app().neustart(); app()?.beiNeu(() => { if (!seite && $('#menu')) draw(); });
    if ($('#spieler')) $('#spieler').oninput = (e) => mehr.merke(sauber(e.target.value)); each('[data-seite]', (b) => (b.onclick = () => gehe(b.dataset.seite))); if ($('#cont')) $('#cont').onclick = () => raus(saves.read(letzter().slot)); if ($('#zurueck')) $('#zurueck').onclick = () => gehe('');
    each('[data-civ]', (b) => (b.onclick = go(() => { opt.civ = b.dataset.civ; }, `[data-civ=${b.dataset.civ}]`)));
    each('[data-mode]', (b) => (b.onclick = go(() => { opt.mode = b.dataset.mode; Object.assign(opt, defaults(opt.mode)); if (!forms(opt.mode).includes(opt.form)) opt.form = forms(opt.mode)[0]; }, `[data-mode=${b.dataset.mode}]`)));
    each('[data-sub]', (b) => (b.onclick = go(() => { opt.sub = b.dataset.sub; }, `[data-sub=${b.dataset.sub}]`))); each('[data-world]', (b) => (b.onclick = async () => { const w = await W.get(b.dataset.world); if (w) raus(w); }));
    if ($('#imp')) $('#imp').onclick = async () => { try { const d = await W.pick(); if (d?.world) raus(d.world); else if (d) $('#impmsg').textContent = 'Das ist nur eine Karte. Betretet eine Welt und lest sie dort im Feld „Welt“ ein.'; } catch (e) { $('#impmsg').textContent = e.message; } };
    each('[data-sc]', (b) => { b.onclick = go(() => { cur = b.dataset.sc; }, `[data-sc=${b.dataset.sc}]`); });
    each('[data-foe]', (e) => (e.onchange = go(() => { opt.foes[+e.dataset.foe] = e.value; }, `[data-foe="${e.dataset.foe}"]`)));
    each('[data-o]', (e) => (e.onchange = go(() => { const k = e.dataset.o; opt[k] = k === 'seed' ? Math.min(99999, Math.max(1, e.value | 0)) : k === 'mono' ? e.value === 'true' : ['form', 'level', 'start', 'civ', 'sbMap', 'sbStart', 'sbLevel', 'land', 'groesse', 'hirsche', 'woelfe', 'haeufig'].includes(k) ? e.value : +e.value; if (opt.endAge < opt.startAge) opt.endAge = opt.startAge; }, `[data-o=${e.dataset.o}]`)));
    if ($('#wuerfel')) $('#wuerfel').onclick = go(() => { opt.seed = 1 + Math.floor(Math.random() * 99998); }, '#wuerfel');
    each('[data-h]', (e) => (e.onchange = go(() => { opt[e.dataset.h] = e.checked; }, `[data-h=${e.dataset.h}]`))); each('[data-ort]', (b) => (b.onclick = go(() => { opt.ort = +b.dataset.ort; }, `[data-ort="${b.dataset.ort}"]`))); if (seite === 'gefecht') male(ui, vorschau());
    each('details', (det) => (det.ontoggle = () => { opt[det.classList.contains('land') ? 'landauf' : 'open'] = det.open; store(); })); if (seite === 'einstellungen') ein.binde($('.tisch .in'), umwelt); if (seite === 'mehrspieler') mehr.binde($('.tisch .in'), umwelt); if (seite === 'laden') $('.slots').onclick = (e) => { const k = e.target.closest('.slot')?.dataset.slot; if (k) raus(saves.read(k)); };
    if ($('#play')) $('#play').onclick = () => raus(GROUPS[seite] ? { scenario: cur } : seite === 'sandbox' ? { opts: sandboxOptions({ sub: opt.sub, civ: opt.civ, sides: opt.sbSides, map: opt.sbMap, seed: opt.seed, start: opt.sbStart, age: opt.sbAge, level: opt.sbLevel }) } : { opts: build(), speed: opt.speed });
  };
  addEventListener('keydown', (e) => { if (!$('#menu')) return ac.abort(); if (e.key === 'Escape' && seite && !(seite === 'mehrspieler' && umwelt.netz()?.raum)) return gehe(''); if (!seite && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const L = [...ui.querySelectorAll('.tafel:not(:disabled)')], i = L.indexOf(document.activeElement); L[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + L.length) % L.length]?.focus(); } }, { signal: ac.signal });
  draw(); W.list().then((l) => { worlds = l; if (seite === 'sandbox' && $('#menu')) draw(); }).catch(() => {});
}
