// Ereignisse in der Anzeige: laufende Lagen und offene Fragen unter der Kopfleiste, Meldungen, Abschnitt im Blatt „Einwohner“.
import { WAREN } from '../sim/bau.js';
import { RESOURCES } from '../sim/data.js';
import { EREIGNIS, zaehltEreignis, festKosten, festGrund } from '../sim/ereignis.js';

const MONAT = 1200, ware = (g) => WAREN[g]?.name || RESOURCES[g]?.name || g;
/** Was eine Frage kostet und bringt */
const angebot = (e) => (e.k === 'haendler' ? `<p class="handel"><span>${e.n} × ${ware(e.g)}</span><b class="num">${e.preis} Münzen</b></p>` : e.k === 'blockade' ? `<p class="handel"><span>Lösegeld</span><b class="num">${e.preis} Münzen</b></p>` : e.k === 'fluechtlinge' ? `<p class="handel"><span>Neue Einwohner</span><b class="num">${e.n}</b></p>` : '');
const text = (e) => (e.k === 'knapp' ? `<span>${EREIGNIS.knapp.text}</span> <b>${ware(e.g)}</b>` : `<span>${EREIGNIS[e.k].text}</span>`);

export class Lage {
  constructor(game, el) {
    this.g = game; this.el = el; this.sig = ''; this.zu = new Set(); el.classList.toggle('sandkasten', !!game.sim.sb);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; game.sound.play('click');
      if (b.dataset.k) { this.antwort(b.dataset.k, b.dataset.ja === '1'); return; }
      if (b.dataset.klapp) { const k = b.dataset.klapp; if (b.classList.contains('klapp')) this.zu.add(k); else { this.zu.delete(k); this.vorn = k; } this.sig = ''; this.takt(); return; }
      if (b.dataset.lage) { game.stadt.blatt = 'leute'; game.stadt.wirtschaft(true); }
    });
  }
  antwort(k, ja) { if (this.g.cmd({ c: 'ereignis', k, ja }) === false) this.g.sound.play('error'); this.sig = ''; }
  /** Laufende Lagen des eigenen Volks, dazu die Brände */
  liste() { const { sim: s, p, me } = this.g; if (!zaehltEreignis(s) || !p.w.er) return []; const n = s.buildings.reduce((q, b) => q + (b.owner === me && b.brand ? 1 : 0), 0); return [...(n ? [{ k: 'brand', n }] : []), ...p.w.er.aktiv]; }
  takt() {
    const s = this.g.sim, L = this.liste(), sig = L.map((e) => [e.k, e.frage, e.n, e.frage || e.k === 'brand' ? 0 : Math.ceil((e.bis - s.tick) / 60), e.frage && this.g.p.coin < (e.preis || 0)]).join('|') + [...this.zu]; if (sig === this.sig) return this.balken(L); this.sig = sig; this.el.hidden = !L.length;
    const F = L.filter((e) => e.frage && !this.zu.has(e.k)), offen = F.find((e) => e.k === this.vorn) || F[0]; // immer nur eine Frage aufgeschlagen, die übrigen stehen in der Reihe
    this.el.innerHTML = `<div class="reihe">${L.filter((e) => e !== offen).map((e) => { const E = EREIGNIS[e.k]; return `<button ${e.frage ? `data-klapp="${e.k}"` : 'data-lage="1"'} class="${E.schlecht ? 'rot' : 'gut'}"><span>${e.k === 'brand' && e.n > 1 ? `${e.n} Gebäude brennen` : E.name}</span>${E.dauer && e.bis ? `<i data-von="${e.von}" data-bis="${e.bis}"></i>` : ''}</button>`; }).join('')}</div>${(offen ? [offen] : []).map((e) => { const E = EREIGNIS[e.k], arm = this.g.p.coin < (e.preis || 0); return `<section class="paper"><button class="klapp" data-klapp="${e.k}" aria-label="Später entscheiden">–</button><h3>${E.name}</h3><p>${text(e)}</p>${angebot(e)}<div><button class="mini act" data-k="${e.k}" data-ja="1" ${arm ? 'disabled' : ''}>${E.frage.ja}</button><button class="mini" data-k="${e.k}" data-ja="0">${E.frage.nein}</button></div><i data-von="${e.von}" data-bis="${e.bis}"></i></section>`; }).join('')}`; this.balken();
  }
  balken() { const t = this.g.sim.tick; for (const i of this.el.querySelectorAll('i[data-bis]')) i.style.transform = `scaleX(${Math.max(0, Math.min(1, (i.dataset.bis - t) / (i.dataset.bis - i.dataset.von))).toFixed(3)})`; }
  event(e) {
    if (e.p !== this.g.me) return true; const E = EREIGNIS[e.k], { sound } = this.g, sag = (t, bad) => this.g.log(t, bad, e.x != null ? e : undefined); if (e.x != null) this.g.map.ping(e.x, e.z, '#ffb347');
    if (e.k === 'brand') { sound.play(e.geloescht ? 'done' : e.verloren ? 'alert' : 'bell'); sag(e.geloescht ? 'Das Feuer ist gelöscht.' : e.verloren ? 'Ein Gebäude ist niedergebrannt.' : e.mehr ? 'Das Feuer greift über!' : E.text, !e.geloescht); return true; }
    if (e.an) { sound.play(E.schlecht ? 'alert' : 'done'); this.zu.delete(e.k); sag(E.text, E.schlecht); if (e.k === 'goldfund') this.g.log(`Goldfund: ${e.n} Münzen`); }
    else if (e.ja) { sound.play('coins'); this.g.log(e.k === 'haendler' ? `Gekauft: ${e.n} × ${ware(e.g)}` : e.k === 'fluechtlinge' ? `Neue Einwohner: ${e.n}` : 'Die Seewege sind wieder frei.'); }
    else if (e.aus && !E.frage) this.g.log(`Vorüber: ${E.name}`); return true;
  }
  /** Abschnitt im Blatt „Einwohner“ */
  blatt() {
    const { sim: s, p } = this.g; if (!zaehltEreignis(s) || !p.w.er) return ''; const K = festKosten(p), grund = festGrund(s, p), v = p.w.stadt;
    const L = this.liste().map((e) => [EREIGNIS[e.k], e]), stand = [...(v.hunger >= 0.3 ? [['Hungersnot', 'Die Einwohner hungern und werden unzufrieden. Beschafft Nahrung oder senkt die Ration.']] : []), ...(s.buildings.some((b) => b.owner === p.id && b.streik) ? [['Streik', 'Betriebe stehen still, bis die Stimmung steigt.']] : [])];
    return `${stand.map(([n, t]) => `<div class="rot"><b>${n}</b><span>${t}</span></div>`).join('')}${L.map(([E, e]) => `<div class="${E.schlecht ? 'rot' : 'gut'}"><b>${E.name}</b><span>${text(e)}</span>${E.dauer && e.bis ? `<small class="num">${((n) => (n < 2 ? '1 Monat' : `${n} Monate`))(Math.ceil((e.bis - s.tick) / MONAT))}</small>` : ''}</div>`).join('') || (stand.length ? '' : '<p>Zurzeit ist alles ruhig.</p>')}<div class="fest"><button class="mini" data-fest="1" ${grund ? 'disabled' : ''}>Volksfest veranstalten</button><span><span>Kosten:</span> <b class="num">${K.food}</b> <span>Nahrung</span>, <b class="num">${K.coin}</b> <span>Münzen</span></span>${grund ? `<small>${grund}</small>` : '<small>Hebt die Zufriedenheit einen Monat lang um 15.</small>'}</div>`;
  }
}
