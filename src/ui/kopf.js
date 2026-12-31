// Kopfleiste: Münzen mit Monatsbilanz, Datum und Tempo, die vier Grundstoffe, Bevölkerung, freie Arbeitskräfte, Zufriedenheit, Zeitalter. Rechts darunter die einklappbare Warenübersicht.
import { RES, RES_NAME, AGES } from '../sim/data.js';
import { WARE, WAREN } from '../sim/bau.js';
import { aktiv, saldo, zuzug, stimmung } from '../sim/buerger.js';
import { bilanz } from '../sim/arbeit.js';
import { vorrat } from '../sim/wirtschaft.js';
import { ICON } from './icons.js';
import { name as tname } from './tasten.js';
import { zahl, plus, datum, kasse } from './zahlen.js';

const AUF = 'age-of-lands:warenleiste';
export const STOFFE = ['food', 'wood', 'stone', 'iron'];
export const wname = (g) => WAREN[g]?.name || RES_NAME[g];
export const bild = (g) => (RES.includes(g) ? ICON[g] : `<i class="w w-${g}"></i>`);

export class Kopf {
  constructor(game, el, rand) {
    this.g = game; this.el = el; const s = game.sim, tempo = !game.netz && !s.sb, sym = (g) => bild(g);
    el.innerHTML = `<div class="l"><button class="r" data-r="coin" data-tip="coin" aria-label="Münzen">${ICON.coin}<b class="num"></b><small class="num"></small><span id="saldo" class="num"></span></button>
      <div id="datum" data-tip="datum"><b></b><span class="num" id="time"></span></div>${tempo ? `<div id="gang" role="group" aria-label="Spieltempo"><button data-v="0" aria-label="Pause" data-tip="pause">${ICON.pause}</button><button data-v="1" aria-label="Normal">1×</button><button data-v="1.5" aria-label="Schnell">1,5×</button><button data-v="2" aria-label="Sehr schnell">2×</button></div>` : ''}</div>
      <div class="m" id="res">${STOFFE.map((g) => `<button class="r" data-r="${g}" data-tip="${g}" aria-label="${wname(g)}">${sym(g)}<b class="num"></b><small class="num"></small></button>`).join('')}</div>
      <div class="n"><button class="r" data-r="pop" data-tip="pop" aria-label="Bevölkerung">${ICON.pop}<b class="num"></b></button><button class="r" id="buerger" data-tip="buerger" aria-label="Einwohner">${ICON.gebaeude}<b class="num"></b></button><button class="r" id="idle" data-tip="idle" aria-label="Freie Arbeitskräfte">${ICON.idle}<b class="num"></b></button><button class="r" id="laune" data-tip="laune" aria-label="Zufriedenheit">${ICON.zufrieden}<b class="num"></b></button>
        <button id="age" data-tip="zeitalter" aria-label="Zeitalter"></button><button id="shipb" data-tip="ship" aria-label="Lieferungen">${ICON.ship}<b class="num"></b><i class="fort"><i></i></i></button><button id="dipb" data-tip="dip" aria-label="Mitspieler">${ICON.pact}</button><button id="statb" data-tip="statistik" aria-label="Statistik">${ICON.statistik}</button><button id="menub" data-tip="menue" aria-label="Menü">${ICON.menu}</button></div>`;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
      if (D.v != null) { game.sound.play('click'); if (D.v === '0') return game.pause(); game.speed = +D.v; if (game.paused) game.pause(); return this.takt(); }
      const S = game.stadt.statistik; if (D.r === 'coin') S.zeige('finanzen'); else if (D.r === 'pop') S.zeige('arbeit'); else if (D.r) { S.auf_ = D.r; S.zeige('produktion'); } else if (b.id === 'buerger') S.zeige('bevoelkerung'); else if (b.id === 'laune') S.zeige('zufrieden'); else if (b.id === 'statb') S.offen ? S.zu() : S.zeige();
      else if (b.id === 'age') { const tc = s.buildings.find((q) => q.owner === game.me && q.type === 'towncenter'); if (tc) { game.select([tc.id]); game.center(); } } else return; game.sound.play('click');
    });
    // Warenübersicht am rechten Rand: zu Beginn eingeklappt
    this.rand = rand; let auf = false; try { auf = localStorage.getItem(AUF) === '1'; } catch { /* Speicher gesperrt */ } this.auf = auf;
    rand.innerHTML = `<button class="griff" aria-label="Warenübersicht" title="Warenübersicht">${ICON.supply}<span>Waren</span><i></i></button><div class="vorraete"></div>`;
    rand.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; game.sound.play('click'); if (b.dataset.w) { game.stadt.statistik.auf_ = b.dataset.w; return game.stadt.statistik.zeige('produktion'); } if (b.dataset.eng) return game.stadt.statistik.zeige('arbeit'); this.auf = !this.auf; try { localStorage.setItem(AUF, this.auf ? '1' : '0'); } catch { /* gilt bis zum Neuladen */ } this.takt(); });
  }
  q(sel) { return ((this.N ||= {})[sel] ||= this.el.querySelector(sel)); }
  r(g) { return this.q(`[data-r=${g}]`); }
  takt() {
    const g = this.g, s = g.sim, p = g.p, t = Math.floor(s.tick / 20), set = (k, el, h) => g.set('k_' + k, el, h), w = { food: 0, wood: 0, coin: 0 }; let frei = 0; this.siedler = 0;
    for (const u of s.units) if (u.owner === g.me && u.type === 'settler') { this.siedler++; if (!u.order) frei++; else if (u.order.t === 'gather' && u.order.res) w[u.order.res]++; } this.frei = frei; this.sammler = w;
    for (const k of ['coin', ...STOFFE]) { const n = this.r(k); set(k, n.children[1], zahl(Math.floor(vorrat(p, k)))); if (w[k] != null) set('s' + k, n.children[2], w[k] ? String(w[k]) : ''); }
    const v = aktiv(s) && p.w.stadt && p.w.stadt.n >= 0 ? p.w.stadt : null, m = v?.berichte.at(-1), pn = this.r('pop'); this.v = v;
    set('pop', pn.children[1], p.popCap && p.popCap < 9999 ? `${p.pop}/${p.popCap}` : String(p.pop)); pn.classList.toggle('full', p.popCap > 0 && p.pop >= p.popCap);
    this.q('#saldo').hidden = !m; if (m) { const n = saldo(m); set('saldo', this.q('#saldo'), plus(n)); this.q('#saldo').className = `num ${Math.round(n) < 0 ? 'rot' : 'gut'}`; }
    this.q('#buerger').hidden = this.q('#laune').hidden = !v; if (v) { set('buerger', this.q('#buerger').children[1], `${zahl(v.n)}/${zahl(v.raum)}`); this.q('#buerger').classList.toggle('full', v.n > v.raum); const b = this.q('#laune').children[1]; set('laune', b, String(Math.round(v.zuf))); b.className = `num ${v.zuf >= 60 ? 'gut' : v.zuf < 40 ? 'rot' : ''}`; }
    set('idle', this.q('#idle').children[1], String(frei)); this.q('#idle').classList.toggle('wach', frei > 0);
    const d = datum(s); set('datum', this.q('#datum b'), `<span>${s.sb ? d.zeit : d.monat}</span>`); set('time', this.q('#time'), `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`);
    for (const b of this.el.querySelectorAll('#gang button')) b.setAttribute('aria-pressed', b.dataset.v === '0' ? g.paused : !g.paused && +b.dataset.v === g.speed);
    set('age', this.q('#age'), `${ICON['zeit' + p.age]}<span>${AGES[p.age].name}</span>${p.aging ? '<i class="fort"><i></i></i>' : ''}`); if (p.aging) { const b = s.buildings.find((o) => o.owner === g.me && o.queue?.[0]?.age), i = this.el.querySelector('#age .fort i'); if (b && i) i.style.transform = `scaleX(${(b.queue[0].t / b.queue[0].total).toFixed(3)})`; }
    set('ship', this.q('#shipb b'), p.ships ? String(p.ships) : ''); this.q('#shipb').classList.toggle('go', p.ships > 0); this.q('#shipb .fort i').style.transform = `scaleX(${Math.min(1, p.xp / s.xpNeed(p)).toFixed(3)})`;
    if (this.sek !== t || this.war !== this.auf) { this.sek = t; this.war = this.auf; this.waren(); }
  }
  waren() {
    const g = this.g, s = g.sim, p = g.p, R = this.rand, eng = s.buildings.filter((b) => b.owner === g.me && b.done && b.def.jobs && b.not && b.not !== 'umbau').length; R.classList.toggle('auf', this.auf); R.firstElementChild.setAttribute('aria-expanded', this.auf); g.set('k_eng', R.querySelector('.griff i'), eng ? String(eng) : '');
    const L = R.querySelector('.vorraete'); L.hidden = !this.auf; if (!this.auf) return; const da = WARE.filter((q) => p.w.lager[q] >= 1 || p.w.gemacht[q]).map((q) => [q, vorrat(p, q), bilanz(s, p, q)]);
    g.set('k_waren', L, (da.map(([q, n, [e, v]]) => { const d = Math.round(e - v); return `<button data-w="${q}" title="${wname(q)}">${bild(q)}<span>${wname(q)}</span><b class="num">${zahl(Math.floor(n))}</b><em class="num ${d < 0 ? 'rot' : d > 0 ? 'gut' : ''}">${d ? plus(d) : ''}</em></button>`; }).join('') || '<p>Noch keine Waren im Lager.</p>') + (eng ? `<button data-eng="1" class="eng"><span>Betriebe mit Problemen</span><b class="num">${eng}</b></button>` : ''));
  }
  /** Mangel: das fehlende Feld blitzt auf */
  blitz(g) { const n = this.el.querySelector(`[data-r=${g}]`); if (!n) return; n.classList.remove('low'); void n.offsetWidth; n.classList.add('low'); }
  tip(k) {
    const g = this.g, s = g.sim, p = g.p, v = this.v, z = (a, b, c = '') => `<div class="tz ${c}"><span>${a}</span><b class="num">${b}</b></div>`;
    if (k === 'coin') { const m = v?.berichte.at(-1), [e, a] = m ? kasse(m) : [0, 0]; return `<h3>Münzen</h3>${m ? `${z('Einnahmen im letzten Monat', plus(e), 'gut')}${z('Ausgaben im letzten Monat', plus(-a), 'rot')}` : v ? '<p>Die erste Abrechnung kommt am Monatsende.</p>' : ''}${z('Siedler in der Mine', this.sammler.coin)}`; }
    if (STOFFE.includes(k)) { const [e, a] = bilanz(s, p, k); return `<h3>${wname(k)}</h3>${z('Erzeugt je Minute', zahl(e))}${z('Verbraucht je Minute', zahl(a))}${this.sammler[k] != null ? z('Siedler bei der Arbeit', this.sammler[k]) : z('Lagerplatz', zahl(p.w.kap))}`; }
    if (k === 'pop') return `<h3>Bevölkerung</h3>${z('Siedler', this.siedler)}${z('Truppen und Schiffe', Math.max(0, p.pop - this.siedler))}<p>Wohnhäuser erhöhen die Grenze um 10, höchstens auf 200.</p>`;
    if (k === 'buerger') { const n = zuzug(v, 60); return `<h3>Einwohner</h3>${z('Wohnraum', `${zahl(v.n)} / ${zahl(v.raum)}`)}${z(n < 0 ? 'Fortzug je Monat' : 'Zuzug je Monat', zahl(Math.abs(n)), n < 0 ? 'rot' : 'gut')}`; }
    if (k === 'laune') return `<h3>Zufriedenheit</h3><p><b>${stimmung(v.zuf).name}</b></p>${[...v.gruende].sort((a, b) => a[1] - b[1]).slice(0, 1).filter((q) => q[1] < 0).map(([q, n]) => z(g.stadt.statistik.grund(q), plus(n), 'rot')).join('')}<p>Ein Klick zeigt alle Einflüsse.</p>`;
    if (k === 'datum') { const d = datum(s); return `<h3>${d.zeit}</h3>${s.sb ? '' : `<p><span>${d.monat}</span>, <span>Jahr ${d.jahr}</span></p>`}<p>Ein Monat dauert eine Minute. Am Monatsende rechnet die Stadtkasse ab.</p>`; }
    if (k === 'zeitalter') return `<h3>${AGES[p.age].name}</h3>${p.aging ? '<p>Der Aufstieg läuft.</p>' : p.age < 4 && s.nextAge(p) ? `<p>Der Aufstieg beginnt im Stadtzentrum.</p>` : ''}`;
    if (k === 'ship') return `<h3>Lieferungen (${tname('Tab')})</h3>${z('Erfahrung', `${zahl(p.xp)} / ${zahl(s.xpNeed(p))}`)}<p>Erfahrung durch Bauen, Ausbilden, Schätze und Siege schaltet Lieferungen aus der Heimat frei.</p>`;
    return { idle: `<h3>Freie Arbeitskräfte (${tname('Period')})</h3>Springt zum nächsten Siedler ohne Arbeit.`, dip: `<h3>Mitspieler (${tname('Comma')})</h3>Bündnisse, Tribut und Punktestand.`, statistik: `<h3>Statistik (${tname('F9')})</h3>Finanzen, Waren, Arbeitskräfte, Zufriedenheit und mehr.`, menue: '<h3>Menü (Esc)</h3>Speichern, Optionen, Partie verlassen.', pause: `<h3>Pause (${tname('KeyP')})</h3>Befehle sind weiterhin möglich.` }[k] || '';
  }
}
