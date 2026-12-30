// Baumenü: Kategorienleiste am unteren Rand, darüber die aufklappbare Lade mit Karten, Suche und Vorschau. Dazu die Zusatzzeilen für ausgewählte Gebäude. Alles kommt aus dem Register in src/sim/bau.js.
import { RES, RES_NAME, AGES, UNITS, TECHS, BUILDINGS, BUILD_ORDER } from '../sim/data.js';
import { NEU, WAREN, WARE, STUFEN } from '../sim/bau.js';
import { eigene, istLager, liegt } from '../sim/lager.js';
import { vorrat, naechste, ausbauGrund, stufe, baubar, hatWaren } from '../sim/wirtschaft.js';
import { sprache, uebersetze } from '../sprache/sprache.js';
import { ICON } from './icons.js';
import { SCHICHTEN, dingName, liste as bedarfe } from '../sim/schichten.js';
import { aktiv, rang, wohnraum, RATIONEN, bedarf } from '../sim/buerger.js';
import { LAST, VORRANG } from '../sim/arbeit.js';
import { gefahr, zaehltUnfall } from '../sim/unfall.js';
import { Statistik, NOT } from './statistik.js';
import { GRUPPEN } from './zahlen.js';
import { WEGE, bau } from './versorgung.js';
import { DIENST, ANBIETER, plaetze, zaehltWeg } from '../sim/dienst.js';
import { SCHOEN, schmutz, hausWert, zaehltReiz } from '../sim/reiz.js';
import { FRUCHT, fruechte, TOT, GEHACKT, WAECHST, REIF } from '../sim/feld.js';

const bildFrucht = (k) => `${import.meta.env?.BASE_URL ?? '/'}assets/icons/fruechte/${k}.webp`;

const LIEB = 'age-of-lands:favoriten', GRUND = ['house', 'market', 'lumber', 'farm', 'well', 'depot', 'barracks', 'stable', 'tower', 'mill', 'wall', 'post', 'weg1'], ALLES = [...BUILD_ORDER, ...Object.keys(WEGE)];
const WEG = Object.fromEntries(WARE.map((g) => [g, Object.keys(NEU).filter((k) => NEU[k].aus?.[g])])), ZIEL = Object.fromEntries(WARE.map((g) => [g, Object.keys(NEU).filter((k) => NEU[k].ein?.[g])]));
export const wname = (g) => WAREN[g]?.name || RES_NAME[g];
const liste = (o, n = 1) => Object.entries(o || {}).map(([g, k]) => `<span class="wa">${RES.includes(g) ? ICON[g] : `<i class="w w-${g}"></i>`}<b class="num">${(Math.round(k * n * 10) / 10).toLocaleString(sprache())}</b> <span>${wname(g)}</span></span>`).join('');

/** Kette vom ersten Rohstoff bis zum Abnehmer, immer über den einfachsten Betrieb */
export function kette(type) {
  const vor = [], nach = [], gesehen = new Set([type]); let k = type;
  for (let g; (g = Object.keys(NEU[k]?.ein || {})[0]) && vor.length < 6; ) { const e = WEG[g]?.find((q) => !gesehen.has(q)); vor.unshift([e, g]); if (!e) break; gesehen.add(e); k = e; }
  k = type; for (let g; (g = Object.keys(NEU[k]?.aus || {})[0]) && nach.length < 6; ) { const e = WAREN[g]?.bedarf || !ZIEL[g] ? null : ZIEL[g].find((q) => !gesehen.has(q)); nach.push([g, e]); if (!e) break; gesehen.add(e); k = e; }
  return { vor, nach };
}

