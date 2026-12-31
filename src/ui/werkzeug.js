// Bauwerkzeuge: Abreißen, Versetzen, Ausbauen, Kopieren und der Planungsmodus. Die Leiste steht über dem Baumenü (F7).
import { name as tname } from './tasten.js';
import { RES, RES_NAME, BUILDINGS, AGES } from '../sim/data.js';
import { WAREN } from '../sim/bau.js';
import { naechste, ausbauGrund } from '../sim/wirtschaft.js';
import { versetzGrund, versetzPlatz, versetzPreis, planFrei, planKosten, planGrund } from '../sim/planung.js';
import { ICON } from './icons.js';

const ROT = 0xff5038, GRUEN = 0x86e05a, GELB = 0xffc53a, BLAU = 0x8fc8ff;
const TEXT = {
  abriss: 'Gebäude anklicken, um es abzureißen, oder mehrere mit einem Rahmen markieren. Rechtsklick: beenden.',
  versetzen: 'Gebäude anklicken, das an einen anderen Ort soll. Rechtsklick: beenden.',
  ausbau: 'Mit gedrückter Maustaste über Gebäude fahren, um sie auszubauen. Rechtsklick: beenden.',
  kopieren: 'Gebäude anklicken, um noch eines davon zu bauen. Rechtsklick: beenden.',
};
const LEISTE = [['abriss', 'abriss', 'Abreißen', 'Ein Klick reißt ein Gebäude ab. Ein Rahmen markiert mehrere.'], ['versetzen', 'versetzen', 'Versetzen', 'Das Gebäude wird für ein Viertel des Preises an einem anderen Ort wieder aufgebaut.'], ['ausbau', 'ausbau', 'Ausbauen', 'Baut alles aus, worüber Ihr mit gedrückter Maustaste fahrt.'], ['kopieren', 'kopieren', 'Kopieren', 'Übernimmt Art und Drehung eines Gebäudes.'], ['plan', 'bauplan', 'Planen', 'Legt Baupläne ab. Sie kosten nichts, bis Ihr sie bauen lasst.'], ['los', 'build', 'Pläne bauen', 'Freie Siedler errichten die Pläne der Reihe nach, sobald die Mittel reichen.'], ['leer', 'zu', 'Pläne verwerfen', 'Entfernt alle Baupläne.']];
const preis = (c, w) => [...RES.filter((r) => c?.[r]).map((r) => `${Math.ceil(c[r])} ${RES_NAME[r]}`), ...Object.keys(w || {}).filter((g) => w[g]).map((g) => `${Math.ceil(w[g])} ${WAREN[g].name}`)].join(', ');

