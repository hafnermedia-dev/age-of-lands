// Kleiner WebSocket-Server nach RFC 6455, damit das Spiel ohne Zusatzpakete auskommt. Nur Text, mit Teilnachrichten und Größengrenze.
import { createHash } from 'node:crypto';
const MAX = 12 * 1024 * 1024;
export function annehmen(req, socket, kopf) {
  const key = req.headers['sec-websocket-key']; if (!key || req.headers.upgrade?.toLowerCase() !== 'websocket') { socket.destroy(); return null; }
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
  socket.setNoDelay(true); socket.setTimeout(0); let stuecke = [], laenge = 0, teile = [], teilL = 0, zu = false;
  const w = {
    text() {}, ende() {}, lebt: true, get offen() { return !zu; }, get stau() { return socket.writableLength; },
    sende(o) { if (!zu) rahmen(1, Buffer.from(typeof o === 'string' ? o : JSON.stringify(o))); }, ping() { rahmen(9, Buffer.alloc(0)); },
    schliesse(code = 1000) { if (zu) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); rahmen(8, b); socket.end(); fertig(); },
  };
  function rahmen(op, d) { if (socket.destroyed) return; const n = d.length, h = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10); h[0] = 128 | op; if (n < 126) h[1] = n; else if (n < 65536) { h[1] = 126; h.writeUInt16BE(n, 2); } else { h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); } socket.write(n ? Buffer.concat([h, d]) : h); }
  function fertig() { if (zu) return; zu = true; w.ende(); }
  function lies() {
    if (laenge < 2) return; let b = stuecke.length > 1 ? Buffer.concat(stuecke) : stuecke[0], p = 0;
    while (b.length - p >= 2 && !zu) {
      const op = b[p] & 15, fin = b[p] & 128, mask = b[p + 1] & 128; let n = b[p + 1] & 127, q = p + 2; if (!mask) return w.schliesse(1002);
      if (n === 126) { if (b.length < q + 2) break; n = b.readUInt16BE(q); q += 2; } else if (n === 127) { if (b.length < q + 8) break; n = Number(b.readBigUInt64BE(q)); q += 8; }
      if (n + teilL > MAX) return w.schliesse(1009); if (b.length < q + 4 + n) break;
      const m = b.subarray(q, q + 4), d = Buffer.allocUnsafe(n); for (let i = 0; i < n; i++) d[i] = b[q + 4 + i] ^ m[i & 3]; p = q + 4 + n;
      if (op === 8) return w.schliesse(); if (op === 9) { rahmen(10, d); continue; } if (op === 10) { w.lebt = true; continue; } if (op > 1) return w.schliesse(1003);
      teile.push(d); teilL += n; if (fin) { const t = Buffer.concat(teile).toString(); teile = []; teilL = 0; w.lebt = true; w.text(t); }
    }
    b = b.subarray(p); stuecke = b.length ? [b] : []; laenge = b.length;
  }
  let braucht = 0; // große Nachrichten erst zusammensetzen, wenn genug da ist, sonst wird jedes Paket neu kopiert
  const nimm = (d) => { stuecke.push(d); laenge += d.length; if (laenge < braucht) return; lies(); braucht = laenge > 65536 ? laenge * 1.5 : 0; if (braucht && stuecke[0]) { const b = stuecke[0]; if (b.length >= 10) { const n = b[1] & 127; braucht = n === 127 ? Number(b.readBigUInt64BE(2)) + 14 : n === 126 ? b.readUInt16BE(2) + 8 : 0; } } };
  socket.on('data', nimm); socket.on('close', fertig); socket.on('error', () => { socket.destroy(); fertig(); }); if (kopf?.length) queueMicrotask(() => nimm(kopf)); return w;
}
