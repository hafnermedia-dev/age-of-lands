// Gebäude aus Blender: je Art eine Datei, erst bei Bedarf geladen. Baustil nach Zeitalter oder Ausbaustufe, bewegliche Teile mit Drehpunkt.
import * as THREE from 'three';
import { lade, bauGeo } from './asset.js';
import { NEU, STUFEN } from '../sim/bau.js';

const da = new Map(), leer = new THREE.BufferGeometry(); leer.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); leer.setIndex([0, 1, 2]); leer.computeBoundingSphere();
export const ausBlender = (type) => type in NEU;
const json = (q, d) => { try { return JSON.parse(q); } catch { return d; } };
/** Zerlegt die Netze einer Datei in Stile: { stil: { a, b, rauch, teile } } */
export function zerlege(o) {
  const S = {}; for (const n in o) { const [st, art] = n.split('_'), q = (S[+st] ||= { teile: [], rauch: [] }); if (art === 'a' || art === 'b') { q[art] = bauGeo(o[n]); if (art === 'a') q.rauch = json(o[n].userData.rauch, []); } else { const [weise, achse, tempo] = json(o[n].userData.bewegt, ['dreh', 'y', 0]); q.teile.push({ geo: bauGeo(o[n]), ort: o[n].position.toArray(), weise, achse, tempo }); } }
  return S;
}
const holen = new Map();
export function holeBau(type) { if (!holen.has(type)) holen.set(type, lade(`gebaeude/${type}`).then((o) => { const S = zerlege(o); da.set(type, S); return S; }).catch((e) => { holen.delete(type); throw e; })); return holen.get(type); }
/** Fortgeschrittenster Stil, den Zeitalter oder Ausbaustufe erlauben */
export const stilVon = (S, k) => { const L = Object.keys(S).map(Number).sort((a, b) => a - b); return L.filter((s) => s <= k).at(-1) ?? L[0]; };
export function blenderModell(type, age, b, fein = true) {
  const S = da.get(type); if (!S) return { geo: leer, smoke: [], flag: null, teile: [], warte: holeBau(type) };
  const st = stilVon(S, bauart(type, age, b)), q = S[st]; return { geo: fein ? q.a : q.b, smoke: q.rauch, flag: null, teile: q.teile, stil: st, blender: true };
}
/** Sichtbare Bauart: Gebäude mit Ausbaustufen hinken dem Zeitalter eine Stufe hinterher, bis sie ausgebaut sind */
export const bauart = (type, age, b) => (STUFEN[type] && b?.st != null ? Math.max(b.st, age - 1) : age);
/** Farbwirkung je Volk auf Dach, Wand und Zierwerk */
const VOLK = { albion: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], nordmark: [[0.55, 0.72, 0.95], [0.94, 0.97, 1], [0.8, 0.85, 0.9]], sahran: [[1.12, 0.95, 0.72], [1.1, 0.95, 0.72], [1.08, 0.98, 0.8]] };
export const volksfarben = (civ) => (VOLK[civ] || VOLK.albion).map((c) => new THREE.Vector3(...c));
/** Bewegung eines Teils: t läuft mit der wirklichen Geschwindigkeit des Betriebs */
export function bewege(m, q, t) { if (q.weise === 'hub') m.position[q.achse] = q.ort['xyz'.indexOf(q.achse)] + Math.sin(t * q.tempo) * 0.14; else m.rotation[q.achse] = q.weise === 'dreh' ? t * q.tempo : Math.sin(t * q.tempo) * (q.achse === 'y' ? 0.9 : 0.24); }