export class Werkzeuge {
  constructor(game) {
    this.g = game; this.el = game.root.querySelector('#werk'); this.planen = false; this.marken = []; this.el.innerHTML = LEISTE.map(([k, i, n, d]) => `<button data-w="${k}" data-gruppe="${n}" data-text="${d}" aria-label="${n}">${ICON[i]}<b class="num"></b></button>`).join('');
    this.el.addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.w; if (k) { game.sound.play('click'); this.druck(k); } });
  }
  get an() { return ['abriss', 'versetzen', 'umzug', 'ausbau', 'kopieren'].includes(this.g.mode?.t); }
  /** Zeigt oder schließt die Leiste */
  auf(an = this.el.hidden) { this.el.hidden = !an; if (!an) { if (this.an) this.g.setMode(null); this.plan(false); } this.g.stadt.leiste.querySelector('[data-k=werk]')?.setAttribute('aria-pressed', an); this.takt(true); }
  plan(an) { if (this.planen === an) return; this.planen = an; const g = this.g; if (['build', 'wall', 'strasse'].includes(g.mode?.t)) g.setMode(null); g.stadt.stand = null; if (!g.stadt.bau.hidden) { g.stadt.karten(); g.stadt.info(); } }
  druck(k) {
    const g = this.g, L = g.p.w.plan || [];
    if (k === 'plan') { this.plan(!this.planen); if (this.planen) { if (this.an) g.setMode(null); g.log('Planungsmodus: Was Ihr jetzt setzt, wird nur gezeichnet.'); if (g.stadt.bau.hidden) g.stadt.auf(true); } }
    else if (k === 'los') { if (!L.length) { g.sound.play('error'); g.log('Es gibt noch keine Baupläne.', 1); } else { if (!g.p.w.planan) this.plan(false); g.cmd({ c: 'planbau', an: !g.p.w.planan }); } }
    else if (k === 'leer') { if (L.length) g.cmd({ c: 'planweg', alle: true }); else g.sound.play('error'); }
    else if (g.mode?.t === k) g.setMode(null); else { g.stadt.auf(false); g.stadt.wirtschaft(false); g.setMode({ t: k }); }
    this.takt(true);
  }
  hinweis(m) { return m.t === 'umzug' ? `Neuen Ort wählen. ${tname('KeyR')}: drehen. Rechtsklick: abbrechen.` : TEXT[m.t]; }
  /** Wechsel des Modus: Markierungen vergessen */
  wechsel(m) { this.marken = []; this.rand = null; this.strich = null; if (!m || !this.an) this.g.view.plaene.zeige(null); }
  takt(jetzt) {
    const g = this.g, p = g.p, n = p.w.plan?.length || 0, sig = [g.mode?.t, this.planen, n, p.w.planan].join(); if (!jetzt && sig === this.sig) return; this.sig = sig;
    for (const b of this.el.children) { const k = b.dataset.w; b.setAttribute('aria-pressed', k === 'plan' ? this.planen : k === 'los' ? !!p.w.planan : k === g.mode?.t || (k === 'versetzen' && g.mode?.t === 'umzug')); b.lastElementChild.textContent = k === 'los' && n ? n : ''; if (k === 'los' || k === 'leer') b.classList.toggle('aus', !n); }
  }
  /** Text zum Zeigen auf einen Knopf der Leiste */
  tip(b) {
    const k = b.dataset.w, g = this.g; let x = `<h3>${b.dataset.gruppe}</h3><p>${b.dataset.text}</p>`; if (k === 'los' && g.p.w.plan?.length) { const K = planKosten(g.sim, g.p), c = {}, w = {}; for (const q in K) (RES.includes(q) ? c : w)[q] = K[q]; x += `<p><span>Alle Pläne zusammen</span>: <b>${preis(c, w)}</b></p>`; const zu = g.p.w.plan.filter((q) => planGrund(g.sim, g.p, q) === 'platz').length; if (zu) x += `<p class="why">${zu === 1 ? '1 Plan hat keinen Platz mehr.' : `${zu} Pläne haben keinen Platz mehr.`}</p>`; } return x;
  }

  // ---------- Maus ----------
  mein(e) { return e?.kind === 'building' && e.owner === this.g.me && e.id > 0 ? e : null; }
  planBei(x, z) { return (this.g.p.w.plan || []).find((q) => { const w = (BUILDINGS[q.t]?.size || 1) / 2; return Math.abs(q.x - x) <= w && Math.abs(q.z - z) <= w; }); }
  zentrum(b) { return b.type === 'towncenter' && b.done; }
  nein(t) { this.g.sound.play('error'); this.g.log(t, 1); }
  down(e) {
    const g = this.g, m = g.mode; if (e.button !== 0) return false; if (m.t === 'umzug') { this.setze(e); return true; } this.rand = { x: e.clientX, y: e.clientY }; if (m.t === 'abriss') g.drag = this.rand; if (m.t === 'ausbau') { this.strich = new Set(); this.pinsel(g.view.pick(e.clientX, e.clientY)); } return true;
  }
  up(e) {
    const g = this.g, m = g.mode, a = this.rand; this.rand = null; g.drag = null; if (!a) return; if (m.t === 'ausbau') { this.strich = null; return; }
    if (m.t === 'abriss' && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) return this.rahmen(a, { x: e.clientX, y: e.clientY });
    const b = g.view.pick(e.clientX, e.clientY), o = g.view.ground(e.clientX, e.clientY); if (m.t === 'abriss') return this.abriss(this.mein(b), o); if (m.t === 'versetzen') return this.greife(this.mein(b)); if (m.t === 'kopieren') return this.kopie(b?.kind === 'building' ? b : null, o);
  }
  rahmen(a, b) {
    const g = this.g, x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), drin = (q, y) => { const p = g.view.project(q.x, y, q.z); return p[2] < 1 && p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1; };
    this.marken = g.sim.buildings.filter((q) => q.owner === g.me && !this.zentrum(q) && drin(q, q.y + 0.4)).map((q) => q.id); const P = (g.p.w.plan || []).filter((q) => drin(q, g.sim.h(q.x, q.z))); for (const q of P) g.cmd({ c: 'planweg', i: q.i }, true); const n = this.marken.length;
    if (n) g.sound.play('click'); g.hint(n ? `${n === 1 ? '1 Gebäude' : `${n} Gebäude`} markiert. Eingabe oder Klick auf eine Markierung: abreißen. Rechtsklick: verwerfen.` : TEXT.abriss);
  }
  /** Reißt alles Markierte ab */
  reisse() { const g = this.g, L = this.marken; if (!L.length) return false; this.marken = []; for (const id of L) if (g.sim.get(id)) g.cmd({ c: 'delete', t: id }, true); g.hint(TEXT.abriss); return true; }
  abriss(b, o) {
    const g = this.g; if (b) { if (this.marken.includes(b.id)) return this.reisse(); if (this.zentrum(b)) return this.nein('Das Stadtzentrum lässt sich nicht aufgeben.'); this.marken = []; return g.cmd({ c: 'delete', t: b.id }); }
    const q = o && this.planBei(o.x, o.z); if (q) { if (g.cmd({ c: 'planweg', i: q.i })) g.sound.play('click'); return; } if (o && g.sim.weg[(o.z | 0) * 160 + (o.x | 0)]) { if (g.cmd({ c: 'strasse', art: 0, x: o.x, z: o.z, x1: o.x, z1: o.z })) g.sound.play('build'); return; } if (this.marken.length) { this.marken = []; g.hint(TEXT.abriss); }
  }
  pinsel(e) {
    const g = this.g, b = this.mein(e); if (!b || !this.strich || this.strich.has(b.id) || b.umbau) return; this.strich.add(b.id); const w = ausbauGrund(g.sim, g.p, b); if (!w) { if (g.cmd({ c: 'ausbau', b: b.id })) g.sound.play('build'); } else if (this.strich.size === 1) this.nein(this.warum(b, w));
  }
  warum(b, w) { const n = naechste(b); return w === 'zeitalter' ? `Benötigt: ${AGES[b.st + 1].name}` : w === 'kosten' ? this.g.stadt.fehlt(n.cost, n.waren) : w; }
  kopie(b, o) {
    const g = this.g, art = !b && o ? g.sim.weg[(o.z | 0) * 160 + (o.x | 0)] : 0, t = b ? (b.hoch ? 'hochmauer' : null) || { gate: 'wall', burgtor: 'burgmauer', zugbruecke: 'graben', treppe: 'burgmauer', burgturm: 'burgmauer' }[b.type] || b.type : art ? `weg${art}` : null; if (!t) return; const why = g.buildWhy(t); if (why) return this.nein(why); g.sound.play('click'); g.stadt.gewaehlt(t);
    g.setMode(art ? { t: 'strasse', type: t, art } : { t: BUILDINGS[t].wall ? 'wall' : 'build', type: t, rot: b.rot || 0 });
  }
  greife(b) { const g = this.g; if (!b) return; const w = versetzGrund(g.sim, g.p, b) || this.g.stadt.fehlt(...Object.values(versetzPreis(g.sim, g.p, b))); if (w) return this.nein(w); g.sound.play('click'); g.setMode({ t: 'umzug', type: b.type, b: b.id, rot: b.rot || 0 }); }
  setze(e) {
    const g = this.g, m = g.mode, o = g.view.ground(e.clientX, e.clientY), b = g.sim.get(m.b); if (!o || !b) return g.setMode({ t: 'versetzen' }); if (!versetzPlatz(g.sim, b, ...g.sim.snap(m.type, o.x, o.z))) return this.nein('Hier ist kein Platz für dieses Gebäude.');
    if (g.cmd({ c: 'versetzen', b: b.id, x: o.x, z: o.z, rot: m.rot })) { g.sound.play('build'); g.setMode({ t: 'versetzen' }); }
  }
  /** Rechtsklick und Eingabetaste; true, wenn das Werkzeug sie verbraucht hat */
  zurueck() { const g = this.g; if (this.marken.length) { this.marken = []; g.hint(TEXT.abriss); return true; } if (g.mode?.t === 'umzug') { g.setMode({ t: 'versetzen' }); return true; } return false; }

  // ---------- Bild ----------
  frame() {
    const g = this.g, m = g.mode, v = g.view; this.takt(); if (!this.an) return; const M = g.mouse, L = [], s = g.sim;
    if (m.t === 'umzug') { const b = s.get(m.b), o = v.ground(M.x, M.y); if (!b || versetzGrund(s, g.p, b)) return g.setMode({ t: 'versetzen' }); if (o) v.moveGhost(o.x, o.z, versetzPlatz(s, b, ...s.snap(m.type, o.x, o.z))); L.push([b.x, b.z, b.size, GELB]); return v.plaene.zeige(L); }
    for (const id of this.marken) { const b = s.get(id); if (b) L.push([b.x, b.z, b.size, ROT]); } const e = s.get(v.hover), b = m.t === 'kopieren' ? (e?.kind === 'building' ? e : null) : this.mein(e); let h = this.hinweis(m);
    if (b && !(m.t === 'abriss' && g.drag && Math.hypot(M.x - g.drag.x, M.y - g.drag.y) > 6)) {
      let c = GRUEN; if (m.t === 'abriss') { c = ROT; h = this.zentrum(b) ? 'Das Stadtzentrum lässt sich nicht aufgeben.' : b.done ? `${b.def.name} abreißen. Es gibt keine Erstattung.` : `${b.def.name} abreißen. 75 % der Kosten kommen zurück.`; }
      else if (m.t === 'versetzen') { const P = versetzPreis(s, g.p, b), w = versetzGrund(s, g.p, b) || g.stadt.fehlt(P.cost, P.waren); if (w) c = ROT; h = w || `${b.def.name} versetzen: ${preis(P.cost, P.waren) || 'kostenlos'}`; }
      else if (m.t === 'ausbau') { const n = naechste(b), w = ausbauGrund(s, g.p, b); c = !w ? GRUEN : w === 'kosten' ? GELB : ROT; h = w ? this.warum(b, w) : `Ausbau: ${n.name}. ${preis(n.cost, s.waren(n.waren))}`; if (this.strich) this.pinsel(b); } else c = BLAU;
      if (!this.marken.length) { L.push([b.x, b.z, b.size, c]); } if (!this.marken.length && h !== this.alt) { this.alt = h; g.hint(h); }
    } else if (!this.marken.length && this.alt) { this.alt = null; g.hint(this.hinweis(m)); }
    if (m.t === 'abriss' && !b) { const o = v.ground(M.x, M.y), q = o && this.planBei(o.x, o.z); if (q) L.push([q.x, q.z, BUILDINGS[q.t]?.size || 1, ROT]); }
    v.plaene.zeige(L);
  }
  /** Darf der Plan hier liegen? */
  frei(t, x, z) { const g = this.g; return planFrei(g.sim, g.p, t, ...g.sim.snap(t, x, z)); }
}

