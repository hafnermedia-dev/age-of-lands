// Statistikfenster: zehn Blätter mit den gemessenen Zahlen der laufenden Partie. Produktion, Verbrauch und Bilanz sind in der letzten Minute gezählt (src/sim/arbeit.js).
import { gilt as an } from '../sim/schalter.js';
import { UNITS, BUILDINGS } from '../sim/data.js';
import { NEU, WAREN, WARE } from '../sim/bau.js';
import { preisVon, stufe, vorrat } from '../sim/wirtschaft.js';
import { LAST, VORRANG, bilanz, regel } from '../sim/arbeit.js';
import { AUSRUESTUNG, freieLeute, gilt } from '../sim/ruestung.js';
import { aktiv, EINFLUSS } from '../sim/buerger.js';
import { sprache } from '../sprache/sprache.js';
import { Einwohner, zeile } from './einwohner.js';
import { Routen } from './routen.js';
import { bestaende } from './bestand.js';
import { verlauf } from './verlauf.js';
import { bild, wname } from './kopf.js';
import { zahl, plus, datum } from './zahlen.js';
import { ICON } from './icons.js';

const GRUND = ['food', 'wood'], ALLE = [...GRUND, ...WARE];
const WEG = Object.fromEntries(ALLE.map((g) => [g, Object.keys(NEU).filter((k) => NEU[k].aus?.[g])])), ZIEL = Object.fromEntries(ALLE.map((g) => [g, Object.keys(NEU).filter((k) => NEU[k].ein?.[g])]));
const RUEST = [...new Set(Object.values(AUSRUESTUNG).flatMap((a) => Object.keys(a)))];
/** Warum ein Betrieb steht oder langsam läuft */
export const NOT = { brand: 'Es brennt! Siedler können beim Löschen helfen.', flut: 'Das Hochwasser hält den Betrieb an.', arbeiter: 'Es fehlen Arbeiter.', rohstoff: 'Rohstoffe fehlen.', strom: 'Zu wenig Strom.', wasser: 'Zu wenig Wasser.', voll: 'Das Lager ist voll.', lager: 'Auf dieser Insel fehlt ein Lager.', pause: 'Angehalten.', umbau: 'Wird umgebaut.', streik: 'Die Belegschaft streikt.' };
/** Blätter: [Name, Symbol, nur mit Einwohnern] */
const BLATT = {
  finanzen: ['Finanzen', 'coin', 1], bevoelkerung: ['Bevölkerung', 'pop', 1], produktion: ['Produktion', 'zeit3'], verbrauch: ['Verbrauch', 'food'], lager: ['Lagerbestände', 'supply'],
  arbeit: ['Arbeitskräfte', 'build'], routen: ['Handelsrouten', 'ship'], zufrieden: ['Zufriedenheit', 'zufrieden', 1], militaer: ['Militär', 'army'], attraktiv: ['Stadtattraktivität', 'natur', 1],
};
const ALT = { leute: 'bevoelkerung', waren: 'produktion' }, pro = (x) => `${Math.round(x * 100)} %`, vz = (n) => (n < 0 ? 'minus' : n > 0 ? 'plus' : '');
const stoff = (g) => `<span class="wa">${bild(g)}<span>${wname(g)}</span></span>`;

