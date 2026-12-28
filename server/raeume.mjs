// Räume und Zugtakt. Der Server rechnet das Spiel nicht mit: Er sammelt Befehle, ordnet sie Zügen zu und verteilt sie an alle.
import { randomBytes, randomInt } from 'node:crypto';
import { PLAETZE, FARBZAHL, ZEICHEN, CODE, code, ZUG_MS, sauber, vorgabe, regeln, volk, team, hindernis, partie, befehl } from '../src/net/regeln.js';
import { CIVS } from '../src/sim/data.js';

const RAEUME = new Map(), VOELKER = Object.keys(CIVS), MAX_RAEUME = 20, LEER_MS = 10 * 60e3;
const platz = (i) => ({ art: 'offen', name: '', civ: VOELKER[i % VOELKER.length], team: i, ort: null, farbe: null, heim: false });
const lage = { fassung: '', heim: false }; // heim: Der Server läuft im Spiel des Gastgebers; geht dieser, endet der Raum
export const einstellen = (o) => Object.assign(lage, o);
export const liste = () => [...RAEUME.values()];

class Raum {
  constructor() {
    do this.code = Array.from({ length: CODE }, () => ZEICHEN[randomInt(ZEICHEN.length)]).join(''); while (RAEUME.has(this.code));
    RAEUME.set(this.code, this); this.plaetze = Array.from({ length: PLAETZE }, (_, i) => platz(i)); this.r = vorgabe(); this.wirt = 0; this.leer = Date.now(); this.lauf = null;
  }
  menschen() { return this.plaetze.filter((p) => p.art === 'mensch'); }
  /** Jeder bekommt eine zufällige Farbe, die noch niemand trägt */
  farbe(p) { const frei = Array.from({ length: FARBZAHL }, (_, i) => i).filter((i) => !this.plaetze.some((q) => q !== p && q.farbe === i)); p.farbe = frei[randomInt(frei.length)]; }
  ort(ws, p, o) { if (o === null) p.ort = null; else if (Number.isInteger(o) && o >= 0 && o < PLAETZE) { if (this.plaetze.some((q) => q !== p && q.ort === o)) return ws.sende({ t: 'fehler', text: 'Dieser Startpunkt ist schon vergeben.' }); p.ort = o; } }
  zu(text) { this.ende(); for (const p of this.da()) { const w = p.ws; p.ws = null; w.raum = null; w.sende({ t: 'fehler', text, ende: true }); w.schliesse(); } RAEUME.delete(this.code); }
  da() { return this.menschen().filter((p) => p.ws); }
  alle(o, ausser) { const t = JSON.stringify(o); for (const p of this.da()) if (p !== ausser) p.ws.sende(t); }
  stand() {
    const pl = this.plaetze.map((p) => ({ art: p.art, name: p.name, civ: p.civ, team: p.team, ort: p.ort, farbe: p.farbe, da: !!p.ws }));
    this.plaetze.forEach((p, i) => p.ws?.sende({ t: 'raum', code: this.code, ich: i, wirt: this.wirt, plaetze: pl, r: this.r, hindernis: hindernis(this.plaetze, this.r), laeuft: !!this.lauf }));
  }
  setze(ws, name, token, ab, lauf) {
    let p = token && this.plaetze.find((q) => q.token === token); const wieder = !!p; if (p?.ws) { p.ws.raum = null; p.ws.sende({ t: 'fehler', text: 'Ihr spielt in einem anderen Fenster weiter.', ende: true }); p.ws.schliesse(); p.ws = null; }
    p ||= this.lauf ? this.plaetze.find((q) => q.art === 'mensch' && !q.ws && !q.fort) : this.plaetze.find((q) => q.art === 'offen');
    if (!p) return ws.sende({ t: 'fehler', text: this.lauf ? 'Diese Partie läuft schon und hat keinen freien Platz.' : 'Dieser Raum ist voll.', ende: true });
    if (!this.lauf) { p.art = 'mensch'; if (p.farbe === null) this.farbe(p); p.heim = !!ws.heim; p.name = this.frei(sauber(name) || 'Gast', p); } if (!wieder) p.token = randomBytes(12).toString('hex'); p.ws = ws; ws.raum = this; ws.platz = p; p.stand = this.lauf?.n || 0; p.bereit = p.fertig = false; this.leer = 0;
    if (!this.plaetze[this.wirt].ws || (lage.heim && p.heim)) this.wirt = this.plaetze.indexOf(p); ws.sende({ t: 'platz', code: this.code, token: p.token }); this.stand();
    if (this.lauf) { this.alle({ t: 'info', text: `${p.name} ist wieder da.` }, p); if (wieder && lauf === this.lauf.beginn && Number.isInteger(ab) && ab >= 0 && ab <= this.lauf.n) { p.stand = ab; ws.sende({ t: 'weiter', pause: this.lauf.pause, bis: this.lauf.n, zuege: this.lauf.log.filter((z) => z[0] >= ab) }); } else this.start(p); }
  }
  frei(n, p) { let k = n, i = 2; while (this.menschen().some((q) => q !== p && q.name === k)) k = `${n.slice(0, 17)} ${i++}`; return k; }
  weg(p, ganz) {
    if (lage.heim && p.heim && ganz) { p.ws = null; return this.zu('Der Gastgeber hat den Raum geschlossen.'); }
    p.ws = null; p.wartet = null; if (!this.lauf) Object.assign(p, platz(this.plaetze.indexOf(p)), { token: null }); else { if (ganz) { p.fort = true; this.sammle(p, { c: 'resign' }); } this.alle({ t: 'info', text: ganz ? `${p.name} hat die Partie verlassen.` : `Verbindung zu ${p.name} unterbrochen. Der Platz bleibt frei.` }); }
    if (!this.plaetze[this.wirt].ws) { const i = this.plaetze.findIndex((q) => q.ws); if (i >= 0) this.wirt = i; } if (!this.da().length) this.leer = Date.now(); this.stand();
  }
  // ---------- Partie ----------
  los() {
    const { platz, opts } = partie(this.plaetze, this.r); this.lauf = { opts, platz, n: 0, log: [], neu: [], sig: new Map(), tempo: this.r.tempo, pause: null, beginn: Date.now(), geheilt: new Map() };
    for (const p of this.menschen()) { p.bereit = p.fertig = p.fort = false; p.stand = 0; } for (const p of this.da()) this.start(p); this.stand(); this.lauf.uhr = setTimeout(() => this.takt(), 200);
  }
  nr(p) { return this.lauf.platz.indexOf(this.plaetze.indexOf(p)); }
  /** Schickt die Startwerte; läuft die Partie schon, dazu den Stand eines Mitspielers oder alle bisherigen Züge */
  start(p) {
    const l = this.lauf, o = { t: 'start', lauf: l.beginn, opts: l.opts, ich: this.nr(p), tempo: l.tempo, pause: l.pause }; if (!l.n) return p.ws.sende({ ...o, bis: 0, zuege: [] });
    const von = this.da().filter((q) => q !== p && q.bereit && !q.wartet).sort((a, b) => b.stand - a.stand)[0]; p.wartet = o; clearTimeout(p.frist);
    const alles = () => { if (!p.wartet || !p.ws) return; p.wartet = null; p.ws.sende({ ...o, bis: l.n, zuege: l.log }); };
    if (!von) return alles(); p.von = von; von.ws.sende({ t: 'bild?', fuer: this.plaetze.indexOf(p) }); p.frist = setTimeout(alles, 12000);
  }
  bild(von, m) { const p = this.plaetze[m.fuer], l = this.lauf; if (!p?.wartet || p.von !== von || !p.ws || !Number.isInteger(m.n) || m.n > l.n || !m.sim) return; clearTimeout(p.frist); const o = p.wartet; p.wartet = null; p.ws.sende({ ...o, sim: m.sim, ab: m.n, bis: l.n, zuege: l.log.filter((z) => z[0] >= m.n) }); }
  sammle(p, c) { const l = this.lauf, i = this.nr(p); if (i >= 0 && l.neu.length < 200) l.neu.push([i, c]); }
  takt() {
    const l = this.lauf; if (!l) return; const jetzt = Date.now(), da = this.da().filter((p) => !p.wartet); l.uhr = setTimeout(() => this.takt(), Math.max(5, (l.soll = Math.max((l.soll || jetzt) + ZUG_MS / l.tempo, jetzt - 200)) - jetzt)); if (!da.length) return;
    if (!l.n) { const offen = da.filter((p) => !p.bereit); if (offen.length && jetzt - l.beginn < 90000) { if (jetzt - (l.sag || 0) > 1000) { l.sag = jetzt; this.alle({ t: 'warten', auf: offen.map((p) => p.name) }); } return; } }
    // Wer kurz zurückliegt, auf den warten alle; wer länger nicht nachkommt, holt später auf
    const lahm = da.filter((p) => p.bereit && !p.fertig && l.n - p.stand > 40); for (const p of da) if (!lahm.includes(p)) p.seit = 0; for (const p of lahm) p.seit ||= jetzt; const warte = lahm.filter((p) => jetzt - p.seit < 15000);
    if (warte.length) { if (jetzt - (l.sag || 0) > 1000) { l.sag = jetzt; this.alle({ t: 'warten', auf: warte.map((p) => p.name) }); } return; } if (l.sag) { l.sag = 0; this.alle({ t: 'warten', auf: [] }); }
    if (l.pause) return; const z = { t: 'z', n: l.n }; if (l.neu.length) { z.c = l.neu; l.log.push([l.n, l.neu]); l.neu = []; } l.n++; this.alle(z);
  }
  pruefe(p, m) {
    const l = this.lauf; if (!Number.isInteger(m.n) || m.n > l.n || typeof m.h !== 'number') return; let s = l.sig.get(m.n); if (!s) l.sig.set(m.n, (s = new Map())); s.set(p, m.h); for (const k of l.sig.keys()) if (k < m.n - 3000) l.sig.delete(k);
    const da = this.da().filter((q) => q.bereit); if (da.length < 2 || !da.every((q) => s.has(q))) return; const z = new Map(); for (const q of da) z.set(s.get(q), (z.get(s.get(q)) || 0) + 1); if (z.size < 2) return;
    const wirt = this.plaetze[this.wirt], best = Math.max(...z.values()), gut = z.get(s.get(wirt)) === best ? s.get(wirt) : [...z].find((e) => e[1] === best)[0]; const quelle = da.find((q) => s.get(q) === gut);
    for (const q of da) if (s.get(q) !== gut && Date.now() - (l.geheilt.get(q) || 0) > 30000) { l.geheilt.set(q, Date.now()); console.log(`  Raum ${this.code}: ${q.name} weicht ab und bekommt den Stand von ${quelle.name}.`); q.bereit = false; q.wartet = { t: 'start', lauf: l.beginn, opts: l.opts, ich: this.nr(q), tempo: l.tempo, pause: l.pause, abgleich: true }; q.von = quelle; quelle.ws.sende({ t: 'bild?', fuer: this.plaetze.indexOf(q) }); q.frist = setTimeout(() => { if (q.wartet && q.ws) { const o = q.wartet; q.wartet = null; q.ws.sende({ ...o, bis: l.n, zuege: l.log }); } }, 12000); }
  }
  ende() { clearTimeout(this.lauf?.uhr); this.lauf = null; }
}

