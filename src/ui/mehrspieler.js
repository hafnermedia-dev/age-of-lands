// Menüseite „Mehrspieler“: Raum eröffnen oder betreten, Plätze und Regeln festlegen, Einladung verschicken, plaudern.
import { CIVS, LEVELS, AGES } from '../sim/data.js';
import { MODES, STARTS } from '../sim/modes.js';
import { FARBEN, FARBNAMEN } from '../render/shared.js';
import { TEMPO, PLAETZE, CODE, code, sauber } from '../net/regeln.js';
import { LANDE, GROESSEN, HIRSCHE, WOELFE, KATASTROPHEN, HAEUFIG, SIEDLER, TRUPPEN, FRIEDEN } from '../sim/karten.js';
import { server, Netz, app } from '../net/netz.js';
import { kartenfeld, male } from './kartenbild.js';
import { ICON, UI, BILD, bild } from './icons.js';
import { auswahl, sprache } from '../sprache/sprache.js';

const NAME = 'age-of-lands:name'; export const lies = () => { try { return localStorage.getItem(NAME) || ''; } catch { return ''; } }; export const merke = (n) => { try { localStorage.setItem(NAME, n); } catch { /* privates Fenster */ } };
const wunsch = () => code(new URLSearchParams(location.search).get('raum') || '');
export const gerufen = () => { const q = new URLSearchParams(location.search); return q.has('raum') || q.has('mehrspieler') || !!Netz.gemerkt(); };
let text = '', neu = null, info; // info: undefined = wird gesucht, null = kein Mitspiel-Server
export function meldung(t) { text = t; neu?.(); }
const wahl = (d, items, v, an = true) => `<select ${d} ${an ? '' : 'disabled'}>${items.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
const VOELKER = Object.entries(CIVS).map(([k, c]) => [k, c.name]), TEAMS = Array.from({ length: PLAETZE }, (_, i) => [i, `Team ${i + 1}`]);

export function binde(el, umwelt) {
  const N = () => { const n = umwelt.netz(); return n && !n.zu ? n : null; }, $ = (q) => el.querySelector(q), da = () => el.isConnected; let html = '', wartet = false, uhr = 0, amtlich = app()?.stand?.() || '';
  const heim = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), link = (c) => `${heim() ? info?.link : location.origin}/?raum=${c}`;
  const melde = () => (text ? `<p class="meld" role="alert">${text}</p>` : '');
  const ohne = () => `<div class="mehr allein"><section class="paper blatt"><h3>Mit Freunden spielen</h3><p>Dafür muss das Spiel über den Mitspiel-Server laufen. Er gehört dazu und startet mit einem Doppelklick:</p><ol><li>Im Spielordner <b>Mitspielen.bat</b> öffnen.</li><li>Warten, bis im Fenster der Link für Eure Freunde steht.</li><li>Im Spiel, das sich dann öffnet, hier einen Raum eröffnen.</li></ol></section></div>`;
  const tor = () => { const w = wunsch(), A = app(); return `<div class="mehr allein"><section class="paper blatt"><h3>${w ? 'Ihr seid eingeladen' : 'Mit Freunden spielen'}</h3>${melde()}<label class="feld"><span>Euer Name</span><input type="text" id="mname" maxlength="20" autocomplete="nickname" value="${sauber(lies())}" placeholder="Name im Spiel"></label><label class="feld"><span>Sprache</span>${auswahl()}</label>
    <div class="wege"><div><h4>Selbst hosten</h4><p>${A ? 'Die Partie läuft auf Eurem Rechner. Ihr bekommt einen Code für Eure Freunde.' : 'Ihr bekommt einen Raum und einen Link für Eure Freunde.'}</p><button class="btn" id="mneu" ${wartet ? 'disabled' : ''}>Neuen Raum eröffnen</button></div><div><h4>Beitreten</h4><label class="feld"><span>Einladungscode</span><input type="text" id="mcode" maxlength="${CODE}" autocomplete="off" spellcheck="false" value="${w}" placeholder="5 Zeichen"></label><button class="btn alt" id="mrein" ${wartet ? 'disabled' : ''}>Raum betreten</button></div></div>${wartet ? '<p role="status">Die Verbindung wird aufgebaut …</p>' : ''}<p>Bis zu ${PLAETZE} Spieler in einer Partie. Freie Plätze kann die KI übernehmen.</p></section></div>`; };
  const wahlOrt = (R, p, i, darf) => wahl(`data-start="${i}" aria-label="Startpunkt"`, [['', 'Start: Zufall'], ...R.plaetze.map((_, k) => k).filter((k) => k === p.ort || !R.plaetze.some((q) => q.ort === k)).map((k) => [k, `Startpunkt ${k + 1}`])], p.ort ?? '', darf);
  const platz = (R, p, i) => {
    const ich = i === R.ich, wirt = R.ich === R.wirt && !R.laeuft, voll = p.art === 'mensch' || p.art === 'ki', darf = !R.laeuft && (ich || (wirt && p.art === 'ki'));
    const art = p.art === 'mensch' ? `<b translate="no">${p.name}</b><small>${ich ? 'Ihr' : ''}${ich && i === R.wirt ? ', ' : ''}${i === R.wirt ? 'Gastgeber' : ich ? '' : p.da ? 'Beigetreten' : 'Nicht verbunden'}</small>${p.ort === null ? '' : `<small> · </small><small>Startpunkt ${p.ort + 1}</small>`}` : wirt ? wahl(`data-art="${i}" aria-label="Platz ${i + 1}"`, [['offen', 'Frei'], ['ki', 'KI'], ['zu', 'Geschlossen']], p.art) : `<b>${{ offen: 'Frei', ki: 'KI', zu: 'Geschlossen' }[p.art]}</b>`;
    return `<div class="sitz ${voll ? '' : 'leer'}"><i style="background:${voll ? FARBEN[p.farbe] : '#0000'}" ${voll ? `title="${FARBNAMEN[p.farbe]}"` : ''}></i>${voll ? `<img src="${UI}wappen_${p.civ}.webp" alt="">` : `<span class="bild">${ICON[p.art === 'zu' ? 'lock' : 'pop']}</span>`}<span class="wer">${art}</span>${voll ? `<span class="wahlen">${wahl(`data-volk="${i}" aria-label="Volk"`, VOELKER, p.civ, darf)}${wahl(`data-team="${i}" aria-label="Team"`, TEAMS, p.team, darf)}${p.art === 'ki' && darf ? wahlOrt(R, p, i, darf) : ''}</span>` : ''}${wirt && p.art === 'mensch' && !ich ? `<button class="mini" data-raus="${i}">Entfernen</button>` : ''}</div>`;
  };
  const STAND = { warten: 'Der Code wird freigeschaltet …', offen: 'Freunde können jetzt beitreten.', fehler: 'Der Code ist gerade nicht erreichbar. Neuer Versuch …' };
  const einladung = (n, R) => {
    if (app()) return `<div class="codefeld"><span>Einladungscode</span><output id="mzahl" translate="no">${R.code}</output><button class="mini" id="mkopie">Kopieren</button>${n.fern ? '' : `<small class="${amtlich}" role="status">${STAND[amtlich] || STAND.warten}</small>`}</div>`;
    const L = link(R.code); return heim() && !info?.link ? '<p>Der Cloudflare-Link ist noch nicht da. Sobald er im Serverfenster steht, erscheint er auch hier.</p>' : `<div class="link"><input type="text" id="mlink" readonly value="${L}" aria-label="Einladungslink"><button class="mini" id="mkopie">Kopieren</button></div>`;
  };
  const raum = (n) => {
    const R = n.raum, r = R.r, wirt = R.ich === R.wirt, frei = wirt && !R.laeuft, m = MODES[r.mode], feld = (k, t, items) => `<label class="feld"><span>${t}</span>${wahl(`data-regel="${k}"`, items, r[k], frei)}</label>`, namen = (L) => Object.entries(L).map(([k, l]) => [k, l.name]), zahl = (L, null_) => L.map((v) => [v, v || null_]);
    const punkte = R.plaetze.map((_, i) => { const p = R.plaetze.find((q) => q.ort === i), ich = p && p === R.plaetze[R.ich], name = p && (p.art === 'ki' ? 'KI' : p.name); return p ? { farbe: p.farbe, kurz: [...name].slice(0, 2).join(''), ich, frei: ich && !R.laeuft, text: ich ? `Startpunkt ${i + 1}: Euer Platz` : `Startpunkt ${i + 1}: ${name}` } : { frei: !R.laeuft, text: `Startpunkt ${i + 1}: frei` }; });
    return `<div class="mehr spalten drei lobby"><section class="paper blatt regelblatt"><h3>Spieler</h3>${melde()}${einladung(n, R)}<div class="sitze">${R.plaetze.map((p, i) => platz(R, p, i)).join('')}</div>
      <div class="row">${R.laeuft ? (wirt ? '<button class="btn" id="mlobby">Neue Partie vorbereiten</button>' : '<p>Der Gastgeber bereitet die nächste Partie vor.</p>') : wirt ? `<button class="btn" id="mlos" ${R.hindernis ? 'disabled' : ''}>Partie beginnen</button><p>${R.hindernis}</p>` : '<p>Der Gastgeber beginnt die Partie.</p>'}</div>
      <h3>Gespräch</h3><div class="chat" id="mchat" aria-live="polite"></div><form id="msag"><input type="text" id="mtext" maxlength="160" autocomplete="off" placeholder="Nachricht, senden mit Enter" aria-label="Nachricht"></form></section>
      <section class="paper blatt regelblatt"><h3>Karte</h3>${kartenfeld(r, punkte)}<p>Klickt auf einen freien Startpunkt. Wer keinen wählt, startet an einem zufälligen freien Punkt.</p>${feld('land', 'Landschaft', namen(LANDE))}<p>${LANDE[r.land].text}</p>${feld('groesse', 'Größe', namen(GROESSEN))}<label class="feld"><span>Kartennummer</span><span class="zahl"><input type="number" min="1" max="99999" data-regel="seed" value="${r.seed}" ${frei ? '' : 'disabled'}>${frei ? '<button type="button" class="mini" id="mwurf">Würfeln</button>' : ''}</span></label></section>
      <section class="paper blatt regelblatt"><h3>Regeln</h3>${wirt ? '' : '<p>Die Regeln bestimmt der Gastgeber.</p>'}${feld('mode', 'Spielmodus', Object.entries(MODES).filter(([, c]) => !c.hide).map(([k, c]) => [k, c.name]))}<p>${m.text}</p>${feld('level', 'Stärke der KI', namen(LEVELS))}${feld('tempo', 'Spieltempo', TEMPO.map((t) => [t, `${t.toLocaleString('de')}fach`]))}
      <h3>Tiere</h3>${feld('hirsche', 'Hirsche', namen(HIRSCHE))}${feld('woelfe', 'Wölfe', namen(WOELFE))}
      <h3>Katastrophen</h3><div class="haken">${Object.entries(KATASTROPHEN).map(([k, c]) => `<label><input type="checkbox" data-regel="${k}" ${r[k] ? 'checked' : ''} ${frei ? '' : 'disabled'}><span>${c.name}</span></label>`).join('')}</div>${Object.keys(KATASTROPHEN).some((k) => r[k]) ? feld('haeufig', 'Häufigkeit', namen(HAEUFIG)) : ''}
      <h3>Start</h3>${feld('start', 'Vorräte', namen(STARTS))}${feld('startAge', 'Beginn', AGES.map((a, i) => [i, a.name]))}${feld('siedler', 'Siedler', SIEDLER.map((v) => [v, v]))}${feld('truppen', 'Truppen', zahl(TRUPPEN, 'Keine'))}${feld('frieden', 'Waffenstillstand', FRIEDEN.filter((v) => v || r.mode !== 'treaty').map((v) => [v, v ? `${v} Minuten` : 'Keiner']))}${R.plaetze.filter((p) => p.art === 'mensch' || p.art === 'ki').length > 2 && r.mode !== 'diplomacy' ? feld('buendnis', 'Bündnisse im Spiel', [['true', 'Erlaubt'], ['false', 'Aus']]) + (r.buendnis ? '<p>Gilt, wenn jeder in einem eigenen Team beginnt.</p>' : '') : ''}</section></div>`;
  };
  function gespraech(n) { const c = $('#mchat'); if (!c) return; c.replaceChildren(...(n.verlauf || []).filter((m) => !m.bund).map((m) => { const p = document.createElement('p'); p.translate = false; const b = document.createElement('b'); b.textContent = m.von + ': '; p.append(b, m.text); return p; })); c.scrollTop = 1e6; }
  function zeichne() {
    if (!da()) { clearInterval(uhr); if (neu === zeichne) neu = null; return; } const n = N(), h = info === undefined ? '<div class="mehr allein"><section class="paper blatt"><p>Der Mitspiel-Server wird gesucht …</p></section></div>' : info === null ? ohne() : n?.raum ? raum(n) : tor();
    if (h === html) return; html = h; const roh = n?.raum?.r; const a = document.activeElement, q = !el.contains(a) ? '' : a.id ? '#' + a.id : [...a.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}="${x.value}"]`)[0], alt = {}; for (const i of el.querySelectorAll('#mname,#mcode,#mtext')) alt[i.id] = i.value; const oben = [...el.querySelectorAll('.regelblatt')].map((e) => e.scrollTop);
    el.innerHTML = h; for (const k in alt) if ($('#' + k)) $('#' + k).value = alt[k]; [...el.querySelectorAll('.regelblatt')].forEach((e, i) => (e.scrollTop = oben[i] || 0)); if (q) $(q)?.focus({ preventScroll: true }); if (n) gespraech(n); if (roh) male(el, roh);
  }
  const haenge = (n) => { n.zeige = (t) => { wartet = !!(n && !n.raum && !n.zu); text = t || ''; zeichne(); }; n.chat = () => { umwelt.sound.play('ui_quill'); gespraech(n); }; };
  const trete = (h) => { const name = sauber($('#mname')?.value ?? lies()); if (name) merke(name); text = ''; wartet = true; haenge(umwelt.trete({ name, ...h })); zeichne(); };
  const rein = () => { const c = code($('#mcode').value); if (c.length < CODE) { text = 'Der Einladungscode hat fünf Zeichen. Ihr bekommt ihn vom Gastgeber.'; return zeichne(); } trete({ raum: c, fern: !!app() }); };
  el.onclick = async (e) => {
    const b = e.target.closest('button'), n = N(); if (!b) return; if (b.id === 'mrein') rein(); if (b.id === 'mneu') trete({ neu: true }); if (!n) return;
    if (b.id === 'mlos') n.sende({ t: 'los' }); if (b.id === 'mlobby') n.sende({ t: 'lobby' }); if (b.dataset.raus) n.sende({ t: 'platz', i: +b.dataset.raus, art: 'raus' });
    if (b.id === 'mwurf') n.sende({ t: 'regeln', r: { seed: 1 + Math.floor(Math.random() * 99998) } }); if (b.dataset.ort) n.sende({ t: 'ich', ort: n.raum.plaetze[n.raum.ich].ort === +b.dataset.ort ? null : +b.dataset.ort });
    if (b.id === 'mkopie') { const i = $('#mlink'); try { await navigator.clipboard.writeText(i ? i.value : n.raum.code); } catch { if (i) i.select(); else getSelection().selectAllChildren($('#mzahl')); document.execCommand('copy'); } b.textContent = 'Kopiert'; setTimeout(() => (b.textContent = 'Kopieren'), 1500); }
  };
  el.onchange = (e) => { const d = e.target.dataset, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value, n = N(); if (!n?.raum) return; const ich = n.raum.ich, s = (i, o) => n.sende(+i === ich ? { t: 'ich', ...o } : { t: 'platz', i: +i, art: 'ki', ...o }); if (d.art) n.sende({ t: 'platz', i: +d.art, art: v }); if (d.volk) s(d.volk, { civ: v }); if (d.team) s(d.team, { team: +v }); if (d.start) s(d.start, { ort: v === '' ? null : +v }); if (d.regel) n.sende({ t: 'regeln', r: { [d.regel]: v } }); };
  el.onkeydown = (e) => { if (e.key === 'Enter' && ['mname', 'mcode'].includes(e.target.id)) { e.preventDefault(); $('#mcode').value ? rein() : $('#mcode').focus(); } };
  el.onsubmit = (e) => { e.preventDefault(); const i = $('#mtext'); if (i.value.trim()) N()?.sende({ t: 'chat', text: i.value }); i.value = ''; };
  neu = zeichne; if (N()) haenge(N()); app()?.beiStatus((s) => { amtlich = s; if (da()) zeichne(); }); zeichne();
  const frage = async () => { if (!da()) return clearInterval(uhr); const war = info; info = await server(); if (!da()) return; if (war === undefined || !war !== !info || war?.link !== info?.link) zeichne(); };
  frage().then(() => { const g = Netz.gemerkt(); if (info && da() && !N() && g && (!wunsch() || wunsch() === g.code)) trete({ raum: g.code, token: g.token, fern: !!g.fern }); }); uhr = setInterval(frage, 5000);
}
