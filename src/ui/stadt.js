// Bauverzeichnis und Wirtschaftsübersicht. Alles kommt aus dem Register in src/sim/bau.js.
import { RES, RES_NAME, AGES, UNITS, TECHS, BUILDINGS, BUILD_ORDER } from '../sim/data.js';
import { NEU, WAREN, WARE, KATEGORIEN, STUFEN } from '../sim/bau.js';
import { vorrat, preisVon, naechste, ausbauGrund, stufe, baubar, hatWaren } from '../sim/wirtschaft.js';
import { sprache } from '../sprache/sprache.js';
import { ICON } from './icons.js';
import { SCHICHTEN, dingName, liste as bedarfe } from '../sim/schichten.js';
import { aktiv, rang, wohnraum, RATIONEN, bedarf } from '../sim/buerger.js';
import { LAST, VORRANG, bilanz, regel } from '../sim/arbeit.js';
import { Einwohner } from './einwohner.js';
import { Routen } from './routen.js';
import { WEGE, bau } from './versorgung.js';
import { DIENST, ANBIETER, plaetze, zaehltWeg } from '../sim/dienst.js';
import { SCHOEN, schmutz, hausWert, zaehltReiz } from '../sim/reiz.js';
import { FRUCHT, fruechte, TOT, GEHACKT, WAECHST, REIF } from '../sim/feld.js';

const bildFrucht = (k) => `${import.meta.env?.BASE_URL ?? '/'}assets/icons/fruechte/${k}.webp`;

const LIEB = 'age-of-lands:favoriten', GRUND = ['house', 'market', 'lumber', 'farm', 'well', 'depot', 'barracks', 'stable', 'tower', 'mill', 'wall', 'post', 'weg1'], ALLES = [...BUILD_ORDER, ...Object.keys(WEGE)];
const WEG = Object.fromEntries(WARE.map((g) => [g, Object.keys(NEU).filter((k) => NEU[k].aus?.[g])])), ZIEL = Object.fromEntries(WARE.map((g) => [g, Object.keys(NEU).filter((k) => NEU[k].ein?.[g])]));
export const wname = (g) => WAREN[g]?.name || RES_NAME[g];
const liste = (o, n = 1) => Object.entries(o || {}).map(([g, k]) => `<span class="wa">${RES.includes(g) ? ICON[g] : `<i class="w w-${g}"></i>`}<b class="num">${(Math.round(k * n * 10) / 10).toLocaleString(sprache())}</b> <span>${wname(g)}</span></span>`).join('');
/** Warum ein Betrieb steht oder langsam läuft */
export const NOT = { brand: 'Es brennt! Siedler können beim Löschen helfen.', flut: 'Das Hochwasser hält den Betrieb an.', arbeiter: 'Es fehlen Arbeiter.', rohstoff: 'Rohstoffe fehlen.', strom: 'Zu wenig Strom.', wasser: 'Zu wenig Wasser.', voll: 'Das Lager ist voll.', pause: 'Angehalten.', umbau: 'Wird umgebaut.', streik: 'Die Belegschaft streikt.' };

/** Kette vom ersten Rohstoff bis zum Abnehmer, immer über den einfachsten Betrieb */
export function kette(type) {
  const vor = [], nach = [], gesehen = new Set([type]); let k = type;
  for (let g; (g = Object.keys(NEU[k]?.ein || {})[0]) && vor.length < 6; ) { const e = WEG[g]?.find((q) => !gesehen.has(q)); vor.unshift([e, g]); if (!e) break; gesehen.add(e); k = e; }
  k = type; for (let g; (g = Object.keys(NEU[k]?.aus || {})[0]) && nach.length < 6; ) { const e = WAREN[g].bedarf ? null : ZIEL[g].find((q) => !gesehen.has(q)); nach.push([g, e]); if (!e) break; gesehen.add(e); k = e; }
  return { vor, nach };
}