export class Statistik {
  constructor(game, el) {
    this.g = game; this.el = el; this.blatt = null; this.auf_ = null; this.mangel = false;
    el.addEventListener('pointerdown', () => { this.druck = true; }); addEventListener('pointerup', () => { this.druck = false; }, { signal: game.ac.signal }); // nicht unter dem Finger neu zeichnen
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset, klick = () => game.sound.play('click');
      if (D.zu) { klick(); return this.zu(); } if (D.blatt) { klick(); return this.zeige(D.blatt); } if (D.ware) { this.auf_ = this.auf_ === D.ware ? null : D.ware; klick(); return this.neu(); } if (D.mangel) { this.mangel = !this.mangel; klick(); return this.neu(); }
      if (D.regel) { const [w, k, n] = D.regel.split('|'), r = regel(game.p, w); if (game.cmd({ c: 'regel', g: w, k, v: n ? Math.max(0, r[k] + +n) : !r[k] })) klick(); return void setTimeout(() => this.neu(), 60); }
      if (D.lager) { this.lagerauf = this.lagerauf === +D.lager ? null : +D.lager; klick(); return this.neu(); }
      if (D.soll) { const [i, w, n] = D.soll.split('|'); if (game.cmd({ c: 'soll', b: +i, g: w, n: +n })) klick(); return void setTimeout(() => this.neu(), 60); }
      if (D.ort) { const o = game.sim.get(+D.ort); if (o) { this.zu(); game.select([o.id]); game.view.focus(o.x, o.z); } return; }
      if (D.art) { const L = game.sim.buildings.filter((q) => q.owner === game.me && q.done && q.type === D.art).sort((a, c) => !!c.not - !!a.not); this.reihe = this.reiheArt === D.art ? (this.reihe + 1) % L.length : 0; this.reiheArt = D.art; const o = L[this.reihe]; if (o) { this.zu(); game.select([o.id]); game.view.focus(o.x, o.z); } return; }
      if (D.trupp) { const L = game.sim.units.filter((u) => u.owner === game.me && u.type === D.trupp); this.zu(); game.select(L.map((u) => u.id)); return game.center(); }
      if (D.g && game.cmd({ c: 'ware', g: D.g, n: 10, buy: D.k === '1' })) { game.sound.play('coins'); setTimeout(() => this.neu(), 60); }
    });
  }
  get offen() { return !this.el.hidden; }
  grund(k) { return EINFLUSS[k]; }
  bau() {
    this.el.innerHTML = `<nav aria-label="Statistik">${Object.entries(BLATT).map(([k, [n, i]]) => `<button data-blatt="${k}">${ICON[i]}<span>${n}</span></button>`).join('')}</nav><header><h2></h2><span id="stand"></span><button class="schluss" data-zu="1" aria-label="Schließen">${ICON.zu}</button></header><div class="leuteblatt"></div><div class="warenblatt"></div><div class="routenblatt"></div>`;
    this.routen = new Routen(this.el.querySelector('.routenblatt'), this.g); this.leute = new Einwohner(this.el.querySelector('.leuteblatt'), this.g); this.tafel = this.el.querySelector('.warenblatt');
  }
  /** Öffnet das Fenster; k: Blatt, sonst das zuletzt gelesene */
  zeige(k = this.blatt) {
    if (!this.tafel) this.bau(); this.g.stadt.auf(false); const mit = aktiv(this.g.sim); k = ALT[k] || k || 'produktion'; if (!mit && BLATT[k][2]) k = 'produktion'; if (k !== this.blatt) { this.tafel.scrollTop = 0; this.leute.el.scrollTop = 0; } this.blatt = k; this.el.hidden = false; this.g.el.tip.hidden = true;
    for (const b of this.el.querySelectorAll('nav button')) { b.hidden = !mit && !!BLATT[b.dataset.blatt][2]; b.setAttribute('aria-current', b.dataset.blatt === k ? 'page' : 'false'); } this.el.querySelector('nav [aria-current=page]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.el.querySelector('header h2').textContent = BLATT[k][0]; this.leute.el.hidden = !BLATT[k][2]; this.routen.el.hidden = k !== 'routen'; this.tafel.hidden = !!BLATT[k][2] || k === 'routen'; this.neu();
  }
  zu() { this.el.hidden = true; }
  neu() { this.sek = null; this.takt(); }
  takt() {
    if (this.el.hidden) return; const s = this.g.sim, sek = (s.tick / 20) | 0; if (this.sek === sek || this.druck) return; this.sek = sek; const d = datum(s); this.g.set('st_stand', this.el.querySelector('#stand'), s.sb ? `<span>${d.zeit}</span>` : `<span>${d.monat}</span>, <span>Jahr ${d.jahr}</span>`);
    if (BLATT[this.blatt][2]) return this.leute.zeige(this.blatt); if (this.blatt === 'routen') return this.routen.zeige();
    const p = this.g.p, B = s.buildings.filter((b) => b.owner === p.id && b.done && b.def.jobs), html = this[this.blatt](s, p, B); if (html === this.html) return; this.html = html; const y = this.tafel.scrollTop, fokus = document.activeElement?.closest?.('.warenblatt') && Object.entries(document.activeElement.dataset)[0]; this.tafel.innerHTML = html; this.tafel.scrollTop = y; if (fokus) this.tafel.querySelector(`[data-${fokus[0]}="${fokus[1]}"]`)?.focus({ preventScroll: true });
  }
  markt() { return this.g.sim.buildings.some((b) => b.owner === this.g.me && b.done && b.def.trade); }
  werte(L) { return `<div class="werte">${L.map((q) => zeile(...q)).join('')}</div>`; }
  /** Waren, die für dieses Volk schon eine Rolle spielen */
  da(p) { return ALLE.filter((q) => GRUND.includes(q) || p.w.lager[q] > 0 || p.w.gemacht[q] || (WAREN[q].bedarf && p.age >= WAREN[q].ab)); }
  fluss(s, p) { return this.da(p).map((q) => { const [e, v] = bilanz(s, p, q).map(Math.round); return { q, e, v, d: e - v, n: vorrat(p, q) }; }); }
  knopf(q) { return `<button class="ware" data-ware="${q}" aria-expanded="${this.auf_ === q}">${bild(q)} <span>${wname(q)}</span></button>`; }
  filter(n) { return `<div class="filter"><button class="mini ${this.mangel ? 'act' : ''}" data-mangel="1" aria-pressed="${this.mangel}">Nur Mangelwaren</button><span class="fein">Gezählt in der letzten Minute. Ein Klick auf eine Ware zeigt die Betriebe.</span>${n ? '' : `<p>${this.mangel ? 'Zurzeit fehlt nichts.' : 'In der letzten Minute wurde nichts verbraucht.'}</p>`}</div>`; }

  // ---------- Blätter ----------
  produktion(s, p, B) {
    const L = this.fluss(s, p).filter((r) => !this.mangel || r.d < 0), eng = B.filter((b) => b.not && b.not !== 'umbau');
    return `${this.filter(L.length)}<table><tr><th>Ware</th><th>Produktion je Minute</th><th>Verbrauch je Minute</th><th>Bilanz je Minute</th><th>Betriebe</th><th>Auslastung</th></tr>${L.map(({ q, e, v, d }) => { const H = B.filter((b) => b.def.aus?.[q]); return `<tr class="${this.auf_ === q ? 'auf' : ''}"><td>${this.knopf(q)}</td><td class="num">${zahl(e)}</td><td class="num">${zahl(v)}</td><td class="num ${vz(d)}">${plus(d)}</td><td class="num">${H.length || ''}</td><td class="num">${H.length ? `<span class="mess"><i style="transform:scaleX(${Math.min(1, H.reduce((n, b) => n + (b.eff || 0), 0) / H.length).toFixed(2)})"></i></span>${pro(H.reduce((n, b) => n + (b.eff || 0), 0) / H.length)}` : ''}</td></tr>${this.auf_ === q ? `<tr class="mehr"><td colspan="6">${this.ware(s, p, q, B)}</td></tr>` : ''}`; }).join('')}</table>
      <h3>Engpässe</h3>${this.engpass(eng)}`;
  }
  engpass(L) { return L.length ? `<ul class="eng">${L.slice(0, 16).map((b) => `<li><button class="mini" data-ort="${b.id}">${stufe(b).name || b.def.name}</button> <span>${NOT[b.not]}</span>${b.not === 'rohstoff' ? ` ${stoff(b.fehlt)}` : ''}</li>`).join('')}</ul>` : '<p>Alle Betriebe laufen.</p>'; }
  verbrauch(s, p, B) {
    const L = this.fluss(s, p).filter((r) => (r.v || (WAREN[r.q]?.bedarf && p.age >= WAREN[r.q].ab)) && (!this.mangel || r.d < 0)).sort((a, b) => b.v - a.v), hoch = Math.max(1, ...L.map((r) => r.v)); if (!L.length) return this.filter(0);
    return `${this.filter(L.length)}<table><tr><th>Ware</th><th>Verbrauch je Minute</th><th>Vorrat</th><th>Reicht für</th><th>Einwohner versorgt</th><th>Abnehmer</th></tr>${L.map(({ q, v, d, n }) => { const weit = d < 0 ? n / -d : 1e9, leer = n < 1 && d <= 0, Z = ZIEL[q].filter((k) => B.some((b) => b.type === k)), wer = [...(q === 'food' || WAREN[q]?.bedarf ? ['Einwohner'] : []), ...(WAREN[q]?.truppe ? ['Truppen'] : []), ...Z.map((k) => NEU[k].name)]; return `<tr class="${this.auf_ === q ? 'auf' : ''}"><td>${this.knopf(q)}</td><td class="num"><span class="mess"><i style="transform:scaleX(${(v / hoch).toFixed(2)})"></i></span>${zahl(v)}</td><td class="num">${zahl(Math.floor(n))}</td><td class="num ${leer || weit < 3 ? 'minus' : ''}">${leer ? '<span>fehlt</span>' : d < 0 ? (weit < 1 ? '<span>unter 1 min</span>' : `${zahl(Math.floor(weit))} min`) : '<span>gedeckt</span>'}</td><td class="num">${WAREN[q]?.bedarf && p.age >= WAREN[q].ab ? pro(p.w.deckung[q] || 0) : ''}</td><td>${wer.slice(0, 3).map((k) => `<span>${k}</span>`).join(', ')}${wer.length > 3 ? ` +${wer.length - 3}` : ''}</td></tr>${this.auf_ === q ? `<tr class="mehr"><td colspan="6">${this.ware(s, p, q, B)}</td></tr>` : ''}`; }).join('')}</table>`;
  }
  lager(s, p, B) {
    const w = p.w, markt = this.markt(), fuhren = s.fuhren.filter((f) => f.p === p.id).length;
    return `${this.werte([['Lagerplatz je Ware', an(s, 'lagerplatz') ? zahl(w.kap) : 'unbegrenzt'], ['Fuhren unterwegs', `${fuhren} / ${w.karren}`], ['Wasser', `${Math.round(w.wasser[0])} / ${Math.round(w.wasser[1])}`, w.wasser[0] > w.wasser[1] ? 'rot' : ''], ['Strom', `${Math.round(w.strom[0])} / ${Math.round(w.strom[1])}`, w.strom[0] > w.strom[1] ? 'rot' : '']])}
      <table><tr><th>Ware</th><th>Bestand</th><th>Bilanz je Minute</th><th>Mindest</th><th>Höchst</th><th>Preis</th><th>Handel</th></tr>${this.fluss(s, p).map(({ q, d, n }) => { if (GRUND.includes(q)) return `<tr><td>${this.knopf(q)}</td><td class="num">${zahl(Math.floor(n))}</td><td class="num ${vz(d)}">${plus(d)}</td><td></td><td></td><td></td><td></td></tr>`; const r = regel(p, q), pr = preisVon(p, q); return `<tr class="${this.auf_ === q ? 'auf' : ''}"><td>${this.knopf(q)}</td><td class="num"><span class="mess ${n >= w.kap * 0.98 ? 'voll' : ''}"><i style="transform:scaleX(${Math.min(1, n / w.kap).toFixed(2)})"></i></span>${zahl(Math.floor(n))}</td><td class="num ${vz(d)}">${plus(d)}</td><td class="num">${r.min || '–'}</td><td class="num">${r.max || '–'}</td><td class="num">${pr.toLocaleString(sprache(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td><td><button class="mini" data-g="${q}" data-k="1" title="Kaufen" aria-label="Kaufen" ${!markt || p.coin < Math.ceil(pr * 16) ? 'disabled' : ''}>+10</button><button class="mini" data-g="${q}" title="Verkaufen" aria-label="Verkaufen" ${!markt || n < 10 ? 'disabled' : ''}>−10</button></td></tr>${this.auf_ === q ? `<tr class="mehr"><td colspan="7">${this.ware(s, p, q, B)}</td></tr>` : ''}`; }).join('')}</table>${markt ? '' : '<p class="fein">Zum Handeln fehlt ein Markt.</p>'}${bestaende(s, p, this.lagerauf)}`;
  }
  arbeit(s, p, B) {
    const S = s.units.filter((u) => u.owner === p.id && u.type === 'settler'), faul = S.filter((u) => !u.order).length, sammelt = S.filter((u) => u.order?.t === 'gather' && u.order.res).length, baut = S.filter((u) => u.order?.t === 'build').length, T = {}; for (const b of B) (T[b.type] ||= []).push(b); const m = (L, f) => L.reduce((n, b) => n + f(b), 0) / L.length;
    return `${this.werte([['Siedler', zahl(S.length)], ['Ohne Arbeit', zahl(faul), faul ? 'rot' : 'gut'], ['Beim Sammeln', zahl(sammelt)], ['Beim Bauen', zahl(baut)], ['Arbeitsplätze besetzt', `${zahl(B.reduce((n, b) => n + b.workers, 0))} / ${zahl(B.reduce((n, b) => n + b.def.jobs, 0))}`]])}
      ${B.length ? `<table><tr><th>Betrieb</th><th>Anzahl</th><th>Arbeiter</th><th>Leistung</th><th>Arbeitsbedingungen</th><th>Erschöpfung</th><th>Vorrang</th><th>Stand</th></tr>${Object.entries(T).sort((a, b) => b[1].length - a[1].length).map(([t, L]) => { const n = L.filter((b) => b.not && b.not !== 'umbau'), e = m(L, (b) => b.eff || 0), l = new Set(L.map((b) => b.last ?? 2)), o = new Set(L.map((b) => b.vorrang ?? 1)), sum = (f) => L.reduce((k, b) => k + f(b), 0); return `<tr><td><button class="mini" data-art="${t}">${BUILDINGS[t].name}</button></td><td class="num">${L.length}</td><td class="num">${sum((b) => b.workers)} / ${sum((b) => b.def.jobs)}</td><td class="num"><span class="mess"><i style="transform:scaleX(${Math.min(1, e).toFixed(2)})"></i></span>${pro(e)}</td><td>${l.size > 1 ? 'Gemischt' : LAST[[...l][0]].name}</td><td class="num">${pro(m(L, (b) => b.muede || 0))}</td><td>${o.size > 1 ? 'Gemischt' : VORRANG[[...o][0]]}</td><td class="${n.length ? 'minus' : ''}">${n.length ? `<span>${NOT[n[0].not]}</span>` : '<span>Läuft</span>'}</td></tr>`; }).join('')}</table><p class="fein">Ein Klick auf einen Betrieb wählt ihn auf der Karte aus. Dort stellt Ihr Arbeitsbedingungen und Vorrang ein.</p>` : '<p>Noch keine Betriebe gebaut.</p>'}`;
  }
  militaer(s, p) {
    const T = {}, st = p.stats, v = p.w.stadt; for (const u of s.units.concat(...s.buildings.filter((b) => b.owner === p.id).map((b) => b.inside), ...s.units.filter((u) => u.owner === p.id && u.inside?.length).map((u) => u.inside))) if (u.owner === p.id && !u.def.tags.includes('civil')) (T[u.type] ||= []).push(u);
    const n = Object.values(T).reduce((a, L) => a + L.length, 0), M = (v?.berichte || []).filter((m) => m.heer != null).map((m) => ({ x: `<span>${datum(s, m.t - 20).monat}</span>`, y: m.heer }));
    return `${this.werte([['Truppen', zahl(n)], ...(gilt(s) && aktiv(s) ? [['Wehrfähige Einwohner', zahl(freieLeute(s, p))]] : []), ['Besiegte Feinde', zahl(st.kills)], ['Eigene Verluste', zahl(st.lost)], ['Zerstörte Gebäude', zahl(st.razed)], ['Ausgebildet', zahl(st.trained)]])}
      <div class="zwei"><section><h3>Truppen</h3>${n ? `<table><tr><th>Einheit</th><th>Anzahl</th><th>Zustand</th></tr>${Object.entries(T).sort((a, b) => b[1].length - a[1].length).map(([t, L]) => { const k = L.reduce((a, u) => a + u.hp / u.maxHp, 0) / L.length; return `<tr><td><button class="ware" data-trupp="${t}"><img src="${this.g.pics[t]}" alt=""> <span>${UNITS[t].name}</span></button></td><td class="num">${L.length}</td><td class="num"><span class="mess"><i style="transform:scaleX(${k.toFixed(2)})"></i></span>${pro(k)}</td></tr>`; }).join('')}</table>` : '<p>Noch keine Truppen ausgebildet.</p>'}</section>
      <section><h3>Ausrüstung im Lager</h3>${gilt(s) ? `<table><tr><th>Ware</th><th>Bestand</th><th>Bilanz je Minute</th></tr>${RUEST.map((q) => { const [e, a] = bilanz(s, p, q).map(Math.round); return `<tr><td>${stoff(q)}</td><td class="num">${zahl(Math.floor(p.w.lager[q] || 0))}</td><td class="num ${vz(e - a)}">${plus(e - a)}</td></tr>`; }).join('')}</table>` : '<p>Truppen brauchen in dieser Partie keine Ausrüstung.</p>'}</section></div>${v && aktiv(s) ? verlauf(M, { name: 'Truppen am Monatsende' }) : ''}`;
  }

  /** Aufgeklappte Ware: wer sie herstellt und braucht, wie gut es läuft, und die Vorgaben für das Lager */
  ware(s, p, q, B) {
    const markt = this.markt(), r = regel(p, q), zeileB = (b) => `<li><button class="mini" data-ort="${b.id}">${stufe(b).name || b.def.name}</button> <b class="num">${pro(b.eff || 0)}</b>${b.not && b.not !== 'umbau' ? ` <span>${NOT[b.not]}</span>${b.not === 'rohstoff' ? ` ${bild(b.fehlt)}` : ''}` : ''}</li>`;
    const teil = (t, L, X, vor = '') => `<div><h4>${t}</h4>${vor}${L.length ? `<ul>${L.slice(0, 6).map(zeileB).join('')}</ul>${L.length > 6 ? `<p>+${L.length - 6}</p>` : ''}` : vor && !X.length ? '' : `<p>${X.length ? X.slice(0, 2).map((k) => `<span>${NEU[k].name}</span>`).join(', ') : ''}${X.length ? ' ' : ''}<span>Keiner gebaut.</span></p>`}</div>`;
    const sammler = GRUND.includes(q) ? `<p><span>Siedler bei der Arbeit:</span> <b class="num">${this.g.kopf.sammler?.[q] || 0}</b></p>` : '', esser = q === 'food' || WAREN[q]?.bedarf ? '<p>Einwohner</p>' : WAREN[q]?.truppe ? '<p>Truppen</p>' : !ZIEL[q].length ? '<p>Nur Bauten</p>' : '';
    const grenze = (t, k) => `<div class="z"><span>${t}</span><span class="stell"><button class="mini" data-regel="${q}|${k}|-10" aria-label="${t}: weniger" ${r[k] ? '' : 'disabled'}>−</button><b class="num">${r[k] || '–'}</b><button class="mini" data-regel="${q}|${k}|10" aria-label="${t}: mehr">+</button></span></div>`;
    const wahl = (t, k, ok) => `<div class="z"><span>${t}</span><button class="mini ${r[k] ? 'act' : ''}" data-regel="${q}|${k}|" aria-pressed="${r[k]}" ${ok || r[k] ? '' : 'disabled'}>${r[k] ? 'An' : 'Aus'}</button></div>`;
    return `<div class="warendetail">${teil('Hersteller', B.filter((b) => b.def.aus?.[q]), WEG[q], sammler)}${teil('Abnehmer', B.filter((b) => b.def.ein?.[q]), ZIEL[q], esser)}${GRUND.includes(q) ? '<div></div>' : `<div><h4>Vorgaben</h4>${grenze('Mindestbestand', 'min')}${grenze('Höchstbestand', 'max')}${wahl('Fehlendes einkaufen', 'kauf', r.min)}${wahl('Überschuss verkaufen', 'verkauf', r.max)}${markt ? '' : '<p>Zum Handeln fehlt ein Markt.</p>'}</div>`}</div>`;
  }
}
