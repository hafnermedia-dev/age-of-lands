// Direkte Leitung zum Rechner des Gastgebers (WebRTC). Verhält sich nach außen wie ein WebSocket.
// Zum Finden dient der öffentliche Vermittlungsdienst von PeerJS; die Partie selbst läuft von Rechner zu Rechner.
import { code as saeubern } from './regeln.js';

export const kennung = (code) => `ageoflands-raum-${saeubern(code).toLowerCase()}`;
const STUECK = 15000, MAX = 12e6; // WebRTC begrenzt die Größe einer Nachricht, darum gehen lange in Stücken auf die Reise
export const zerlege = (t) => { const l = []; for (let i = 0; i === 0 || i < t.length; i += STUECK) l.push((i + STUECK >= t.length ? '.' : '+') + t.slice(i, i + STUECK)); return l; };
export const sammler = (fertig) => { let teile = [], n = 0; return (s) => { if (typeof s !== 'string' || !s) return; n += s.length; if (n > MAX) { teile = []; n = 0; return; } teile.push(s.slice(1)); if (s[0] === '.') { const t = teile.join(''); teile = []; n = 0; fertig(t); } }; };
export const verbindung = { serialization: 'raw', reliable: true };

export class Leitung {
  constructor(code) { this.readyState = 0; this.grund = ''; this.uhr = setTimeout(() => this.aus('Der Gastgeber ist nicht erreichbar. Prüft den Code und die Internetverbindung.'), 25000); this.los(code).catch((e) => { console.warn(e); this.aus('Der Gastgeber ist nicht erreichbar. Prüft den Code und die Internetverbindung.'); }); }
  async los(code) {
    const { Peer } = await import('peerjs'); if (this.readyState === 3) return; const p = (this.peer = new Peer({ debug: 1 }));
    p.on('error', (e) => { if (this.readyState === 1) return; this.aus(e.type === 'peer-unavailable' ? 'Unter diesem Code ist gerade kein Raum offen.' : 'Der Vermittlungsdienst ist nicht erreichbar. Prüft die Internetverbindung.'); });
    p.on('open', () => {
      if (this.c || this.readyState === 3) return; const c = (this.c = p.connect(kennung(code), verbindung)), nimm = sammler((t) => this.onmessage?.({ data: t }));
      c.on('open', () => { clearTimeout(this.uhr); this.readyState = 1; this.onopen?.(); }); c.on('data', nimm); c.on('close', () => this.aus()); c.on('error', () => this.aus());
    });
  }
  send(t) { if (this.readyState === 1) for (const s of zerlege(t)) this.c.send(s); }
  aus(grund = '') { if (this.readyState === 3) return; this.readyState = 3; this.grund = grund; clearTimeout(this.uhr); this.peer?.destroy(); setTimeout(() => this.onclose?.(), 0); }
  /** Kurz warten, damit eine letzte Nachricht noch hinausgeht */
  close() { if (this.readyState === 1) { this.readyState = 2; setTimeout(() => this.aus(), 300); } else this.aus(); }
}