export class Stadt {
  constructor(game) {
    this.g = game; this.kat = 'alle'; this.such = ''; this.neu = new Set(); this.wahl = null; let l = null; try { l = JSON.parse(localStorage.getItem(LIEB)); } catch { /* Speicher gesperrt */ } this.lieb = new Set(Array.isArray(l) ? l.filter(bau) : GRUND);
    for (const id of ['bau', 'wirt']) { const d = document.createElement('div'); d.id = id; d.className = 'paper on'; d.hidden = true; game.root.querySelector('#hud').before(d); this[id] = d; }
    this.bau.addEventListener('click', (e) => this.klick(e)); this.bau.addEventListener('input', (e) => { if (e.target.matches('input')) { this.such = e.target.value.trim().toLowerCase(); this.karten(); } });
    this.bau.addEventListener('pointerover', (e) => { const t = e.target.closest('[data-t]')?.dataset.t; if (t && t !== this.wahl) { this.wahl = t; this.neu.delete(t); this.info(); } });
    this.wirt.addEventListener('pointerdown', () => { this.druck = true; }); addEventListener('pointerup', () => { this.druck = false; }); // nicht unter dem Finger neu zeichnen
    this.wirt.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ware) { this.offen = this.offen === b.dataset.ware ? null : b.dataset.ware; game.sound.play('click'); this.sig = null; return this.takt(); }
      if (b.dataset.regel) { const [w, k, n] = b.dataset.regel.split('|'), r = regel(game.p, w); if (game.cmd({ c: 'regel', g: w, k, v: n ? Math.max(0, r[k] + +n) : !r[k] })) game.sound.play('click'); this.sig = null; return setTimeout(() => this.takt(), 60); }
      if (b.dataset.zu) return this.wirtschaft(false); if (b.dataset.blatt) { game.sound.play('click'); return this.blaettere(b.dataset.blatt); } if (b.dataset.ort) { const o = game.sim.get(+b.dataset.ort); if (o) { game.select([o.id]); game.view.focus(o.x, o.z); } return; } if (b.dataset.g && game.cmd({ c: 'ware', g: b.dataset.g, n: 10, buy: b.dataset.k === '1' })) { game.sound.play('coins'); this.sig = null; } });
  }
  zeitalter(a) { for (const t in NEU) if (NEU[t].age === a) this.neu.add(t); this.grund = null; if (!this.bau.hidden) this.auf(true); }
  /** Was ein neues Zeitalter bringt: Bilder der Gebäude und Einheiten, Zahl der Forschungen */
  freigabe(a) {
    const g = this.g, B = BUILD_ORDER.filter((t) => BUILDINGS[t].age === a), U = Object.keys(UNITS).filter((t) => UNITS[t].age === a && Object.values(BUILDINGS).some((b) => b.trains?.includes(t))), n = Object.values(TECHS).filter((t) => t.age === a).length;
    return `<div class="frei">${[...B.map((t) => [t, BUILDINGS[t].name]), ...U.map((t) => [t, UNITS[t].name])].map(([t, q], i) => `<img src="${g.pics[t]}" alt="${q}" title="${q}" style="animation-delay:${(0.7 + i * 0.09).toFixed(2)}s">`).join('')}</div><p>${B.length} neue Gebäude, ${U.length} neue Einheiten, ${n} neue Forschungen</p>`;
  }
  /** Belegung der Schnellwahl: Lieblinge, höchstens 13 */
  schnell() { return ALLES.filter((t) => this.lieb.has(t)).slice(0, 13); }
  // ---------- Bauverzeichnis ----------
  auf(an = this.bau.hidden) {
    this.bau.hidden = !an; if (!an) return; this.wirt.hidden = true; const L = ALLES.filter((t) => t !== 'gate'), n = (k) => L.filter((t) => bau(t).kat === k).length;
    this.bau.innerHTML = `<header><h2>Bauverzeichnis</h2><input type="search" placeholder="Gebäude suchen" aria-label="Gebäude suchen" value="${this.such.replace(/"/g, '')}"><button class="btn alt" data-zu="1">Schließen</button></header><nav>${[['alle', 'Alle Gebäude'], ['lieb', 'Lieblinge'], ['neu', 'Neu freigeschaltet'], ...Object.entries(KATEGORIEN).filter(([k]) => n(k))].map(([k, t]) => `<button class="mini ${this.kat === k ? 'act' : ''}" data-k="${k}"><span>${t}</span></button>`).join('')}</nav><div class="karten"></div><aside></aside>`; this.karten(); this.info();
  }
  karten() {
    const g = this.g, s = this.such, L = ALLES.filter((t) => (this.kat === 'alle' || (this.kat === 'lieb' ? this.lieb.has(t) : this.kat === 'neu' ? this.neu.has(t) : bau(t).kat === this.kat)) && (!s || (bau(t).name + ' ' + this.uebersetzt(t)).toLowerCase().includes(s))); let alt = -1;
    this.bau.querySelector('.karten').innerHTML = [...L].sort((a, b) => bau(a).age - bau(b).age).map((t) => { const d = bau(t), kopf = d.age !== alt ? `<h3>${AGES[(alt = d.age)].name}</h3>` : '', zu = !g.sim.aged(g.p, d.age) || (!WEGE[t] && !baubar(g.sim, g.p, t)); return `${kopf}<button data-t="${t}" class="${zu ? 'zu' : g.buildWhy(t) ? 'no' : ''}" aria-label="${d.name}"><img src="${g.pics[t]}" alt=""><b>${d.name}</b>${this.neu.has(t) ? '<em>Neu</em>' : ''}${this.lieb.has(t) ? '<u>★</u>' : ''}</button>`; }).join('') || '<p>Nichts gefunden.</p>';
  }
  uebersetzt(t) { return this.bau.querySelector(`[data-t="${t}"] b`)?.textContent || ''; }
  info() {
    const el = this.bau.querySelector('aside'), g = this.g, t = this.wahl; if (!el) return; if (!t) { el.innerHTML = '<p>Zeigt auf ein Gebäude, um Kosten, Arbeitsplätze und Warenwege zu sehen.</p>'; return; }
    const d = bau(t), c = WEGE[t] ? d.cost : g.sim.cost(g.p, t), why = g.buildWhy(t), k = NEU[t] ? kette(t) : null, S = STUFEN[t]?.filter(Boolean), min = d.t ? 60 / d.t : 0;
    const zeile = (a, b) => (b ? `<div class="z"><span>${a}</span><span>${b}</span></div>` : ''), pf = '<i class="pf">→</i>';
    el.innerHTML = `<img class="gross" src="${g.pics[t]}" alt=""><h2>${d.name}</h2><p>${d.desc}</p>${zeile(WEGE[t] ? 'Preis je Feld' : 'Kosten', liste({ ...c, ...d.waren }))}${Object.entries(DIENST[t] || {}).map(([k, [w, n]]) => zeile(dingName(k), `<b class="num">${n}</b> <span>Plätze</span> · <b class="num">${w}</b> <span>Felder weit</span>`)).join('')}${zeile('Schönheit', SCHOEN[t] && `<b class="num">+${SCHOEN[t][0]}</b> · <b class="num">${SCHOEN[t][1]}</b> <span>Felder weit</span>`)}${zeile('Rauch und Lärm', !WEGE[t] && schmutz(d) && `<b class="num">−${Math.round(schmutz(d)[0])}</b> · <b class="num">${schmutz(d)[1]}</b> <span>Felder weit</span>`)}${zeile('Arbeitsplätze', d.jobs)}${zeile('Verbraucht je Minute', d.ein && liste(d.ein, min))}${zeile('Liefert je Minute', d.aus && liste(d.aus, min))}${zeile('Wasser', d.wasser && `−${d.wasser}`)}${zeile('Strom', d.strom && `−${d.strom}`)}${zeile('Unterhalt je Minute', d.unterhalt && liste({ coin: d.unterhalt }))}${zeile('Benötigt', d.braucht && `<span>${BUILDINGS[d.braucht].name}</span>`)}${zeile('Höchstens', d.limit)}
      ${k && (k.vor.length || k.nach.length) ? `<h3>Warenweg</h3><div class="kette">${k.vor.map(([e, w]) => `${e ? `<span>${NEU[e].name}</span>${pf}` : ''}<span class="wa">${RES.includes(w) ? ICON[w] : `<i class="w w-${w}"></i>`}<span>${wname(w)}</span></span>${pf}`).join('')}<b>${d.name}</b>${k.nach.map(([w, e]) => `${pf}<span class="wa"><i class="w w-${w}"></i><span>${wname(w)}</span></span>${e ? `${pf}<span>${NEU[e].name}</span>` : WAREN[w].bedarf ? `${pf}<span>Einwohner</span>` : ''}`).join('')}</div>` : ''}
      ${S?.length > 1 ? `<h3>Ausbaustufen</h3><ol>${S.map((q) => `<li>${q.name}</li>`).join('')}</ol>` : ''}${why ? `<p class="why">${why}</p>` : ''}<div class="row"><button class="btn" data-bauen="${t}" ${why ? 'disabled' : ''}>Bauen</button><button class="mini" data-lieb="${t}">${this.lieb.has(t) ? 'Aus Lieblingen entfernen' : 'Zu Lieblingen'}</button></div>`;
  }
  klick(e) {
    const b = e.target.closest('button'), g = this.g; if (!b) return; const D = b.dataset; g.sound.play('click');
    if (D.zu) return this.auf(false); if (D.k) { this.kat = D.k; for (const q of this.bau.querySelectorAll('nav button')) q.classList.toggle('act', q === b); return this.karten(); }
    if (D.lieb) { this.lieb.has(D.lieb) ? this.lieb.delete(D.lieb) : this.lieb.add(D.lieb); try { localStorage.setItem(LIEB, JSON.stringify([...this.lieb])); } catch { /* gilt bis zum Neuladen */ } g.sig.cmd = null; this.karten(); return this.info(); }
    const t = D.bauen || D.t; if (!t) return; const why = g.buildWhy(t); this.wahl = t; this.info(); if (why) { g.sound.play('error'); return g.log(why, 1); } this.auf(false); g.setMode(WEGE[t] ? { t: 'strasse', type: t, art: WEGE[t].art } : { t: BUILDINGS[t].wall ? 'wall' : 'build', type: t });
  }
  // ---------- Übersicht ----------
  wirtschaft(an = this.wirt.hidden) {
    this.wirt.hidden = !an; this.sig = null; if (!an) return; this.bau.hidden = true; const mit = aktiv(this.g.sim); if (!mit && this.blatt !== 'routen') this.blatt = 'waren';
    if (!this.leute) { this.wirt.innerHTML = `<header><h2>Wirtschaft</h2><nav><button class="mini" data-blatt="leute">Einwohner</button><button class="mini" data-blatt="waren">Waren und Betriebe</button><button class="mini" data-blatt="routen">Handelsrouten</button></nav><button class="btn alt" data-zu="1">Schließen</button></header><div class="leuteblatt"></div><div class="warenblatt"></div><div class="routenblatt"></div>`; this.routen = new Routen(this.wirt.querySelector('.routenblatt'), this.g); this.leute = new Einwohner(this.wirt.querySelector('.leuteblatt'), this.g); }
    this.wirt.querySelector('[data-blatt=leute]').hidden = !mit; this.blaettere(this.blatt || 'leute');
  }
  blaettere(k) { this.blatt = k; for (const b of this.wirt.querySelectorAll('nav button')) b.classList.toggle('act', b.dataset.blatt === k); this.wirt.querySelector('.leuteblatt').hidden = k !== 'leute'; this.wirt.querySelector('.warenblatt').hidden = k !== 'waren'; this.wirt.querySelector('.routenblatt').hidden = k !== 'routen'; this.sig = null; this.takt(); }
  takt() {
    if (this.wirt.hidden) return; const g = this.g, p = g.p, w = p.w, s = g.sim, sek = (s.tick / 20) | 0; if (this.sig === sek || this.druck) return; this.sig = sek; if (this.blatt === 'leute') return this.leute.zeige(); if (this.blatt === 'routen') return this.routen.zeige(); const el = this.wirt.querySelector('.warenblatt'), stadt = aktiv(s) && w.stadt; const B = s.buildings.filter((b) => b.owner === p.id && b.done && b.def.jobs), markt = s.buildings.some((b) => b.owner === p.id && b.done && b.def.trade), pro = (x) => `${Math.round(x * 100)} %`;
    const da = WARE.filter((q) => w.lager[q] > 0 || w.gemacht[q] || (WAREN[q].bedarf && p.age >= WAREN[q].ab)), leute = B.reduce((n, b) => n + b.workers, 0), plaetze = B.reduce((n, b) => n + b.def.jobs, 0), fuhren = s.fuhren.filter((f) => f.p === p.id).length;
    const roll = this.wirt.querySelector('.rolle')?.scrollTop || 0, rollt = el.scrollTop, engpass = B.filter((b) => b.not && b.not !== 'umbau');
    el.innerHTML = `<div class="werte">${[['Zufriedenheit', stadt ? Math.round(stadt.zuf) : pro(w.zuf)], ['Arbeiter', `${leute} / ${plaetze}`], ['Fuhren', `${fuhren} / ${w.karren}`], ['Wasser', `${Math.round(w.wasser[0])} / ${Math.round(w.wasser[1])}`, w.wasser[0] > w.wasser[1]], ['Strom', `${Math.round(w.strom[0])} / ${Math.round(w.strom[1])}`, w.strom[0] > w.strom[1]], ['Lagerplatz je Ware', w.kap], [stadt ? 'Bank und Verwaltung' : 'Steuern je Minute', Math.round(w.steuer * p.pop)], ['Unterhalt je Minute', Math.round(w.unterhalt)]].map(([a, b, rot]) => `<div class="${rot ? 'rot' : ''}"><span>${a}</span><b class="num">${b}</b></div>`).join('')}</div>
      <div class="rolle"><table><tr><th>Ware</th><th>Lager</th><th>Erzeugt</th><th>Verbraucht</th><th>Bilanz</th><th>Preis</th><th>Versorgung</th><th>Handel</th></tr>${da.map((q) => { const v = w.lager[q] || 0, pr = preisVon(p, q); const [ein, aus] = bilanz(s, p, q).map(Math.round), plus = ein - aus; return `<tr class="${this.offen === q ? 'auf' : ''}"><td><button class="ware" data-ware="${q}" aria-expanded="${this.offen === q}"><i class="w w-${q}"></i> <span>${WAREN[q].name}</span></button></td><td class="num"><span class="mess"><i style="transform:scaleX(${Math.min(1, v / w.kap).toFixed(2)})"></i></span>${Math.floor(v)}</td><td class="num">${ein}</td><td class="num">${aus}</td><td class="num ${plus < 0 ? 'minus' : plus ? 'plus' : ''}">${plus > 0 ? '+' : plus < 0 ? '−' : ''}${Math.abs(plus)}</td><td class="num">${pr.toLocaleString(sprache(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td><td class="num">${WAREN[q].bedarf && p.age >= WAREN[q].ab ? pro(w.deckung[q] || 0) : ''}</td><td><button class="mini" data-g="${q}" data-k="1" title="Kaufen" aria-label="Kaufen" ${!markt || p.coin < Math.ceil(pr * 16) ? 'disabled' : ''}>+10</button><button class="mini" data-g="${q}" title="Verkaufen" aria-label="Verkaufen" ${!markt || v < 10 ? 'disabled' : ''}>−10</button></td></tr>${this.offen === q ? `<tr class="mehr"><td colspan="8">${this.ware(q, B, markt)}</td></tr>` : ''}`; }).join('')}</table><p class="fein">Erzeugt, verbraucht und Bilanz: gezählt in der letzten Minute.</p>
      <h3>Engpässe</h3>${engpass.length ? `<ul>${engpass.slice(0, 12).map((b) => `<li><button class="mini" data-ort="${b.id}">${stufe(b).name || b.def.name}</button> <span>${NOT[b.not]}</span>${b.not === 'rohstoff' ? ` <span class="wa"><i class="w w-${b.fehlt}"></i><span>${wname(b.fehlt)}</span></span>` : ''}</li>`).join('')}</ul>` : '<p>Alle Betriebe laufen.</p>'}</div>`; this.wirt.querySelector('.rolle').scrollTop = roll; el.scrollTop = rollt;
  }
  /** Aufgeklappte Ware: wer sie herstellt und braucht, wie gut es läuft, und die Vorgaben für das Lager */
  ware(q, B, markt) {
    const r = regel(this.g.p, q), zeile = (b) => `<li><button class="mini" data-ort="${b.id}">${stufe(b).name || b.def.name}</button> <b class="num">${Math.round((b.eff || 0) * 100)} %</b>${b.not && b.not !== 'umbau' ? ` <span>${NOT[b.not]}</span>${b.not === 'rohstoff' ? ` <i class="w w-${b.fehlt}" title="${wname(b.fehlt)}"></i>` : ''}` : ''}</li>`;
    const teil = (t, L, X) => `<div><h4>${t}</h4>${L.length ? `<ul>${L.slice(0, 6).map(zeile).join('')}</ul>` : `<p>${X.length ? X.slice(0, 2).map((k) => `<span>${NEU[k].name}</span>`).join(', ') : ''}${X.length ? ' ' : ''}<span>Keiner gebaut.</span></p>`}</div>`;
    const grenze = (t, k) => `<div class="z"><span>${t}</span><span class="stell"><button class="mini" data-regel="${q}|${k}|-10" aria-label="${t}: weniger" ${r[k] ? '' : 'disabled'}>−</button><b class="num">${r[k] || '–'}</b><button class="mini" data-regel="${q}|${k}|10" aria-label="${t}: mehr">+</button></span></div>`;
    const wahl = (t, k, ok) => `<div class="z"><span>${t}</span><button class="mini ${r[k] ? 'act' : ''}" data-regel="${q}|${k}|" aria-pressed="${r[k]}" ${ok || r[k] ? '' : 'disabled'}>${r[k] ? 'An' : 'Aus'}</button></div>`;
    return `<div class="warendetail">${teil('Hersteller', B.filter((b) => b.def.aus?.[q]), WEG[q])}${ZIEL[q].length ? teil('Abnehmer', B.filter((b) => b.def.ein?.[q]), ZIEL[q]) : `<div><h4>Abnehmer</h4><p><span>${WAREN[q].bedarf ? 'Einwohner' : 'Nur Bauten'}</span></p></div>`}<div><h4>Vorgaben</h4>${grenze('Mindestbestand', 'min')}${grenze('Höchstbestand', 'max')}${wahl('Fehlendes einkaufen', 'kauf', r.min)}${wahl('Überschuss verkaufen', 'verkauf', r.max)}${markt ? '' : '<p>Zum Handeln fehlt ein Markt.</p>'}</div></div>`;
  }
  // ---------- Auswahlfeld ----------
  /** Zusatzzeilen für ein ausgewähltes Gebäude */
  feld(b) {
    const d = b.def; let x = ''; if (b.umbau) x += `<div class="bar num go"><i style="transform:scaleX(${(b.umbau.t / b.umbau.total).toFixed(3)})"></i><span>${Math.round((b.umbau.t / b.umbau.total) * 100)} %</span></div>`;
    if (d.stapel) { const p = this.g.p, v = p.w.stadt, da = Object.fromEntries(d.stapel.was.map((g) => [g, Math.floor(RES.includes(g) ? p[g] : p.w.lager[g] || 0)]).filter(([, n]) => n > 0)); x += `<div class="stats">${liste(da) || '<span>Das Lager ist leer.</span>'}</div>`; if (d.spart && v && aktiv(this.g.sim)) x += `<p><b>${RATIONEN[v.ration].name}</b> · <span>Nahrung je Monat</span> <b class="num">${Math.round(bedarf(v))}</b></p>`; }
    x += this.dienste(b); if (!d.jobs) return x + (wohnraum(b) && aktiv(this.g.sim) ? `<p><span>Wohnraum</span> <b class="num">${wohnraum(b)}</b> · <span>${SCHICHTEN[rang(b)].name}</span></p>` : '') + (d.gibt?.wasser && !b.umbau ? `<p>Wasser: <b>${Math.round(d.gibt.wasser * (stufe(b).wasser || 1))}</b></p>` : '');
    const teil = (o, l) => Object.keys(o || {}).map((g) => `<span class="wa" title="${wname(g)}">${RES.includes(g) ? ICON[g] : `<i class="w w-${g}"></i>`}<b class="num">${Math.floor(l?.[g] || 0)}</b></span>`).join('');
    return `${x}<div class="bar num xp"><i style="transform:scaleX(${(b.takt || 0).toFixed(3)})"></i><span>${Math.round((b.eff || 0) * 100)} %</span></div><div class="stats"><span>Arbeiter <b>${b.workers}/${d.jobs}</b></span>${d.ein ? `<span class="wa">${teil(d.ein, b.ein)}</span><i class="pf">→</i>` : ''}<span class="wa">${teil(d.aus, b.aus)}</span></div>${b.not && b.not !== 'umbau' ? `<p><b>${NOT[b.not]}</b></p>` : ''}<p><span>${LAST[b.last ?? 2].name}</span>${(b.vorrang ?? 1) !== 1 ? ` · <span>${VORRANG[b.vorrang]}</span>` : ''}${b.muede > 0.01 ? ` · <span>Erschöpfung</span> <b class="num">${Math.round(b.muede * 100)} %</b>` : ''}</p>`;
  }
  /** Belegung eines öffentlichen Gebäudes; am Wohnhaus, welche Dienste es erreichen und wie schön es liegt */
  dienste(b) {
    const s = this.g.sim, p = this.g.p; if (!aktiv(s)) return ''; let x = ''; const wert = (n) => `<b class="num">${n}</b>`;
    if (zaehltWeg(s)) for (const k in DIENST[b.type] || {}) { const [n, voll] = b.dl?.[k] || [0, plaetze(b, k)]; x += `<div class="bar num ${n > voll * 0.98 ? 'go' : ''}"><i style="transform:scaleX(${(n / voll).toFixed(3)})"></i><span>${dingName(k)}: ${Math.round(n)} / ${voll}</span></div>`; }
    if (wohnraum(b) && b.type !== 'towncenter' && zaehltWeg(s) && b.vers) { const t = rang(b), L = [...new Set([...bedarfe(t, 'grund', p.age), ...bedarfe(t, 'luxus', p.age), 'wasser', 'sicherheit'])].filter((k) => ANBIETER[k]); x += `<div class="dinge fein">${L.map((k) => { const n = b.vers[k] || 0; return `<span class="ding ${n >= 0.95 ? 'gut' : n > 0.02 ? '' : 'rot'}">${dingName(k)}</span>`; }).join('')}</div>`; }
    if (wohnraum(b) && b.reiz && zaehltReiz(s)) x += `<p><span>Wohnwert</span> ${wert(hausWert(b.reiz))} · <span>Schönheit</span> ${wert(Math.round(b.reiz[0]))} · <span>Belastung</span> ${wert(Math.round(b.reiz[1]))}</p>`;
    if (b.def.kat === 'zier' && SCHOEN[b.type]) x += `<p><span>Schönheit</span> ${wert('+' + SCHOEN[b.type][0])} · ${wert(SCHOEN[b.type][1])} <span>Felder weit</span></p>`; return x;
  }
  /** Stand des Felds: was wächst, wie viel ist reif */
  acker(b) {
    const f = b.feld, n = [0, 0, 0, 0]; f.s.forEach((z) => { if (z !== TOT) n[z >= REIF ? 3 : z === WAECHST ? 2 : z === GEHACKT ? 1 : 0]++; }); const s = n[0] + n[1] + n[2] + n[3] || 1;
    return `<div class="acker" title="${FRUCHT[f.art].name}"><img src="${bildFrucht(f.art)}" alt=""><span class="ab">${n.map((k, i) => `<i class="a${i}" style="flex:${k}"></i>`).join('')}</span><b class="num">Reif: ${Math.round((n[3] / s) * 100)} %</b></div>`;
  }
  /** Auswahl der Feldfrucht; was schon wächst, wird noch geerntet */
  fruechte(b, out) {
    const g = this.g; fruechte(b.type).forEach((k, i) => { const F = FRUCHT[k]; out[i] = { pic: bildFrucht(k), name: F.name, desc: F.dauer ? 'Bleibt nach der Ernte stehen und braucht keine neue Aussaat.' : F.ernte === 'sense' ? 'Wird mit der Sense geschnitten und in Garben gebunden.' : 'Wird von Hand geerntet und im Korb getragen.', more: `Reift in ${F.wachs} s, Ertrag ${Math.round(F.ertrag * 100)} %`, act: b.feld.art === k, fn: () => { if (g.cmd({ c: 'frucht', b: b.id, art: k })) g.sound.play('order'); g.page = null; } }; });
    out[14] = { icon: 'stop', name: 'Zurück', desc: 'Schließt die Auswahl.', fn: () => { g.page = null; } }; return out;
  }
  /** Befehle für den Ausbau und das Anhalten */
  befehle(b, out) {
    if (b.def.hafen) out[0] = { icon: 'ship', name: 'Handelsrouten', desc: 'Legt fest, welche Waren Eure Schiffe nach Übersee bringen und was sie zurückholen.', fn: () => { this.blatt = 'routen'; this.wirtschaft(true); } };
    const g = this.g, n = naechste(b), v = g.p.w.stadt; if (b.def.spart && v && aktiv(g.sim)) { for (const [i, k, name, badge] of [[10, -1, 'Ration senken', '−'], [11, 1, 'Ration erhöhen', '+']]) { const R = RATIONEN[v.ration + k]; out[i] = { icon: 'food', badge, name, desc: R ? R.name : 'Mehr geht nicht.', more: R ? `Zufriedenheit: ${R.zuf > 0 ? '+' : ''}${R.zuf}` : '', why: R ? '' : 'Grenze erreicht', fn: () => { if (g.cmd({ c: 'stadt', k: 'ration', v: v.ration + k })) g.sound.play('click'); } }; } out[12] = { icon: 'pop', name: 'Einwohner ansehen', desc: 'Öffnet Steuern, Rationen und Zufriedenheit.', fn: () => { this.blatt = 'leute'; this.wirtschaft(true); } }; }
    if (b.feld) out[10] = { pic: bildFrucht(b.feld.art), name: 'Feldfrucht wählen', desc: 'Bestimmt, was als Nächstes ausgesät wird.', fn: () => { g.page = 'frucht'; } }; if (b.def.jobs) out[12] = { icon: b.pause ? 'play' : 'stop', name: b.pause ? 'Betrieb fortsetzen' : 'Betrieb anhalten', desc: 'Angehaltene Betriebe verbrauchen nichts.', act: b.pause, fn: () => g.cmd({ c: 'pause', b: b.id }) };
    if (b.def.jobs) {
      const l = b.last ?? 2, v = b.vorrang ?? 1, gib = (k, w) => (alle) => { if (g.cmd({ c: 'werk', k, b: b.id, v: w, alle: !!alle })) g.sound.play('click'); };
      for (const [i, k, name, badge] of [[5, -1, 'Arbeit erleichtern', '−'], [6, 1, 'Mehr Leistung fordern', '+']]) { const L = LAST[l + k]; out[i] = { icon: 'build', badge, name, desc: L ? `${L.name}: ${L.tempo * 100} % Leistung` : 'Mehr geht nicht.', more: L ? `Zufriedenheit: ${L.zuf > 0 ? '+' : ''}${L.zuf}, nach Anteil der Belegschaft. Umschalt: alle Betriebe dieser Art` : '', why: L ? '' : 'Grenze erreicht', fn: gib('last', l + k) }; }
      out[7] = { icon: 'bell', badge: ['−', '=', '+'][v], name: `Vorrang: ${VORRANG[v]}`, desc: 'Vorrangige Betriebe werden zuerst beliefert und abgeholt.', more: 'Umschalt: alle Betriebe dieser Art', act: v === 2, fn: gib('vorrang', (v + 1) % 3) };
    }
    if (b.def.jobs) { const voll = b.workers >= b.def.jobs; out[11] = { icon: 'pop', badge: `${b.workers}/${b.def.jobs}`, name: 'Arbeiter zuweisen', desc: 'Schickt den nächsten freien Siedler hierher, sonst einen Sammler aus der Nähe.', more: 'Umschalt: alle Plätze besetzen', why: voll ? 'Alle Plätze sind besetzt' : '', fn: (alle) => { const n = this.rufe(b, alle ? b.def.jobs - b.workers : 1); if (n) g.sound.play('order'); else { g.sound.play('error'); g.log('Kein Siedler ist abkömmlich.', 1); } } }; }
    if (b.umbau) out[13] = { icon: 'delete', name: 'Umbau abbrechen', desc: 'Erstattet 75 % der Kosten.', fn: () => g.cmd({ c: 'ausbau', b: b.id }) };
    else if (n) { const r = ausbauGrund(g.sim, g.p, b); out[13] = { pic: g.pics[b.type], badge: '↑', name: `Ausbau: ${n.name}`, desc: 'Das Gebäude behält Platz, Aufgaben und Besatzung. Siedler führen den Umbau aus.', more: b.type === 'house' && aktiv(g.sim) ? `Aufstieg: ${SCHICHTEN[rang(b) + 1].name}` : '', cost: n.cost, waren: n.waren, why: r === 'zeitalter' ? `Benötigt: ${AGES[b.st + 1].name}` : r === 'kosten' ? this.fehlt(n.cost, n.waren) : r, fn: () => { if (g.cmd({ c: 'ausbau', b: b.id })) g.sound.play('build'); } }; }
  }
  /** Freie Siedler zuerst, dann Sammler; wer schon in einem Betrieb arbeitet oder baut, bleibt dort */
  rufe(b, n) {
    const s = this.g.sim, wert = (u) => { const o = u.order; if (!o) return 0; if (o.t !== 'gather') return 9; const t = s.get(o.id); return t?.id === b.id || t?.def?.jobs ? 9 : 1; };
    const L = s.units.filter((u) => u.owner === b.owner && u.type === 'settler' && wert(u) < 9).sort((p, q) => wert(p) - wert(q) || Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, n); return L.length && this.g.cmd({ c: 'gather', ids: L.map((u) => u.id), t: b.id }) ? L.length : 0;
  }
  fehlt(c, w) { const g = this.g; if (g.sim.gratis(g.p)) return ''; const m = [...RES.filter((r) => g.p[r] < (c?.[r] || 0)).map((r) => `${Math.ceil(c[r] - g.p[r])} ${RES_NAME[r]}`), ...Object.keys(w || {}).filter((q) => !hatWaren(g.p, { [q]: w[q] })).map((q) => `${Math.ceil(w[q] - vorrat(g.p, q))} ${WAREN[q].name}`)]; return m.length ? `Es fehlt: ${m.join(', ')}` : ''; }
}
export { liste };
