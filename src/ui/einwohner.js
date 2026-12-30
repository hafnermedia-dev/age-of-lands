// Blatt „Einwohner“ der Wirtschaftsübersicht: Zufriedenheit mit allen Gründen, Steuern, Rationen, Zuzug und Monatskasse.
import { BUILDINGS } from '../sim/data.js';
import { SCHICHTEN, liste, dingName, GENUG, mittel } from '../sim/schichten.js';
import { STEUERN, RATIONEN, EINFLUSS, steuern, stimmung, bedarf, sortenDa, sortenName, saldo, aktiv } from '../sim/buerger.js';
import { ANBIETER, zaehltWeg } from '../sim/dienst.js';
import { zaehltReiz, besucher } from '../sim/reiz.js';
import { sprache } from '../sprache/sprache.js';

const zahl = (n) => (Math.round(n) || 0).toLocaleString(sprache()), plus = (n) => `${Math.round(n) > 0 ? '+' : ''}${zahl(n)}`, art = (n) => (Math.round(n) > 0 ? 'gut' : Math.round(n) < 0 ? 'rot' : '');
const regler = (k, name, L) => `<section data-regler="${k}"><h3>${name}</h3><div class="stell"><button class="mini" data-schritt="-1" aria-label="Weniger">−</button><input type="range" min="0" max="${L.length - 1}" step="1" aria-label="${name}"><button class="mini" data-schritt="1" aria-label="Mehr">+</button></div><p class="wahl"></p><div class="folge"></div></section>`;

