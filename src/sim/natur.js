// Naturkatastrophen in gewöhnlichen Partien: Unwetter, Krankheit, Meteorit. Der Zustand liegt als reines JSON in sim.natur.
import * as Mh from './mathe.js';
import { N, NEUTRAL } from './data.js';
import { KATASTROPHEN, HAEUFIG } from './karten.js';
import { disaster, runJob, burn } from './sandbox.js';

const KRANK = 40, IMMUN = 150, NAH = 2.4, HEILT = 8; // Sekunden, Sekunden, Ansteckungsweite, Reichweite des Feldschers
const an = (s) => Object.keys(KATASTROPHEN).filter((k) => s.rules[k]);
const pause = (s) => Math.round((HAEUFIG[s.rules.haeufig] || HAEUFIG.mittel).min * 1200 * (0.7 + s.rand() * 0.6));
export function initNatur(s) {
  if (!an(s).length) return null; s.map.ground = new Uint8Array(N * N); s.map.deck = new Uint8Array(N * N);
  const n = (s.natur = { weather: 'klar', hour: 9.3, season: s.rules.land === 'winter' ? 3 : 1, dayMin: 0, yearMin: 0, haze: 0, wind: 0.6, windDir: 0.8, trocken: s.rules.land === 'steppe' ? 0.35 : 0, fires: [], jobs: [], naechste: {}, bis: 0 });
  for (const k of an(s)) n.naechste[k] = 2400 + pause(s); return n;
}
const sag = (s, text, o = {}) => s.emit('natur', { text, ...o });
export function ausloesen(s, k) {
  const n = s.natur;
  if (k === 'unwetter') { n.weather = s.rules.land === 'winter' ? 'schnee' : 'gewitter'; n.wind = 1.6; n.windDir = s.rand() * 6.283; n.bis = s.tick + 1200 + Math.floor(s.rand() * 800); s.pace = 0.85; s.farm = 0.7; return sag(s, 'Ein Unwetter zieht auf. Truppen und Felder leiden darunter.'); }
  if (k === 'meteorit') {
    const tc = s.buildings.filter((b) => b.type === 'towncenter');
    for (let i = 0; i < 60; i++) { const x = 14 + s.rand() * (N - 28), z = 14 + s.rand() * (N - 28); if (s.h(x, z) < 0.3 || tc.some((b) => Mh.hypot(b.x - x, b.z - z) < 13)) continue; // Stadtzentren bleiben verschont
      disaster(s, 'meteor', x, z, 4.5); for (let j = 0; j < 2; j++) n.jobs.push({ at: s.tick + 24 + j * 22, k: 'meteor', x: Math.min(N - 6, Math.max(6, x + s.rand() * 14 - 7)), z: Math.min(N - 6, Math.max(6, z + s.rand() * 14 - 7)), r: 2.8 }); n.jobs = n.jobs.filter((q) => !tc.some((b) => Mh.hypot(b.x - q.x, b.z - q.z) < 10)); return sag(s, 'Ein Meteorit stürzt vom Himmel!', { x, z, bad: true }); }
    return;
  }
  // Krankheit: Jedes Volk mit genug Leuten trifft es gleichzeitig, damit niemand allein benachteiligt wird
  for (const p of s.players) { const L = p.out ? [] : s.units.filter((u) => u.owner === p.id && steckbar(s, u)); if (L.length < 8) continue; const a = L[(s.rand() * L.length) | 0]; const nah = L.sort((q, w) => Mh.hypot(q.x - a.x, q.z - a.z) - Mh.hypot(w.x - a.x, w.z - a.z) || q.id - w.id).slice(0, 2 + ((L.length / 12) | 0)); for (const u of nah) u.krank = KRANK; sag(s, 'Eine Krankheit ist unter Euren Leuten ausgebrochen. Feldschere in der Nähe heilen sie.', { p: p.id, x: a.x, z: a.z, bad: true }); }
}
const steckbar = (s, u) => u.owner !== NEUTRAL && !u.krank && !u.def.see && !(u.immun > s.tick) && !u.def.tags.includes('artillery') && u.type !== 'wagon' && u.type !== 'regent' && u.type !== 'explorer';
export function naturTick(s) {
  const n = s.natur; for (let i = n.jobs.length - 1; i >= 0; i--) if (n.jobs[i].at <= s.tick) runJob(s, n.jobs.splice(i, 1)[0]);
  if (s.tick % 10 === 0 && n.fires.length) burn(s); if (s.tick % 20) return;
  for (const k in n.naechste) if (s.tick >= n.naechste[k]) { n.naechste[k] = s.tick + pause(s); ausloesen(s, k); }
  if (n.weather !== 'klar') { if (s.tick >= n.bis) { n.weather = 'klar'; n.wind = 0.6; s.pace = s.farm = 1; sag(s, 'Das Unwetter ist vorüber.'); } else if (n.weather === 'gewitter' && s.rand() < 0.3) disaster(s, 'blitz', 6 + s.rand() * (N - 12), 6 + s.rand() * (N - 12)); }
  if (!s.rules.krankheit) return;
  for (const u of [...s.units]) if (u.krank) {
    let arzt = false; s.near(u.x, u.z, HEILT, (o) => { if (o !== u && o.def.tags.includes('medic') && s.friend(o.owner, u.owner) && !o.krank) arzt = true; });
    u.krank -= arzt ? 8 : 1; if (u.krank <= 0) { u.krank = 0; u.immun = s.tick + IMMUN * 20; continue; }
    s.near(u.x, u.z, NAH, (o) => { if (o !== u && o.kind === 'unit' && steckbar(s, o) && s.rand() < 0.035) o.krank = KRANK; });
    if (!arzt) { u.hp -= u.maxHp * 0.0125; if (u.hp <= 0) s.kill(u, null, null); }
  }
}
