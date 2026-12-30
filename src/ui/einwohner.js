// Stadtblätter des Statistikfensters: Finanzen, Bevölkerung, Zufriedenheit, Stadtattraktivität. Alle Zahlen kommen aus der laufenden Partie.
import { BUILDINGS } from '../sim/data.js';
import { SCHICHTEN, liste, dingName, GENUG, mittel, wohnraum, rang } from '../sim/schichten.js';
import { gilt } from '../sim/schalter.js';
import { STEUERN, RATIONEN, EINFLUSS, steuern, stimmung, bedarf, sortenDa, sortenName, saldo, aktiv, zuzug } from '../sim/buerger.js';
import { ANBIETER, zaehltWeg } from '../sim/dienst.js';
import { SCHOEN, schmutz, hausWert, zaehltReiz, besucher } from '../sim/reiz.js';
import { bilanz } from '../sim/arbeit.js';
import { gewinn } from '../sim/see.js';
import { verlauf } from './verlauf.js';
import { zahl, plus, datum, kasse } from './zahlen.js';

const art = (n) => (Math.round(n) > 0 ? 'gut' : Math.round(n) < 0 ? 'rot' : ''), KURZ = (s, t) => datum(s, t - 20).monat;
const regler = (k, name, L) => `<section data-regler="${k}"><h3>${name}</h3><div class="stell"><button class="mini" data-schritt="-1" aria-label="Weniger">−</button><input type="range" min="0" max="${L.length - 1}" step="1" aria-label="${name}"><button class="mini" data-schritt="1" aria-label="Mehr">+</button></div><p class="wahl"></p><div class="folge zeilen"></div></section>`;
export const zeile = (a, b, k = '') => `<div class="${k}"><span>${a}</span><b class="num">${b}</b></div>`;
/** Was gegen einen schlechten Einfluss hilft; ein Eintrag je Schlüssel aus EINFLUSS */
const RAT = {
  steuern: 'Senkt die Steuern.', ration: 'Erhöht die Rationen.', hunger: 'Beschafft Nahrung: mehr Felder, Jagd oder Einkauf am Markt.', wasser: 'Baut einen Brunnen oder ein Wasserwerk.', obdachlos: 'Baut Wohnhäuser oder baut bestehende aus.', trocken: 'Baut einen Brunnen in die Nähe der trockenen Häuser.',
  unsicher: 'Baut eine Stadtwache.', grund: 'Deckt die Grundbedürfnisse der Schichten.', stadtbild: 'Pflanzt Bäume und legt Parks an. Betriebe mit Rauch gehören an den Stadtrand.', arbeitslos: 'Gebt untätigen Siedlern Arbeit.', arbeit: 'Erleichtert die Arbeit in den Betrieben.', verluste: 'Vermeidet Verluste im Feld.', unfall: 'Gönnt den Arbeitern Ruhe und baut eine Apotheke.', e_brand: 'Löscht die Brände.',
};
/** Himmelsrichtung eines Hauses vom Stadtzentrum aus; Norden liegt oben auf der Übersichtskarte */
const VIERTEL = ['Ostviertel', 'Südviertel', 'Westviertel', 'Nordviertel'];