/** Neue Verbindung: Bis zum Eintritt in einen Raum zählt nur „hallo“. */
export function verbinde(ws) {
  let punkte = 80, zeit = Date.now();
  ws.text = (t) => {
    const j = Date.now(); punkte = Math.min(80, punkte + (j - zeit) * 0.06); zeit = j; if (--punkte < 0) return; let m; try { m = JSON.parse(t); } catch { return; } if (!m || typeof m !== 'object') return;
    try { bearbeite(ws, m); } catch (e) { console.warn('  Nachricht verworfen:', e.message); }
  };
  ws.ende = () => { const r = ws.raum, p = ws.platz; ws.raum = null; if (r && p?.ws === ws) r.weg(p, false); };
}
function bearbeite(ws, m) {
  const r = ws.raum, p = ws.platz;
  if (!r) {
    if (m.t !== 'hallo') return; if (lage.fassung && m.fassung !== lage.fassung) return ws.sende({ t: 'fehler', text: `Eure Spielfassung ${sauber(m.fassung, 16) || '?'} passt nicht zu der des Gastgebers (${lage.fassung}). Startet das Spiel neu, damit es sich aktualisiert.`, ende: true });
    if (m.neu) { if (lage.heim && !ws.heim) return ws.schliesse(); if (RAEUME.size >= MAX_RAEUME) return ws.sende({ t: 'fehler', text: 'Der Server ist voll.', ende: true }); return new Raum().setze(ws, m.name); }
    const z = RAEUME.get(code(m.raum)); return z ? z.setze(ws, m.name, typeof m.token === 'string' && m.token, m.ab, m.lauf) : ws.sende({ t: 'fehler', text: 'Diesen Raum gibt es nicht (mehr).', ende: true });
  }
  const wirt = r.plaetze[r.wirt] === p, l = r.lauf;
  switch (m.t) {
    case 'gehen': ws.raum = null; r.weg(p, true); return ws.schliesse();
    case 'chat': { const text = sauber(m.text, 160); if (!text) return; if (m.bund === undefined) return r.alle({ t: 'chat', von: p.name, text });
      // Bündnis-Chat: geht nur an die genannten Verbündeten und den Absender, niemand sonst bekommt ihn zu sehen
      if (l && Array.isArray(m.bund)) for (const q of new Set([p, ...m.bund.slice(0, PLAETZE).map((i) => r.plaetze[l.platz[i]])])) q?.ws?.sende({ t: 'chat', von: p.name, text, bund: true }); return; }
  }
  if (!l) switch (m.t) {
    case 'ich': p.civ = volk(m.civ, p.civ); p.team = team(m.team ?? p.team, p.team); if (m.ort !== undefined) r.ort(ws, p, m.ort); if (m.name != null) p.name = r.frei(sauber(m.name) || p.name, p); return r.stand();
    case 'platz': { const q = wirt && r.plaetze[m.i]; if (!q || q === p) return; if (q.art === 'mensch') { if (m.art !== 'raus') return; const w = q.ws; q.ws = null; if (w) { w.raum = null; w.sende({ t: 'fehler', text: 'Der Gastgeber hat Euch aus dem Raum genommen.', ende: true }); w.schliesse(); } Object.assign(q, platz(m.i), { token: null }); return r.stand(); } if (['offen', 'ki', 'zu'].includes(m.art)) q.art = m.art; if (q.art !== 'ki') q.ort = q.farbe = null; else { if (q.farbe === null) r.farbe(q); if (m.ort !== undefined) r.ort(ws, q, m.ort); q.civ = volk(m.civ, q.civ); q.team = team(m.team ?? q.team, q.team); } return r.stand(); }
    case 'regeln': if (wirt) { r.r = regeln(r.r, m.r || {}); r.stand(); } return;
    case 'los': if (wirt && !hindernis(r.plaetze, r.r)) r.los(); return;
  } else switch (m.t) {
    case 'b': { const c = befehl(m.c); if (c && p.bereit && !p.fort) r.sammle(p, c); return; }
    case 'bereit': p.bereit = true; if (Number.isInteger(m.n)) p.stand = Math.min(l.n, m.n); return;
    case 'stand': if (Number.isInteger(m.n)) p.stand = Math.min(l.n, m.n); return;
    case 'sig': return r.pruefe(p, m);
    case 'bild': return r.bild(p, m);
    case 'vorbei': p.fertig = true; if (r.da().every((q) => q.fertig)) clearTimeout(l.uhr); return;
    case 'pause': l.pause = l.pause ? null : p.name; return r.alle({ t: 'pause', wer: l.pause, von: p.name });
    case 'lobby': if (wirt) { r.ende(); for (const q of r.menschen()) if (!q.ws) Object.assign(q, platz(r.plaetze.indexOf(q)), { token: null }); r.alle({ t: 'lobby' }); r.stand(); } return;
  }
}
/** Beim Beenden des Programms: allen Freunden Bescheid geben */
export function alleZu() { let n = 0; for (const r of [...RAEUME.values()]) { n += r.da().length - 1; r.zu('Der Gastgeber hat den Raum geschlossen.'); } return n > 0; }
export function putzen() { const j = Date.now(); for (const r of RAEUME.values()) if (r.leer && j - r.leer > LEER_MS) { r.ende(); RAEUME.delete(r.code); } }