export class Einwohner {
  /** el: Behälter, game: Spiel. Die Regler bleiben beim Auffrischen stehen, sonst ließen sie sich nicht ziehen. */
  constructor(el, game) {
    this.g = game; this.el = el; this.sig = {}; this.ruhe = {};
    el.innerHTML = `<div class="lage"><div class="laune"><b class="num"></b><div><strong></strong><span class="skala"><i></i><u></u></span><small></small></div></div><h3>Was die Stimmung bestimmt</h3><ul class="gruende"></ul></div><div class="amt">${regler('steuer', 'Steuern', STEUERN)}${regler('ration', 'Rationen', RATIONEN)}<section><h3>Einwohner</h3><div class="leute"></div></section><section><h3>Monatskasse</h3><div class="kasse"></div></section></div><section class="stand"><h3>Ereignisse</h3><div class="lagen"></div></section><section class="stand"><h3>Versorgung</h3><div class="dienste"></div></section><section class="stand"><h3>Stadtbild</h3><div class="bild amt"></div></section><section class="stand"><h3>Bevölkerungsschichten</h3><div class="schichten"></div></section>`;
    el.addEventListener('click', (e) => { const k = e.target.closest('[data-dienst]')?.dataset.dienst; if (!k) return; game.sound.play('click'); game.stadt.wirtschaft(false); game.select([]); game.versorgung.schalte(k); });
    el.addEventListener('click', (e) => { if (!e.target.closest('[data-fest]')) return; game.sound.play(game.cmd({ c: 'ereignis', k: 'fest' }) === false ? 'error' : 'coins'); this.zeige(); });
    el.addEventListener('input', (e) => { const s = e.target.closest('[data-regler]'); if (s) this.setze(s.dataset.regler, +e.target.value); });
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-schritt]'), s = b?.closest('[data-regler]'); if (s) { const i = s.querySelector('input'); i.value = +i.value + +b.dataset.schritt; this.setze(s.dataset.regler, +i.value); game.sound.play('click'); } });
  }
  setze(k, v) { if (this.g.p.w.stadt?.[k] === v) return; this.g.cmd({ c: 'stadt', k, v }); this.ruhe[k] = performance.now() + 1500; this.zeige(); }
  male(sel, html) { if (this.sig[sel] !== html) { this.sig[sel] = html; this.el.querySelector(sel).innerHTML = html; } }
  zeige() {
    const { sim: s, p } = this.g, v = p.w.stadt; if (!v || !aktiv(s) || v.n < 0) return;
    const zeile = (a, b, k = '') => `<div class="${k}"><span>${a}</span><b class="num">${b}</b></div>`, wert = {};
    for (const [k, L] of [['steuer', STEUERN], ['ration', RATIONEN]]) {
      const r = this.el.querySelector(`[data-regler=${k}] input`); if (!(this.ruhe[k] > performance.now())) r.value = v[k]; const i = (wert[k] = +r.value); r.style.setProperty('--v', (i / (L.length - 1)).toFixed(3));
      this.male(`[data-regler=${k}] .wahl`, `<strong>${L[i].name}</strong>`);
    }
    const st = steuern(v, wert.steuer), iss = bedarf(v, wert.ration), S = sortenDa(p, s), q = stimmung(v.zuf), zug = v.berichte.at(-1);
    this.male('[data-regler=steuer] .folge', zeile('Münzen je Monat', plus(st), art(st)) + zeile('Zufriedenheit', plus(STEUERN[wert.steuer].zuf), art(STEUERN[wert.steuer].zuf)));
    this.male('[data-regler=ration] .folge', zeile('Nahrung je Monat', plus(-iss), art(-iss)) + zeile('Zufriedenheit', plus(RATIONEN[wert.ration].zuf), art(RATIONEN[wert.ration].zuf)) + zeile('Vorrat reicht für', iss > 0 ? `<span>${Math.min(99, Math.floor(p.food / iss))} Monate</span>` : '–', iss > 0 && p.food < iss * 2 ? 'rot' : '') + `<div><span>Sorten</span><span class="sorten">${S.map((k) => `<span>${sortenName(k)}</span>`).join(', ') || '<span>keine frischen</span>'}</span></div>`);
    this.male('.laune b', zahl(v.zuf)); this.male('.laune strong', q.name); this.male('.laune small', Math.abs(v.ziel - v.zuf) < 1 ? '<span>Die Stimmung ist stabil.</span>' : `<span>${v.ziel > v.zuf ? 'Steigt' : 'Sinkt'} auf ${Math.round(v.ziel)}</span>`);
    this.el.querySelector('.skala i').style.transform = `scaleX(${(v.zuf / 100).toFixed(3)})`; this.el.querySelector('.skala u').style.left = `${v.ziel}%`; this.el.querySelector('.laune').dataset.k = v.zuf >= 60 ? 'gut' : v.zuf < 40 ? 'rot' : '';
    this.male('.gruende', `<li><span>Grundwert</span><b class="num">50</b></li>${[...v.gruende].sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li class="${art(n)}"><span>${EINFLUSS[k]}</span><b class="num">${plus(n)}</b></li>`).join('')}`);
    { const h = this.g.lage?.blatt() || ''; this.el.querySelector('.lagen').parentElement.hidden = !h; this.male('.lagen', h); }
    const ding = (k) => { const n = v.da?.[k] ?? 0; return `<span class="ding ${n >= 0.8 ? 'gut' : n >= 0.3 ? '' : 'rot'}">${dingName(k)}</span>`; };
    const da = new Set(s.buildings.filter((b) => b.owner === p.id && b.done).map((b) => b.type)), reiz = zaehltReiz(s) && v.reiz;
    this.male('.dienste', zaehltWeg(s) ? Object.keys(ANBIETER).filter((k) => ANBIETER[k].some((t) => (BUILDINGS[t].age || 0) <= p.age || da.has(t))).map((k) => { const n = k === 'wasser' ? v.nass ?? 0 : v.da?.[k] ?? 0, hat = ANBIETER[k].some((t) => da.has(t)); return `<button data-dienst="${k}" class="${n >= 0.8 ? 'gut' : n >= 0.3 ? '' : 'rot'}"><span>${dingName(k)}</span><i class="mess"><i style="transform:scaleX(${n.toFixed(2)})"></i></i><b class="num">${hat ? `${Math.round(n * 100)} %` : '–'}</b></button>`; }).join('') + '<p>Ein Klick zeigt auf der Karte, welche Häuser versorgt sind.</p>' : '<p>Jedes öffentliche Gebäude wirkt auf die ganze Stadt.</p>');
    this.el.querySelector('.bild').parentElement.hidden = !reiz; if (reiz) this.male('.bild', `<div>${zeile('Anziehungskraft', zahl(reiz.wert), reiz.wert >= 58 ? 'gut' : reiz.wert < 42 ? 'rot' : '')}${zeile('Schönheit', plus(reiz.schoen))}${zeile('Rauch und Lärm', plus(-reiz.dreck), art(-reiz.dreck))}</div><div>${zeile('Häuser im Grünen', `${Math.round(reiz.gruen * 100)} %`)}${zeile('Sehenswürdigkeiten', zahl(reiz.kultur))}${zeile('Besucher je Monat', zahl(besucher(v)))}</div><p><button class="mini" data-dienst="reiz">Wohnwert auf der Karte zeigen</button></p>`);
    this.male('.schichten', SCHICHTEN.map((q, t) => { if (t > p.age && !v.raeume[t]) return ''; const G = liste(t, 'grund', p.age), L = liste(t, 'luxus', p.age), reif = mittel(v.da || {}, G) >= GENUG; return `<div><b>${q.name}</b><b class="num">${zahl(v.leute[t])} / ${zahl(v.raeume[t])}</b><span class="dinge">${G.map(ding).join('')}</span><span class="dinge fein">${L.map(ding).join('')}</span><span>${t > 3 ? '' : reif ? 'Darf aufsteigen' : 'Noch nicht reif'}</span></div>`; }).join('').replace(/^/, '<div class="kopf"><span>Schicht</span><span>Bewohner</span><span>Grundbedürfnisse</span><span>Annehmlichkeiten</span><span>Aufstieg</span></div>'));
    this.male('.leute', zeile('Wohnraum', `${zahl(v.n)} / ${zahl(v.raum)}`, v.n > v.raum ? 'rot' : '') + (zug ? zeile('Zugezogen im letzten Monat', zahl(zug.zu)) + zeile('Fortgezogen im letzten Monat', zahl(zug.ab), zug.ab >= 0.5 ? 'rot' : '') : ''));
    this.male('.kasse', zug ? zeile('Steuern', plus(zug.steuer), art(zug.steuer)) + (zug.bank ? zeile('Bank und Verwaltung', plus(zug.bank), art(zug.bank)) : '') + zeile('Verkauf an Einwohner', plus(zug.handel), art(zug.handel)) + (zug.fremd >= 0.5 ? zeile('Besucher', plus(zug.fremd), 'gut') : '') + zeile('Unterhalt der Gebäude', plus(-zug.unterhalt), art(-zug.unterhalt)) + (zug.diebstahl >= 0.5 ? zeile('Diebstahl', plus(-zug.diebstahl), 'rot') : '') + (zug.pluenderung ? zeile('Plünderung', plus(-zug.pluenderung), 'rot') : '') + zeile('Ergebnis', plus(saldo(zug)), `summe ${art(saldo(zug))}`) : '<p>Der erste Bericht kommt nach einem Monat, also nach einer Minute.</p>');
  }
}
