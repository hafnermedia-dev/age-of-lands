// Verbindung zum Mitspiel-Server. Alle Rechner spielen dieselben Züge ab; eigene Befehle wirken erst, wenn sie im gemeinsamen Zug ankommen.
import { JE_ZUG } from './regeln.js';
import { Leitung } from './leitung.js';
export const FASSUNG = typeof __FASSUNG__ === 'string' ? __FASSUNG__ : '';
/** Brücke zum Windows-Programm; im Browser leer */
export const app = () => globalThis.aolApp;
const MERK = 'age-of-lands:raum', merk = (v) => { try { if (v === null) sessionStorage.removeItem(MERK); else if (v) sessionStorage.setItem(MERK, JSON.stringify(v)); return JSON.parse(sessionStorage.getItem(MERK)) || null; } catch { return null; } };
export async function server() { try { const r = await fetch('/api/mitspielen', { cache: 'no-store' }), j = await r.json(); return j.spiel === 'age-of-lands' ? j : null; } catch { return null; } }
/** Prüfsumme über alles, was den Spielverlauf bestimmt */
export function pruefsumme(s) {
  let h = 2166136261; const f = new Float64Array(1), u = new Uint32Array(f.buffer), z = (v) => { f[0] = v; h = Math.imul(h ^ u[0], 16777619); h = Math.imul(h ^ u[1], 16777619); };
  z(s.tick); z(s.nextId); for (const p of s.players) { z(p.food); z(p.wood); z(p.coin); z(p.xp); z(p.pop); z(p.age); } for (const e of s.units) { z(e.id); z(e.x); z(e.z); z(e.hp); } for (const b of s.buildings) { z(b.id); z(b.hp); z(b.prog); } return h >>> 0;
}
export class Netz {
  constructor() { this.hoerer = {}; this.zuege = new Map(); this.bis = 0; this.raum = null; this.wer = null; this.wartet = []; this.versuche = 0; }
  on(k, f) { this.hoerer[k] = f; return this; }
  ruf(k, m) { this.hoerer[k]?.(m); }
  sende(o) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; }
  verbinde(hallo) {
    // fern: Raum auf dem Rechner eines Freundes, erreichbar über den Einladungscode
    this.fern = !!hallo.fern; const ws = (this.ws = this.fern ? new Leitung(hallo.raum) : new WebSocket(app()?.ws || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/netz`)); this.hallo = hallo; ws.onopen = () => { this.versuche = 0; this.sende({ t: 'hallo', fassung: FASSUNG, ...hallo }); };
    ws.onmessage = (e) => { if (ws === this.ws) this.nimm(JSON.parse(e.data)); };
    ws.onclose = () => { if (ws !== this.ws || this.zu) return; const m = merk(); if (m && this.versuche < (ws.grund ? 8 : 30)) { this.ruf('weg'); setTimeout(() => { if (!this.zu) this.verbinde({ ...this.hallo, neu: false, raum: m.code, token: m.token, ...(this.spielt && { ab: this.bis, lauf: this.lauf }) }); }, Math.min(4000, 400 * ++this.versuche)); } else { this.zu = true; this.ruf('fehler', { text: ws.grund || 'Der Server antwortet nicht.', ende: true }); } };
  }
  nimm(m) {
    switch (m.t) {
      case 'platz': merk({ code: m.code, token: m.token, fern: this.fern }); if (!this.fern) app()?.hoste(m.code); break;
      case 'raum': this.raum = m; break;
      case 'start': this.ich = m.ich; this.tempo = m.tempo; this.wer = m.pause; this.wartet = []; this.lauf = m.lauf; this.zuege = new Map(m.zuege); this.bis = m.bis; this.spielt = true; break;
      case 'weiter': this.wer = m.pause; this.wartet = []; for (const [n, c] of m.zuege) this.zuege.set(n, c); this.bis = m.bis; break;
      case 'z': if (m.n !== this.bis) break; if (m.c) this.zuege.set(m.n, m.c); this.bis = m.n + 1; break;
      case 'pause': this.wer = m.wer; break;
      case 'warten': this.wartet = m.auf; break;
      case 'lobby': this.spielt = false; this.zuege.clear(); this.bis = 0; break;
      case 'fehler': if (m.ende) { this.zu = true; if (!this.fern) app()?.hoste(''); merk(null); this.ws.close(); } break;
    }
    this.ruf(m.t, m);
  }
  befehl(c) { return this.sende({ t: 'b', c }); }
  /** Schritte, die schon gerechnet werden dürfen */
  vorrat(sim) { return this.bis * JE_ZUG - sim.tick; }
  /** Rechnet einen Schritt. false: Der nächste Zug ist noch nicht da oder die Partie ist vorbei. */
  schritt(sim) {
    if (sim.over || this.vorrat(sim) <= 0) return false;
    if (sim.tick % JE_ZUG === 0) {
      const n = sim.tick / JE_ZUG; if (n && n % 100 === 0 && this.vorrat(sim) < 400) this.sende({ t: 'sig', n, h: pruefsumme(sim) }); const j = performance.now(); if (n % 5 === 0 && j - (this.zuletzt || 0) > 200) { this.zuletzt = j; this.sende({ t: 'stand', n }); }
      for (const [p, c] of this.zuege.get(n) || []) { try { sim.cmd(p, c); } catch (e) { console.warn('Befehl verworfen', c, e); } } this.zuege.delete(n); if (sim.over) return true;
    }
    sim.step1(); return true;
  }
  gehen() { this.zu = true; if (!this.fern) app()?.hoste(''); merk(null); this.sende({ t: 'gehen' }); this.ws?.close(); this.spielt = false; }
  static gemerkt() { return merk(); }
}