export class Stadt {
  constructor(game) {
    this.g = game; this.kat = 'lieb'; this.unter = ''; this.such = ''; this.neu = new Set(); this.zuletzt = []; this.wahl = null; let l = null; try { l = JSON.parse(localStorage.getItem(LIEB)); } catch { /* Speicher gesperrt */ } this.lieb = new Set(Array.isArray(l) ? l.filter(bau) : GRUND);
    this.bau = game.root.querySelector('#bau'); this.leiste = game.root.querySelector('#leiste'); this.statistik = new Statistik(game, game.root.querySelector('#wirt'));
    this.leiste.innerHTML = `<button data-k="lieb" data-gruppe="Lieblinge"><b class="stern">★</b></button>${Object.entries(GRUPPEN).map(([k, [n, i]]) => `<button data-k="${k}" data-gruppe="${n}">${ICON[i]}</button>`).join('')}<button data-k="alle" data-gruppe="Alle Gebäude, Suche">${ICON.inspektor}</button><button data-k="werk" data-gruppe="Bauwerkzeuge">${ICON.werkzeug}</button>`; for (const b of this.leiste.children) b.setAttribute('aria-label', b.dataset.gruppe);
    this.leiste.addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.k; if (!k) return; game.sound.play('click'); if (k === 'werk') return game.werkzeuge.auf(); if (!this.bau.hidden && this.kat === k) return this.auf(false); this.kat = k; this.unter = ''; this.such = ''; this.auf(true); if (k === 'alle') this.bau.querySelector('input').focus(); });
    this.bau.addEventListener('click', (e) => this.klick(e)); this.bau.addEventListener('input', (e) => { if (e.target.matches('input')) { this.such = e.target.value.trim().toLowerCase(); this.karten(); } });
    for (const ev of ['pointerover', 'focusin']) this.bau.addEventListener(ev, (e) => { const t = e.target.closest('[data-t]')?.dataset.t; if (t && t !== this.wahl) { this.wahl = t; this.neu.delete(t); this.info(); } });
  }
  zeitalter(a) { for (const t in NEU) if (NEU[t].age === a) this.neu.add(t); this.grund = null; if (!this.bau.hidden) this.auf(true); }
  /** Was ein neues Zeitalter bringt: Bilder der Gebäude und Einheiten, Zahl der Forschungen */
  freigabe(a) {
    const g = this.g, B = BUILD_ORDER.filter((t) => BUILDINGS[t].age === a), U = Object.keys(UNITS).filter((t) => UNITS[t].age === a && Object.values(BUILDINGS).some((b) => b.trains?.includes(t))), n = Object.values(TECHS).filter((t) => t.age === a).length;
    return `<div class="frei">${[...B.map((t) => [t, BUILDINGS[t].name]), ...U.map((t) => [t, UNITS[t].name])].map(([t, q], i) => `<img src="${g.pics[t]}" alt="${q}" title="${q}" style="animation-delay:${(0.7 + i * 0.09).toFixed(2)}s">`).join('')}</div><p>${B.length} neue Gebäude, ${U.length} neue Einheiten, ${n} neue Forschungen</p>`;
  }
  /** Belegung der Schnellwahl: Lieblinge, höchstens 13 */
  schnell() { return ALLES.filter((t) => this.lieb.has(t)).slice(0, 13); }
  // ---------- Baumenü ----------
  auf(an = this.bau.hidden) {
    this.bau.hidden = !an; for (const b of this.leiste.children) if (b.dataset.k !== 'werk') b.setAttribute('aria-pressed', an && b.dataset.k === this.kat); if (!an) return; this.statistik.zu(); const g = this.g; if (g.mode) g.setMode(null); g.el.tip.hidden = true;
    const G = GRUPPEN[this.kat], L = ALLES.filter((t) => t !== 'gate'), U = G ? Object.entries(G[2]).filter(([k]) => L.some((t) => bau(t).kat === k)) : [], reiter = G ? (U.length > 1 ? [['', 'Alle'], ...U] : []) : [['lieb', 'Lieblinge'], ['zuletzt', 'Zuletzt gebaut'], ['neu', 'Neu freigeschaltet'], ['alle', 'Alle Gebäude']];
    this.bau.innerHTML = `<header><h2>${G ? G[0] : 'Bauen'}</h2><nav>${reiter.map(([k, t]) => `<button class="reiter" data-u="${k}" aria-pressed="${(G ? this.unter : this.kat) === k}"><span>${t}</span></button>`).join('')}</nav><input type="search" placeholder="Gebäude suchen" aria-label="Gebäude suchen" value="${this.such.replace(/"/g, '')}"><button class="schluss" data-zu="1" aria-label="Schließen">${ICON.zu}</button></header><div class="karten"></div><aside></aside>`; this.karten(); if (!this.auswahl().includes(this.wahl)) this.wahl = this.bau.querySelector('.karten [data-t]')?.dataset.t; this.info(); this.bau.querySelector('nav [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  /** Gebäude der offenen Kategorie; eine Suche geht über alle */
  auswahl() {
    const L = ALLES.filter((t) => t !== 'gate'), G = GRUPPEN[this.kat], s = this.such; if (s) return L.filter((t) => (bau(t).name + ' ' + uebersetze(bau(t).name)).toLowerCase().includes(s));
    return this.kat === 'zuletzt' ? this.zuletzt.filter((t) => L.includes(t)) : L.filter((t) => (G ? bau(t).kat in G[2] && (!this.unter || bau(t).kat === this.unter) : this.kat === 'alle' || (this.kat === 'lieb' ? this.lieb : this.neu).has(t)));
  }
  karten() {
    const g = this.g, L = this.auswahl(), frei = (t) => g.planen || g.sim.aged(g.p, bau(t).age) && (WEGE[t] || baubar(g.sim, g.p, t)), O = this.kat === 'zuletzt' && !this.such ? L : [...L].sort((a, b) => frei(b) - frei(a) || bau(a).age - bau(b).age);
    this.bau.querySelector('.karten').innerHTML = O.map((t) => { const d = bau(t), auf = frei(t), c = WEGE[t] ? d.cost : g.sim.cost(g.p, t), fehlt = auf && g.buildWhy(t); return `<button data-t="${t}" class="${!auf ? 'zu' : fehlt ? 'no' : ''}" aria-label="${d.name}"><img src="${g.pics[t]}" alt=""><b>${d.name}</b><small>${auf ? Object.entries({ ...c, ...g.sim.waren(d.waren) }).filter(([, n]) => n).slice(0, 3).map(([q, n]) => `<span class="${vorrat(g.p, q) < n && !g.planen && !g.sim.gratis(g.p) ? 'miss' : ''}">${RES.includes(q) ? ICON[q] : `<i class="w w-${q}"></i>`}${n}</span>`).join('') : `${ICON.lock}<span>${g.sim.aged(g.p, d.age) ? BUILDINGS[d.braucht]?.name || '' : AGES[d.age].name}</span>`}</small>${this.neu.has(t) ? '<em>Neu</em>' : ''}${this.lieb.has(t) ? '<u>★</u>' : ''}</button>`; }).join('') || `<p>${this.such ? 'Kein Gebäude gefunden.' : 'Hier steht noch nichts.'}</p>`;
  }
  info() {
    const el = this.bau.querySelector('aside'), g = this.g, t = this.wahl; if (!el) return; if (!t || !bau(t)) { el.innerHTML = '<p>Zeigt auf ein Gebäude, um Kosten, Arbeitsplätze und Warenwege zu sehen.</p>'; return; }
    const d = bau(t), c = WEGE[t] ? d.cost : g.sim.cost(g.p, t), why = g.buildWhy(t), k = NEU[t] ? kette(t) : null, S = STUFEN[t]?.filter(Boolean), min = d.t ? 60 / d.t : 0;
    const zeile = (a, b) => (b ? `<div class="z"><span>${a}</span><span>${b}</span></div>` : ''), pf = '<i class="pf">→</i>';
    el.innerHTML = `<div class="gross"><img src="${g.pics[t]}" alt=""><canvas aria-hidden="true"></canvas></div><h2>${d.name}</h2><p>${d.desc}</p>${zeile(WEGE[t] ? 'Preis je Feld' : 'Kosten', liste({ ...c, ...g.sim.waren(d.waren) }))}${Object.entries(DIENST[t] || {}).map(([k, [w, n]]) => zeile(dingName(k), `<b class="num">${n}</b> <span>Plätze</span> · <b class="num">${w}</b> <span>Felder weit</span>`)).join('')}${zeile('Schönheit', SCHOEN[t] && `<b class="num">+${SCHOEN[t][0]}</b> · <b class="num">${SCHOEN[t][1]}</b> <span>Felder weit</span>`)}${zeile('Rauch und Lärm', !WEGE[t] && schmutz(d) && `<b class="num">−${Math.round(schmutz(d)[0])}</b> · <b class="num">${schmutz(d)[1]}</b> <span>Felder weit</span>`)}${zeile('Arbeitsplätze', d.jobs)}${zeile('Verbraucht je Minute', d.ein && liste(d.ein, min))}${zeile('Liefert je Minute', d.aus && liste(d.aus, min))}${zeile('Wasser', d.wasser && `−${d.wasser}`)}${zeile('Strom', d.strom && `−${d.strom}`)}${zeile('Unterhalt je Minute', d.unterhalt && liste({ coin: d.unterhalt }))}${zeile('Benötigt', d.braucht && `<span>${BUILDINGS[d.braucht].name}</span>`)}${zeile('Höchstens', d.limit)}
      ${k && (k.vor.length || k.nach.length) ? `<h3>Warenweg</h3><div class="kette">${k.vor.map(([e, w]) => `${e ? `<span>${NEU[e].name}</span>${pf}` : ''}<span class="wa">${RES.includes(w) ? ICON[w] : `<i class="w w-${w}"></i>`}<span>${wname(w)}</span></span>${pf}`).join('')}<b>${d.name}</b>${k.nach.map(([w, e]) => `${pf}<span class="wa">${RES.includes(w) ? ICON[w] : `<i class="w w-${w}"></i>`}<span>${wname(w)}</span></span>${e ? `${pf}<span>${NEU[e].name}</span>` : w === 'food' || WAREN[w]?.bedarf ? `${pf}<span>Einwohner</span>` : ''}`).join('')}</div>` : ''}
      ${S?.length > 1 ? `<h3>Ausbaustufen</h3><ol>${S.map((q) => `<li>${q.name}</li>`).join('')}</ol>` : ''}${why ? `<p class="why">${why}</p>` : ''}<div class="row"><button class="btn" data-bauen="${t}" ${why ? 'disabled' : ''}>${g.planen ? 'Einplanen' : 'Bauen'}</button><button class="mini" data-lieb="${t}">${this.lieb.has(t) ? 'Aus Lieblingen entfernen' : 'Zu Lieblingen'}</button></div>`; g.view.vorschau.waehle(el.querySelector('canvas'), t);
  }
  klick(e) {
    const b = e.target.closest('button'), g = this.g; if (!b) return; const D = b.dataset; g.sound.play('click');
    if (D.zu) return this.auf(false); if (D.u != null) { if (GRUPPEN[this.kat]) this.unter = D.u; else this.kat = D.u; this.such = ''; return this.auf(true); }
    if (D.lieb) { this.lieb.has(D.lieb) ? this.lieb.delete(D.lieb) : this.lieb.add(D.lieb); try { localStorage.setItem(LIEB, JSON.stringify([...this.lieb])); } catch { /* gilt bis zum Neuladen */ } g.sig.cmd = null; this.karten(); return this.info(); }
    const t = D.bauen || D.t; if (!t) return; const why = g.buildWhy(t); this.wahl = t; this.info(); if (why) { g.sound.play('error'); return g.log(why, 1); } this.gewaehlt(t); this.auf(false); g.setMode(WEGE[t] ? { t: 'strasse', type: t, art: WEGE[t].art } : { t: BUILDINGS[t].wall ? 'wall' : 'build', type: t });
  }
  gewaehlt(t) { this.zuletzt = [t, ...this.zuletzt.filter((q) => q !== t)].slice(0, 12); }
  /** Öffnet oder schließt das Statistikfenster */
  wirtschaft(an = !this.statistik.offen, blatt) { if (an) this.statistik.zeige(blatt); else this.statistik.zu(); }
  takt() { this.statistik.takt(); if (this.bau.hidden || this.sek === (this.g.sim.tick / 20 | 0)) return; this.sek = this.g.sim.tick / 20 | 0; const L = this.auswahl().map((t) => !!this.g.buildWhy(t)).join(); if (L !== this.stand) { this.stand = L; const y = this.bau.querySelector('.karten').scrollTop; this.karten(); this.bau.querySelector('.karten').scrollTop = y; } }
  // ---------- Auswahlfeld ----------
  /** Zusatzzeilen für ein ausgewähltes Gebäude */
  feld(b) {
    const d = b.def; let x = ''; if (b.umbau) x += `<div class="bar num go"><i style="transform:scaleX(${(b.umbau.t / b.umbau.total).toFixed(3)})"></i><span>${Math.round((b.umbau.t / b.umbau.total) * 100)} %</span></div>`;
    const orte = eigene(this.g.sim) && istLager(b) && b.done; if (d.stapel || orte) { const p = this.g.p, v = p.w.stadt, da = Object.fromEntries((orte ? [...(d.stapel ? RES.filter((g) => d.stapel.was.includes(g)) : []), ...WARE.filter((g) => liegt(b, g) >= 1)] : d.stapel.was).map((g) => [g, Math.floor(RES.includes(g) ? p[g] : orte ? liegt(b, g) : p.w.lager[g] || 0)]).filter(([, n]) => n > 0)); x += `<div class="stats">${liste(da) || '<span>Das Lager ist leer.</span>'}</div>`; if (d.spart && v && aktiv(this.g.sim)) x += `<p><b>${RATIONEN[v.ration].name}</b> · <span>Nahrung je Monat</span> <b class="num">${Math.round(bedarf(v))}</b></p>`; }
    x += this.dienste(b); if (!d.jobs) return x + (wohnraum(b) && aktiv(this.g.sim) ? `<p><span>Wohnraum</span> <b class="num">${wohnraum(b)}</b> · <span>${SCHICHTEN[rang(b)].name}</span></p>` : '') + (d.gibt?.wasser && !b.umbau ? `<p>Wasser: <b>${Math.round(d.gibt.wasser * (stufe(b).wasser || 1))}</b></p>` : '');
    const teil = (o, l) => Object.keys(o || {}).map((g) => `<span class="wa" title="${wname(g)}">${RES.includes(g) ? ICON[g] : `<i class="w w-${g}"></i>`}<b class="num">${Math.floor(l?.[g] || 0)}</b></span>`).join('');
    return `${x}<div class="bar num xp"><i style="transform:scaleX(${(b.takt || 0).toFixed(3)})"></i><span>${Math.round((b.eff || 0) * 100)} %</span></div><div class="stats"><span>Arbeiter <b>${b.workers}/${d.jobs}</b></span>${d.ein ? `<span class="wa">${teil(d.ein, b.ein)}</span><i class="pf">→</i>` : ''}<span class="wa">${teil(d.aus, b.aus)}</span></div>${b.not && b.not !== 'umbau' ? `<p><b>${NOT[b.not]}</b></p>` : ''}<p><span>${LAST[b.last ?? 2].name}</span>${(b.vorrang ?? 1) !== 1 ? ` · <span>${VORRANG[b.vorrang]}</span>` : ''}${b.muede > 0.01 ? ` · <span>Erschöpfung</span> <b class="num">${Math.round(b.muede * 100)} %</b>` : ''}${zaehltUnfall(this.g.sim) ? ` · <span>Unfallgefahr</span> <b>${GEFAHR(gefahr(b))}</b>` : ''}</p>`;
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
    if (eigene(this.g.sim) && istLager(b) && b.done && b.type !== 'towncenter') out[9] = { icon: 'supply', name: 'Bestand und Nachschub', desc: 'Zeigt, was hier liegt, und legt fest, welche Waren die Karren hierher schaffen.', fn: () => { this.statistik.lagerauf = b.id; this.wirtschaft(true, 'lager'); } };
    if (b.def.hafen) out[0] = { icon: 'ship', name: 'Handelsrouten', desc: 'Legt fest, welche Waren Eure Schiffe nach Übersee bringen und was sie zurückholen.', fn: () => this.wirtschaft(true, 'routen') };
    const g = this.g, n = naechste(b), v = g.p.w.stadt; if (b.def.spart && v && aktiv(g.sim)) { for (const [i, k, name, badge] of [[10, -1, 'Ration senken', '−'], [11, 1, 'Ration erhöhen', '+']]) { const R = RATIONEN[v.ration + k]; out[i] = { icon: 'food', badge, name, desc: R ? R.name : 'Mehr geht nicht.', more: R ? `Zufriedenheit: ${R.zuf > 0 ? '+' : ''}${R.zuf}` : '', why: R ? '' : 'Grenze erreicht', fn: () => { if (g.cmd({ c: 'stadt', k: 'ration', v: v.ration + k })) g.sound.play('click'); } }; } out[12] = { icon: 'pop', name: 'Einwohner ansehen', desc: 'Öffnet Steuern, Rationen und Zufriedenheit.', fn: () => { this.blatt = 'leute'; this.wirtschaft(true); } }; }
    if (b.feld) out[10] = { pic: bildFrucht(b.feld.art), name: 'Feldfrucht wählen', desc: 'Bestimmt, was als Nächstes ausgesät wird.', fn: () => { g.page = 'frucht'; } }; if (b.def.jobs) out[12] = { icon: b.pause ? 'play' : 'stop', name: b.pause ? 'Betrieb fortsetzen' : 'Betrieb anhalten', desc: 'Angehaltene Betriebe verbrauchen nichts.', act: b.pause, fn: () => g.cmd({ c: 'pause', b: b.id }) };
    if (b.def.jobs) {
      const l = b.last ?? 2, v = b.vorrang ?? 1, gib = (k, w) => (alle) => { if (g.cmd({ c: 'werk', k, b: b.id, v: w, alle: !!alle })) g.sound.play('click'); };
      for (const [i, k, name, badge] of [[5, -1, 'Arbeit erleichtern', '−'], [6, 1, 'Mehr Leistung fordern', '+']]) { const L = LAST[l + k]; out[i] = { icon: 'build', badge, name, desc: L ? `${L.name}: ${L.tempo * 100} % Leistung` : 'Mehr geht nicht.', more: L ? `Zufriedenheit: ${L.zuf > 0 ? '+' : ''}${L.zuf}, nach Anteil der Belegschaft. Umschalt: alle Betriebe dieser Art` : '', why: L ? '' : 'Grenze erreicht', fn: gib('last', l + k) }; }
      out[7] = { icon: 'bell', badge: ['−', '=', '+'][v], name: `Vorrang: ${VORRANG[v]}`, desc: 'Vorrangige Betriebe werden zuerst beliefert und abgeholt.', more: 'Umschalt: alle Betriebe dieser Art', act: v === 2, fn: gib('vorrang', (v + 1) % 3) };
    }
    if (b.def.jobs) { const voll = b.workers >= b.def.jobs; out[11] = { icon: 'pop', badge: `${b.workers}/${b.def.jobs}`, name: 'Arbeiter zuweisen', desc: 'Schickt den nächsten freien Siedler hierher, sonst einen Sammler aus der Nähe.', more: 'Umschalt: alle Plätze besetzen', why: voll ? 'Alle Plätze sind besetzt' : '', fn: (alle) => { const n = this.rufe(b, alle ? b.def.jobs - b.workers : 1); if (n) g.sound.play('order'); else { g.sound.play('error'); g.log('Kein Siedler ist abkömmlich.', 1); } } }; }
    if (b.umbau) out[13] = { icon: 'delete', name: 'Umbau abbrechen', desc: 'Erstattet 75 % der Kosten.', fn: () => g.cmd({ c: 'ausbau', b: b.id }) };
    else if (n) { const r = ausbauGrund(g.sim, g.p, b); out[13] = { pic: g.pics[b.type], badge: '↑', name: `Ausbau: ${n.name}`, desc: 'Das Gebäude behält Platz, Aufgaben und Besatzung. Siedler führen den Umbau aus.', more: b.type === 'house' && aktiv(g.sim) ? `Aufstieg: ${SCHICHTEN[rang(b) + 1].name}` : '', cost: n.cost, waren: g.sim.waren(n.waren), why: r === 'zeitalter' ? `Benötigt: ${AGES[b.st + 1].name}` : r === 'kosten' ? this.fehlt(n.cost, n.waren) : r, fn: () => { if (g.cmd({ c: 'ausbau', b: b.id })) g.sound.play('build'); } }; }
  }
  /** Freie Siedler zuerst, dann Sammler; wer schon in einem Betrieb arbeitet oder baut, bleibt dort */
  rufe(b, n) {
    const s = this.g.sim, wert = (u) => { const o = u.order; if (!o) return 0; if (o.t !== 'gather') return 9; const t = s.get(o.id); return t?.id === b.id || t?.def?.jobs ? 9 : 1; };
    const L = s.units.filter((u) => u.owner === b.owner && u.type === 'settler' && wert(u) < 9).sort((p, q) => wert(p) - wert(q) || Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, n); return L.length && this.g.cmd({ c: 'gather', ids: L.map((u) => u.id), t: b.id }) ? L.length : 0;
  }
  fehlt(c, w) { const g = this.g; if (g.sim.gratis(g.p)) return ''; w = g.sim.waren(w); const m = [...RES.filter((r) => g.p[r] < (c?.[r] || 0)).map((r) => `${Math.ceil(c[r] - g.p[r])} ${RES_NAME[r]}`), ...Object.keys(w || {}).filter((q) => !hatWaren(g.p, { [q]: w[q] })).map((q) => `${Math.ceil(w[q] - vorrat(g.p, q))} ${WAREN[q].name}`)]; return m.length ? `Es fehlt: ${m.join(', ')}` : ''; }
}
const GEFAHR = (n) => (n < 0.9 ? 'gering' : n < 2 ? 'mäßig' : n < 4 ? 'hoch' : 'sehr hoch');
export { liste };
