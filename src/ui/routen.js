// Blatt „Handelsrouten“ in der Wirtschaftsübersicht: Häfen, Schiffe, Aus- und Einfuhr je Route, Erlöse und Kurse in Übersee.
import { RES, RES_NAME } from '../sim/data.js';
import { WAREN } from '../sim/bau.js';
import { UEBERSEE, SEEWERT, seePreis, haefen, flotte, haelt, gewinn, zaehltSee } from '../sim/see.js';
import { vorrat } from '../sim/wirtschaft.js';
import { laeuft } from '../sim/ereignis.js';
import { sprache } from '../sprache/sprache.js';
import { ICON } from './icons.js';

const name = (g) => WAREN[g]?.name || RES_NAME[g], bild = (g) => (RES.includes(g) ? ICON[g] : `<i class="w w-${g}"></i>`);
const WARTET = { pause: 'Angehalten', blockade: 'Freibeuter sperren die Seewege', leer: 'Keine Ware gewählt', ware: 'Wartet: Vorrat zu klein zum Ausfahren', voll: 'Wartet: Einfuhr hat den Höchstbestand erreicht', geld: 'Wartet: zu wenig Münzen für den Einkauf', hafen: 'Kein Hafen' };

export class Routen {
  constructor(el, game) {
    this.el = el; this.g = game; this.sig = '';
    el.addEventListener('change', (e) => { const t = e.target, r = +t.closest('[data-route]')?.dataset.route; if (!r) return; const R = this.route(r); if (!R) return; if (t.dataset.f === 'ziel') this.tu({ k: 'ziel', id: r, v: t.value }); else if (t.dataset.f) this.tu({ k: t.dataset.f, id: r, g: t.value || null, n: R[t.dataset.f]?.[t.dataset.f === 'aus' ? 'min' : 'max'] }); t.blur(); });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const D = b.dataset, id = +b.closest('[data-route]')?.dataset.route, R = this.route(id);
      if (D.neu) return this.neu(D.neu); if (!R) return; if (D.k === 'menge') { const f = D.f, q = R[f], n = q[f === 'aus' ? 'min' : 'max'], d = +D.d * (e.shiftKey ? 100 : 20); return this.tu({ k: f, id, g: q.g, n: Math.max(0, n + d) }); }
      if (D.k === 'schiff') return this.tu({ k: 'schiff', id, d: +D.d }); if (D.k === 'weg' || D.k === 'an') return this.tu({ k: D.k, id });
      if (D.k === 'zeig') { const u = flotte(this.g.sim, this.g.me, R).find((q) => !q.fern), h = this.g.sim.get(R.hafen); if (u || h) { this.g.stadt.wirtschaft(false); this.g.select([(u || h).id]); this.g.view.focus((u || h).x, (u || h).z); } }
    });
  }
  route(id) { return this.g.p.w.routen?.find((r) => r.id === id); }
  tu(c) { const ok = this.g.cmd({ c: 'route', ...c }) !== false; this.g.sound.play(ok ? 'click' : 'error'); this.sig = ''; setTimeout(() => this.zeige(), 60); return ok; }
  /** Vorschlag: die Ware, von der am meisten übrig ist, und keine Einfuhr */
  neu(ziel) { const p = this.g.p, s = this.g.sim, g = Object.keys(UEBERSEE[ziel].will).map((q) => [q, vorrat(p, q) * seePreis(s, p, ziel, q, false)]).sort((a, b) => b[1] - a[1])[0]; this.tu({ k: 'neu', ziel, aus: g[1] > 0 ? g[0] : null, min: RES.includes(g[0]) ? 500 : 20 }); }

  zeige() {
    if (this.el.contains(document.activeElement) && document.activeElement.matches('select')) return; const g = this.g, s = g.sim, p = g.p, zahl = (n) => Math.round(n).toLocaleString(sprache()), H = haefen(s, p.id), L = p.w.routen || [], U = s.units.filter((u) => u.owner === p.id && u.def.see), hd = U.filter((u) => u.def.laden), frei = hd.filter((u) => !u.rt).length, krieg = U.filter((u) => u.type === 'fregatte').length, block = laeuft(p, 'blockade');
    const wahl = (r, f) => { const M = UEBERSEE[r.ziel][f === 'aus' ? 'will' : 'hat'], q = r[f], fest = f === 'aus' ? 'min' : 'max'; return `<div class="rw"><b>${f === 'aus' ? 'Ausfuhr' : 'Einfuhr'}</b><select data-f="${f}" aria-label="${f === 'aus' ? 'Ausfuhr' : 'Einfuhr'}"><option value="">Nichts</option>${Object.keys(M).map((w) => `<option value="${w}" ${q?.g === w ? 'selected' : ''}>${name(w)}</option>`).join('')}</select>${q ? `<span class="wa">${bild(q.g)}<b class="num">${zahl(vorrat(p, q.g))}</b></span><span class="kurs"><span>Preis</span> <b class="num">${seePreis(s, p, r.ziel, q.g, f === 'ein').toLocaleString(sprache(), { maximumFractionDigits: 1 })}</b></span><span class="grenze"><span>${f === 'aus' ? 'Mindestbestand' : 'Höchstbestand'}</span><button class="mini" data-k="menge" data-f="${f}" data-d="-1" aria-label="Weniger">−</button><b class="num">${zahl(q[fest])}</b><button class="mini" data-k="menge" data-f="${f}" data-d="1" aria-label="Mehr">+</button></span>` : `<small>${f === 'aus' ? 'Das Schiff fährt leer hin.' : 'Das Schiff kommt nur mit Münzen zurück.'}</small>`}</div>`; };
    const karte = (r) => {
      const F = flotte(s, p.id, r), see = F.filter((u) => u.fern || u.order?.st === 'hin').length, da = F.find((u) => !u.fern && u.order?.st !== 'hin'), w = F.length ? (see === F.length ? '' : da?.warte || haelt(s, p, r, da)) : '', G = gewinn(r), st = !H.length ? 'Kein Hafen' : !r.an ? 'Angehalten' : !F.length ? 'Kein Schiff zugeteilt' : w ? WARTET[w] : see === F.length ? 'Auf hoher See' : 'Unterwegs';
      return `<section class="route ${w && w !== 'pause' ? 'halt' : ''}" data-route="${r.id}"><header><select data-f="ziel" aria-label="Zielhafen">${Object.keys(UEBERSEE).map((z) => `<option value="${z}" ${z === r.ziel ? 'selected' : ''}>${UEBERSEE[z].name}</option>`).join('')}</select><span class="stand">${st}</span><span class="flotte"><span>Schiffe</span><button class="mini" data-k="schiff" data-d="-1" aria-label="Schiff abziehen" ${F.length ? '' : 'disabled'}>−</button><b class="num">${F.length}</b><button class="mini" data-k="schiff" data-d="1" aria-label="Schiff zuteilen" ${hd.length > F.length ? '' : 'disabled'}>+</button></span></header>${wahl(r, 'aus')}${wahl(r, 'ein')}
        <footer><span><span>Fahrten</span> <b class="num">${r.fahrten || 0}</b></span><span><span>Erlös</span> <b class="num">${zahl(r.erloes || 0)}</b></span><span><span>Einkauf</span> <b class="num">${zahl(r.kosten || 0)}</b></span>${r.versenkt ? `<span class="rot"><span>Versenkt</span> <b class="num">${r.versenkt}</b></span>` : ''}<span class="${G < 0 ? 'rot' : 'gut'}"><span>Bilanz</span> <b class="num">${G > 0 ? '+' : G < 0 ? '−' : ''}${zahl(Math.abs(G))}</b></span><button class="mini" data-k="zeig">Zeigen</button><button class="mini" data-k="an">${r.an ? 'Anhalten' : 'Fortsetzen'}</button><button class="mini" data-k="weg">Auflösen</button></footer></section>`;
    };
    const ware = (z, g2, kauf) => `<span class="wa" title="${name(g2)}">${bild(g2)}<b class="num">${seePreis(s, p, z, g2, kauf).toLocaleString(sprache(), { maximumFractionDigits: 1 })}</b></span>`, kein = !zaehltSee(s) ? 'Der Seehandel ist in dieser Partie abgeschaltet.' : !H.length ? 'Baut zuerst einen Hafen am Ufer.' : !hd.length ? 'Baut in der Werft ein Handelsschiff.' : '';
    const h = `<div class="werte seewerte"><div><span>Häfen</span><b class="num">${H.length}</b></div><div><span>Handelsschiffe</span><b class="num">${hd.length}</b></div><div class="${frei ? 'rot' : ''}"><span>Ohne Route</span><b class="num">${frei}</b></div><div><span>Fregatten</span><b class="num">${krieg}</b></div></div>${kein ? `<p class="hin"><b>${kein}</b></p>` : ''}${block ? `<p class="hin rot"><b>Freibeuter sperren die Seewege.</b> <span>${SEEWERT.eskorte} Fregatten vertreiben sie.</span></p>` : ''}${L.map(karte).join('')}
      <h3>Überseehäfen</h3><div class="ziele">${Object.entries(UEBERSEE).map(([z, Z]) => `<section><h4>${Z.name}</h4><p>${Z.text}</p><p><span>Fahrzeit</span> <b class="num">${Z.fahrt * 2} s</b></p><div><b>Sucht</b> ${Object.keys(Z.will).map((q) => ware(z, q, false)).join('')}</div><div><b>Bietet</b> ${Object.keys(Z.hat).map((q) => ware(z, q, true)).join('')}</div><button class="mini" data-neu="${z}" ${H.length && zaehltSee(s) && L.length < SEEWERT.routen ? '' : 'disabled'}>Route anlegen</button></section>`).join('')}</div>`;
    if (h !== this.sig) { this.sig = h; const y = this.el.scrollTop; this.el.innerHTML = h; this.el.scrollTop = y; }
  }
}
/** Zeile zur Auswahl eines Schiffs */
export function schiffText(g, u) {
  if (!u.def.see || u.owner !== g.me || !u.def.laden) return ''; const r = g.p.w.routen?.find((q) => q.id === u.rt); if (!r) return '<p><b>Ohne Route.</b> Legt unter Wirtschaft, Handelsrouten eine an.</p>';
  return `<div class="stats"><span>Ziel <b>${UEBERSEE[r.ziel].name}</b></span>${u.lad ? `<span class="wa">${bild(u.lad.g)}<b class="num">${u.lad.n}</b></span>` : ''}</div>${u.warte && u.order?.st === 'kai' ? `<p>${WARTET[u.warte]}</p>` : ''}`;
}
/** Befehle für Handelsschiffe */
export function seeBefehle(g, l, out) {
  const L = l.filter((u) => u.def.laden); if (!L.length) return; const R = g.p.w.routen || [];
  out[0] = { icon: 'ship', name: 'Handelsrouten', desc: 'Öffnet das Blatt mit allen Routen, Kursen und Erlösen.', fn: () => { g.stadt.blatt = 'routen'; g.stadt.wirtschaft(true); } };
  out[1] = { icon: 'patrol', name: 'Route aufnehmen', desc: 'Das Schiff fährt von selbst auf der Route mit den wenigsten Schiffen.', why: R.length ? '' : 'Legt zuerst eine Handelsroute an', fn: () => { const h = haefen(g.sim, g.me)[0]; if (h && g.cmd({ c: 'smart', ids: L.map((u) => u.id), t: h.id, x: h.x, z: h.z })) g.sound.play('order'); } };
}