export class Einwohner {
  /** el: Behälter, game: Spiel. Die Regler bleiben beim Auffrischen stehen, sonst ließen sie sich nicht ziehen. */
  constructor(el, game) {
    this.g = game; this.el = el; this.sig = {}; this.ruhe = {};
    el.innerHTML = `<div data-b="finanzen" class="zwei"><div class="werte v-kasse voll"></div>${regler('steuer', 'Steuern', STEUERN)}<section><h3>Letzter Monat</h3><div class="kasse zeilen"></div></section><section class="voll v-saldo"></section><section class="voll v-geld"></section></div>
      <div data-b="bevoelkerung" class="zwei"><section><h3>Einwohner</h3><div class="leute zeilen"></div></section>${regler('ration', 'Rationen', RATIONEN)}<section class="voll"><h3>Bevölkerungsschichten</h3><div class="schichten"></div></section><section class="voll"><h3>Öffentliche Versorgung</h3><div class="dienste"></div></section><section class="voll v-leute"></section></div>
      <div data-b="zufrieden" class="zwei"><section><div class="laune"><b class="num"></b><div><strong></strong><span class="skala"><i></i><u></u></span><small></small></div></div><div class="aussicht zeilen"></div><div class="rat"></div></section><section><h3>Was die Stimmung bestimmt</h3><ul class="gruende zeilen"></ul></section><section class="voll v-zuf"></section><section><h3>Nach Schicht</h3><div class="nachschicht"></div></section><section><h3>Nach Stadtteil</h3><div class="viertel"></div></section><section class="voll"><h3>Ereignisse</h3><div class="lagen"></div></section></div>
      <div data-b="attraktiv" class="zwei"><section><h3>Stadtbild</h3><div class="bild1 zeilen"></div></section><section><h3>Wirkung</h3><div class="bild2 zeilen"></div></section><section><h3>Verschönerungen</h3><div class="schoen zeilen"></div></section><section><h3>Rauch und Lärm</h3><div class="stoer zeilen"></div></section><p class="voll"><button class="mini" data-dienst="reiz">Wohnwert auf der Karte zeigen</button></p></div>`;
    el.addEventListener('click', (e) => { const k = e.target.closest('[data-dienst]')?.dataset.dienst; if (!k) return; game.sound.play('click'); game.stadt.statistik.zu(); game.select([]); game.versorgung.schalte(k); });
    el.addEventListener('click', (e) => { const o = e.target.closest('[data-hin]')?.dataset.hin.split(','); if (!o) return; game.sound.play('click'); game.stadt.statistik.zu(); game.view.focus(+o[0], +o[1]); });
    el.addEventListener('click', (e) => { if (!e.target.closest('[data-fest]')) return; game.sound.play(game.cmd({ c: 'ereignis', k: 'fest' }) === false ? 'error' : 'coins'); this.zeige(); });
    el.addEventListener('input', (e) => { const s = e.target.closest('[data-regler]'); if (s) this.setze(s.dataset.regler, +e.target.value); });
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-schritt]'), s = b?.closest('[data-regler]'); if (s) { const i = s.querySelector('input'); i.value = +i.value + +b.dataset.schritt; this.setze(s.dataset.regler, +i.value); game.sound.play('click'); } });
  }
  setze(k, v) { if (this.g.p.w.stadt?.[k] === v) return; this.g.cmd({ c: 'stadt', k, v }); this.ruhe[k] = performance.now() + 1500; this.zeige(); }
  male(sel, html) { if (this.sig[sel] !== html) { this.sig[sel] = html; this.el.querySelector(sel).innerHTML = html; } }
  /** b: Blatt, das sichtbar ist */
  zeige(b = this.b) {
    this.b = b; for (const q of this.el.children) q.hidden = q.dataset.b !== b; const { sim: s, p } = this.g, v = p.w.stadt; if (!v || !aktiv(s) || v.n < 0) return; this[b](s, p, v);
  }
  regler(k, L, v) { const r = this.el.querySelector(`[data-regler=${k}] input`); if (!(this.ruhe[k] > performance.now())) r.value = v[k]; const i = +r.value; r.style.setProperty('--v', (i / (L.length - 1)).toFixed(3)); this.male(`[data-regler=${k}] .wahl`, `<strong>${L[i].name}</strong>`); return i; }
  monate(v, f) { return v.berichte.map((m) => ({ x: `<span>${KURZ(this.g.sim, m.t)}</span>`, ...f(m) })); }

  finanzen(s, p, v) {
    this.el.querySelector('[data-regler=steuer]').hidden = !gilt(s, 'steuern');
    const i = this.regler('steuer', STEUERN, v), st = steuern(v, i), m = v.berichte.at(-1), min = bilanz(s, p, 'coin')[0], see = (p.w.routen || []).reduce((n, r) => n + gewinn(r), 0);
    this.male('.v-kasse', [['Stadtkasse', zahl(Math.floor(p.coin)), ''], ['Monatsbilanz', m ? plus(saldo(m)) : '–', m ? art(saldo(m)) : ''], ['Bergbau je Minute', zahl(min), ''], ['Seehandel insgesamt', plus(see), art(see)]].map((q) => zeile(...q)).join(''));
    this.male('[data-regler=steuer] .folge', zeile('Münzen je Monat', plus(st), art(st)) + zeile('Zufriedenheit', plus(STEUERN[i].zuf), art(STEUERN[i].zuf)));
    const L = m && [['Steuern', m.steuer], ['Bank und Verwaltung', m.bank], ['Verkauf an Einwohner', m.handel], ['Besucher', m.fremd || 0], ['Unterhalt der Gebäude', -m.unterhalt], ['Diebstahl', -(m.diebstahl || 0)], ['Plünderung', -(m.pluenderung || 0)]];
    this.male('.kasse', m ? L.filter(([k, n]) => Math.round(n) || k === 'Steuern' || k === 'Unterhalt der Gebäude').map(([k, n]) => zeile(k, plus(n), art(n))).join('') + zeile('Ergebnis', plus(saldo(m)), `summe ${art(saldo(m))}`) : '<p>Die erste Abrechnung kommt nach einem Monat, also nach einer Minute.</p>');
    this.male('.v-saldo', verlauf(this.monate(v, (q) => { const [e, a] = kasse(q); return { y: saldo(q), mehr: `<span>Einnahmen</span> <b class="num">${plus(e)}</b><span>Ausgaben</span> <b class="num">${plus(-a)}</b>` }; }), { name: 'Monatsbilanz in Münzen', art: 'balken' }));
    this.male('.v-geld', verlauf(this.monate({ berichte: v.berichte.filter((q) => q.geld != null) }, (q) => ({ y: q.geld })), { name: 'Stadtkasse am Monatsende' }));
  }
  bevoelkerung(s, p, v) {
    this.el.querySelector('[data-regler=ration]').hidden = !gilt(s, 'verpflegung');
    const i = this.regler('ration', RATIONEN, v), iss = bedarf(v, i), S = sortenDa(p, s), zug = v.berichte.at(-1);
    this.male('[data-regler=ration] .folge', zeile('Nahrung je Monat', plus(-iss), art(-iss)) + zeile('Zufriedenheit', plus(RATIONEN[i].zuf), art(RATIONEN[i].zuf)) + zeile('Vorrat reicht für', iss > 0 ? `<span>${Math.min(99, Math.floor(p.food / iss))} Monate</span>` : '–', iss > 0 && p.food < iss * 2 ? 'rot' : '') + `<div><span>Sorten</span><span class="sorten">${S.map((k) => `<span>${sortenName(k)}</span>`).join(', ') || '<span>keine frischen</span>'}</span></div>`);
    this.male('.leute', zeile('Wohnraum', `${zahl(v.n)} / ${zahl(v.raum)}`, v.n > v.raum ? 'rot' : '') + (zug ? zeile('Zugezogen im letzten Monat', zahl(zug.zu)) + zeile('Fortgezogen im letzten Monat', zahl(zug.ab), zug.ab >= 0.5 ? 'rot' : '') : '') + this.aussicht(v));
    const ding = (k) => { const n = v.da?.[k] ?? 0; return `<span class="ding ${n >= 0.8 ? 'gut' : n >= 0.3 ? '' : 'rot'}">${dingName(k)}</span>`; };
    this.male('.schichten', '<div class="kopf"><span>Schicht</span><span>Bewohner</span><span>Grundbedürfnisse</span><span>Annehmlichkeiten</span><span>Aufstieg</span></div>' + SCHICHTEN.map((q, t) => { if (t > p.age && !v.raeume[t]) return ''; const G = liste(t, 'grund', p.age), L = liste(t, 'luxus', p.age), reif = mittel(v.da || {}, G) >= GENUG; return `<div><b>${q.name}</b><b class="num">${zahl(v.leute[t])} / ${zahl(v.raeume[t])}</b><span class="dinge">${G.map(ding).join('')}</span><span class="dinge fein">${L.map(ding).join('')}</span><span>${t > 3 ? '' : reif ? 'Darf aufsteigen' : 'Noch nicht reif'}</span></div>`; }).join(''));
    const da = new Set(s.buildings.filter((b) => b.owner === p.id && b.done).map((b) => b.type));
    this.male('.dienste', zaehltWeg(s) ? Object.keys(ANBIETER).filter((k) => ANBIETER[k].some((t) => (BUILDINGS[t].age || 0) <= p.age || da.has(t))).map((k) => { const n = k === 'wasser' ? v.nass ?? 0 : v.da?.[k] ?? 0, hat = ANBIETER[k].some((t) => da.has(t)); return `<button data-dienst="${k}" class="${n >= 0.8 ? 'gut' : n >= 0.3 ? '' : 'rot'}"><span>${dingName(k)}</span><i class="mess"><i style="transform:scaleX(${n.toFixed(2)})"></i></i><b class="num">${hat ? `${Math.round(n * 100)} %` : '–'}</b></button>`; }).join('') + '<p>Ein Klick zeigt auf der Karte, welche Häuser versorgt sind.</p>' : '<p>Jedes öffentliche Gebäude wirkt auf die ganze Stadt.</p>');
    this.male('.v-leute', verlauf(this.monate(v, (q) => ({ y: q.n })), { name: 'Einwohner am Monatsende' }));
  }
  /** Erwarteter Zuzug oder Fortzug bei der jetzigen Stimmung */
  aussicht(v) { const n = zuzug(v, 60); return zeile('Erwarteter Zuzug im Monat', zahl(Math.max(0, n)), n >= 0.5 ? 'gut' : '') + zeile('Erwarteter Fortzug im Monat', zahl(Math.max(0, -n)), n <= -0.5 ? 'rot' : ''); }
  zufrieden(s, p, v) {
    const q = stimmung(v.zuf), G = [...v.gruende].sort((a, b) => b[1] - a[1]), schlecht = G.filter((k) => k[1] < 0).reverse();
    this.male('.laune b', zahl(v.zuf)); this.male('.laune strong', q.name); this.male('.laune small', Math.abs(v.ziel - v.zuf) < 1 ? '<span>Die Stimmung ist stabil.</span>' : `<span>${v.ziel > v.zuf ? 'Steigt' : 'Sinkt'} auf ${Math.round(v.ziel)}</span>`);
    this.el.querySelector('.skala i').style.transform = `scaleX(${(v.zuf / 100).toFixed(3)})`; this.el.querySelector('.skala u').style.left = `${v.ziel}%`; this.el.querySelector('.laune').dataset.k = v.zuf >= 60 ? 'gut' : v.zuf < 40 ? 'rot' : '';
    this.male('.aussicht', this.aussicht(v) + (schlecht[0] ? zeile('Größtes Problem', `<span>${EINFLUSS[schlecht[0][0]]}</span>`, 'rot') : ''));
    const fehlt = SCHICHTEN.flatMap((_, t) => (v.leute[t] >= 0.5 ? liste(t, 'grund', p.age) : [])).filter((k) => (v.da?.[k] ?? 0) < GENUG), rat = [...schlecht.map((k) => RAT[k[0]]).filter(Boolean).slice(0, 3).map((t) => `<li>${t}</li>`), ...(fehlt.length ? [`<li><span>Es fehlt:</span> ${[...new Set(fehlt)].map((k) => `<b>${dingName(k)}</b>`).join(', ')}</li>`] : [])];
    this.male('.rat', `<h3>Vorschläge</h3>${rat.length ? `<ul>${rat.join('')}</ul>` : '<p>Zurzeit drückt nichts auf die Stimmung.</p>'}`);
    this.male('.gruende', `<li><span>Grundwert</span><b class="num">50</b></li>${G.map(([k, n]) => `<li class="${art(n)}"><span>${EINFLUSS[k]}</span><b class="num">${plus(n)}</b></li>`).join('')}<li class="summe"><span>Gesamt</span><b class="num">${zahl(v.ziel)}</b></li>`);
    this.male('.v-zuf', verlauf(this.monate(v, (m) => ({ y: m.zuf })), { name: 'Zufriedenheit am Monatsende', von: 0, bis: 100 }));
    const mess = (n) => `<i class="mess"><i style="transform:scaleX(${n.toFixed(2)})"></i></i><b class="num">${Math.round(n * 100)} %</b>`, stufe = (n) => (n >= 0.8 ? 'gut' : n >= 0.5 ? '' : 'rot');
    this.male('.nachschicht', '<div class="kopf"><span>Schicht</span><span>Grundbedürfnisse</span><span>Annehmlichkeiten</span></div>' + SCHICHTEN.map((k, t) => { if (v.leute[t] < 0.5) return ''; const L = liste(t, 'luxus', p.age), a = mittel(v.da || {}, liste(t, 'grund', p.age)), b = L.length ? mittel(v.da || {}, L) : 0; return `<div><b>${k.name}</b><span class="${stufe(a)}">${mess(a)}</span><span>${mess(b)}</span></div>`; }).join(''));
    this.male('.viertel', this.viertel(s, p));
    { const h = this.g.lage?.blatt() || ''; this.el.querySelector('.lagen').parentElement.hidden = !h; this.male('.lagen', h); }
  }
  /** Häuser nach ihrer Lage zum Stadtzentrum zusammengefasst: Versorgung mit Diensten und Wohnwert */
  viertel(s, p) {
    const H = s.buildings.filter((b) => b.owner === p.id && b.done && wohnraum(b) && b.type !== 'towncenter'), tc = s.buildings.find((b) => b.owner === p.id && b.type === 'towncenter') || H[0]; if (!H.length) return '<p>Noch keine Wohnhäuser.</p>';
    const T = {}; for (const h of H) { const x = h.x - tc.x, z = h.z - tc.z, k = Math.hypot(x, z) < 11 ? 'Stadtmitte' : VIERTEL[(Math.round(Math.atan2(z, x) / (Math.PI / 2)) + 4) % 4]; (T[k] ||= []).push(h); }
    const gut = (h) => { const L = liste(rang(h), 'grund', p.age).filter((k) => ANBIETER[k]); return L.length && h.vers ? L.reduce((n, k) => n + (h.vers[k] || 0), 0) / L.length : 1; }, wert = (h) => (h.reiz ? hausWert(h.reiz) : 50), schnitt = (L, f) => L.reduce((n, h) => n + f(h), 0) / L.length, mit = [zaehltWeg(s), zaehltReiz(s)];
    return `<div class="kopf"><span>Stadtteil</span><span>Häuser</span><span>${mit[0] ? 'Dienste' : ''}</span><span>${mit[1] ? 'Wohnwert' : ''}</span></div>` + ['Stadtmitte', 'Nordviertel', 'Ostviertel', 'Südviertel', 'Westviertel'].filter((k) => T[k]).map((k) => { const L = T[k], a = schnitt(L, gut), w = schnitt(L, wert); return `<div><button class="mini" data-hin="${Math.round(schnitt(L, (h) => h.x))},${Math.round(schnitt(L, (h) => h.z))}">${k}</button><b class="num">${L.length}</b><span class="${a >= 0.8 ? 'gut' : a < 0.5 ? 'rot' : ''}">${mit[0] ? `<b class="num">${Math.round(a * 100)} %</b>` : ''}</span><span class="${w >= 58 ? 'gut' : w < 42 ? 'rot' : ''}">${mit[1] ? `<b class="num">${Math.round(w)}</b>` : ''}</span></div>`; }).join('');
  }
  attraktiv(s, p, v) {
    const r = zaehltReiz(s) && v.reiz; if (!r) { this.male('.bild1', '<p>Das Stadtbild zählt in dieser Partie nicht.</p>'); return; } const wirkt = v.gruende.find((q) => q[0] === 'stadtbild')?.[1] || 0, B = s.buildings.filter((b) => b.owner === p.id && b.done);
    this.male('.bild1', zeile('Anziehungskraft', `${zahl(r.wert)} / 100`, r.wert >= 58 ? 'gut' : r.wert < 42 ? 'rot' : '') + zeile('Schönheit', plus(r.schoen), art(r.schoen)) + zeile('Rauch und Lärm', plus(-r.dreck), art(-r.dreck)) + zeile('Sehenswürdigkeiten', zahl(r.kultur)) + zeile('Häuser im Grünen', `${Math.round(r.gruen * 100)} %`));
    this.male('.bild2', zeile('Zufriedenheit', plus(wirkt), art(wirkt)) + zeile('Besucher je Monat', zahl(besucher(v))) + zeile('Einnahmen durch Besucher im letzten Monat', plus(v.berichte.at(-1)?.fremd || 0), art(v.berichte.at(-1)?.fremd || 0)));
    const zaehl = (f) => { const T = {}; for (const b of B) if (f(b)) T[b.type] = (T[b.type] || 0) + 1; return Object.entries(T); };
    this.male('.schoen', zaehl((b) => SCHOEN[b.type]).sort((a, b) => SCHOEN[b[0]][0] - SCHOEN[a[0]][0]).map(([t, n]) => `<div><span>${BUILDINGS[t].name}</span><b class="num">${n} × +${SCHOEN[t][0]}</b></div>`).join('') || '<p>Noch keine. Im Baumenü stehen sie unter Dekoration.</p>');
    this.male('.stoer', zaehl((b) => schmutz(b.def) && b.eff > 0).map(([t, n]) => [t, n, schmutz(BUILDINGS[t])]).sort((a, b) => b[2][0] - a[2][0]).map(([t, n, S]) => `<div class="rot"><span>${BUILDINGS[t].name}</span><b class="num">${n} × −${zahl(S[0])}</b></div>`).join('') || '<p>Kein laufender Betrieb stört die Nachbarn.</p>');
  }
}
