// Kartenvorschau für Lobby und Gefecht: Gelände, Wälder, Vorkommen und Startpunkte aus denselben Werten wie die spätere Partie.
import { N } from '../sim/data.js';
import { MODES } from '../sim/modes.js';
import { generateMap, basen } from '../sim/map.js';
import { FARBEN } from '../render/shared.js';

const lager = new Map();
export const schluessel = (r) => ['seed', 'land', 'groesse', 'hirsche', 'woelfe', 'mode', 'n'].map((k) => r[k]).join('/');
export function kartenbild(r) {
  const k = schluessel(r); if (lager.has(k)) return lager.get(k);
  const m = generateMap(r.seed, { n: r.n || 4, hill: !!MODES[r.mode]?.rules.hill, land: r.land, groesse: r.groesse, hirsche: r.hirsche, woelfe: r.woelfe }), Q = 3, c = document.createElement('canvas'); c.width = c.height = N * Q;
  const x = c.getContext('2d'), b = document.createElement('canvas'); b.width = b.height = N; const y = b.getContext('2d'), d = y.createImageData(N, N), gras = { winter: [206, 212, 214], steppe: [172, 150, 88] }[r.land] || [128, 134, 76];
  for (let z = 0; z < N; z++) for (let a = 0; a < N; a++) {
    const h = m.heightAt(a + 0.5, z + 0.5), s = (m.heightAt(a + 1, z + 1) - m.heightAt(a, z)) * 60, i = (z * N + a) * 4, f = h < -0.3 ? [58, 92, 104] : h < 0 ? [112, 142, 132] : h < 0.5 ? [196, 174, 124] : h > 3.6 ? [146, 128, 98] : gras;
    for (let q = 0; q < 3; q++) d.data[i + q] = f[q] + (h > 0 ? s : 0); d.data[i + 3] = 255;
  }
  y.putImageData(d, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(b, 0, 0, N * Q, N * Q);
  const punkt = (o, w, f) => { x.fillStyle = f; x.fillRect(o.x * Q - w / 2, o.z * Q - w / 2, w, w); }; for (const e of m.res) if (e.type === 'tree') punkt(e, 3.4, r.land === 'winter' ? '#4d6157' : '#3d5527');
  for (const e of m.res) if (e.type !== 'tree') punkt(e, e.type === 'mine' ? 8 : 5, { mine: '#f4f2e6', berry: '#b3261e', deer: '#6b3f1c' }[e.type]);
  for (const s of m.sites) { x.fillStyle = '#e6b53c'; x.strokeStyle = '#2a1408'; x.lineWidth = 2; x.beginPath(); x.moveTo(s.x * Q, s.z * Q - 8); x.lineTo(s.x * Q + 8, s.z * Q); x.lineTo(s.x * Q, s.z * Q + 8); x.lineTo(s.x * Q - 8, s.z * Q); x.closePath(); x.fill(); x.stroke(); }
  lager.set(k, c); if (lager.size > 12) lager.delete(lager.keys().next().value); return c;
}
/** punkte[i]: { farbe, kurz, text, ich, frei } für Startpunkt i */
export function kartenfeld(r, punkte) {
  return `<div class="karte" data-karte="${schluessel(r)}"><canvas width="480" height="480" role="img" aria-label="Vorschau der Karte"></canvas>${basen(r.groesse).slice(0, punkte.length).map((b, i) => { const p = punkte[i]; return `<button type="button" class="ort ${p.ich ? 'ich' : ''} ${p.farbe == null ? 'leer' : ''}" data-ort="${i}" style="left:${(b.x / N) * 100}%;top:${(b.z / N) * 100}%;${p.farbe == null ? '' : `--f:${FARBEN[p.farbe]}`}" title="${p.text}" aria-label="${p.text}" aria-pressed="${!!p.ich}" ${p.frei ? '' : 'disabled'}>${p.farbe == null ? i + 1 : `<span translate="no">${p.kurz}</span>`}</button>`; }).join('')}</div>`;
}
/** Zeichnet die Vorschauen in el, nachdem ihr HTML eingesetzt wurde */
export function male(el, r) { const c = el.querySelector('.karte canvas'); if (c) c.getContext('2d').drawImage(kartenbild(r), 0, 0); }
