// Läuft im Spiel des Gastgebers in einem unsichtbaren Fenster: nimmt Freunde über den Einladungscode an
// und reicht jede Verbindung an den Raumserver auf diesem Rechner weiter.
import { Peer } from 'peerjs';
import { kennung, zerlege, sammler } from './leitung.js';
const app = window.aolApp, HOECHST = 12; let peer = null, raum = '', versuch = 0, uhr = 0; const offen = new Set();

function schluss() { clearTimeout(uhr); const p = peer, alt = [...offen]; peer = null; offen.clear(); if (p && !p.destroyed) p.disconnect(); setTimeout(() => { for (const w of alt) w.close(); p?.destroy(); }, alt.length ? 900 : 0); } // die Absage an die Freunde soll noch ankommen
function hoste(code) { if (code === raum && peer) return; schluss(); raum = code; versuch = 0; if (code) starte(); else app.status(''); }
function starte() {
  const p = (peer = new Peer(kennung(raum), { debug: 1 })), gilt = () => p === peer; app.status('warten');
  const neu = (ms) => { clearTimeout(uhr); uhr = setTimeout(() => { if (gilt()) { p.destroy(); starte(); } }, ms); };
  p.on('open', () => { if (gilt()) { versuch = 0; app.status('offen'); } });
  // Bestehende Verbindungen überleben den Ausfall der Vermittlung; nur neue Freunde brauchen sie
  p.on('disconnected', () => { if (!gilt() || p.destroyed) return; app.status('warten'); clearTimeout(uhr); uhr = setTimeout(() => { if (gilt() && !p.destroyed && p.disconnected) p.reconnect(); }, Math.min(20000, 1500 * ++versuch)); });
  p.on('error', (e) => { if (!gilt() || ['webrtc', 'peer-unavailable'].includes(e.type)) return; app.status('fehler'); if (!p.open && !offen.size) neu(Math.min(20000, 2000 * ++versuch)); });
  p.on('connection', (c) => {
    if (!gilt() || offen.size >= HOECHST) return c.close(); const w = new WebSocket(app.ws), wartet = []; offen.add(w);
    const nimm = sammler((t) => (w.readyState === 1 ? w.send(t) : w.readyState === 0 && wartet.length < 20 && wartet.push(t)));
    w.onopen = () => { for (const t of wartet.splice(0)) w.send(t); }; w.onmessage = (e) => { if (c.open) for (const s of zerlege(e.data)) c.send(s); };
    w.onclose = () => { offen.delete(w); setTimeout(() => c.close(), 300); }; c.on('data', nimm); c.on('close', () => w.close()); c.on('error', () => w.close());
    setTimeout(() => { if (!c.open) { w.close(); c.close(); } }, 20000);
  });
}
app.beiHoste(hoste);
