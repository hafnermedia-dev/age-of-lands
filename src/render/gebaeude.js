// Gebäude aus Blender: je Art eine Datei, erst bei Bedarf geladen. Baustil nach Zeitalter oder Ausbaustufe, bewegliche Teile mit Drehpunkt.
import * as THREE from 'three';
import { lade, bauGeo } from './asset.js';
import { STUFEN } from '../sim/bau.js';
import { rng } from '../sim/map.js';

const da = new Map(), leer = new THREE.BufferGeometry(); leer.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); leer.setIndex([0, 1, 2]); leer.computeBoundingSphere();
const json = (q, d) => { try { return JSON.parse(q); } catch { return d; } };
/** Zerlegt die Netze einer Datei in Stile: { stil: { a, b, rauch, fahne, teile } }; Wohnhäuser heißen <stil>v<form> */
export function zerlege(o) {
  const S = {}; for (const n in o) { const [st, art] = n.split('_'), q = (S[st] ||= { teile: [], rauch: [], fahne: null }); if (art === 'a' || art === 'b') { q[art] = bauGeo(o[n]); if (art === 'a') { q.rauch = json(o[n].userData.rauch, []); q.fahne = json(o[n].userData.fahne, null); } } else { const [weise, achse, tempo] = json(o[n].userData.bewegt, ['dreh', 'y', 0]); q.teile.push({ geo: bauGeo(o[n]), ort: o[n].position.toArray(), weise, achse, tempo }); } }
  return S;
}
const holen = new Map();
export function holeBau(type) { if (!holen.has(type)) holen.set(type, lade(`gebaeude/${type}`).then((o) => { const S = zerlege(o); da.set(type, S); return S; }).catch((e) => { holen.delete(type); throw e; })); return holen.get(type); }
/** Fortgeschrittenster Stil, den Zeitalter oder Ausbaustufe erlauben */
export const stilVon = (S, k) => { const L = Object.keys(S).map(Number).sort((a, b) => a - b); return L.filter((s) => s <= k).at(-1) ?? L[0]; };
/** Zahl der Grundrisse je Zeitalter; jedes Haus kommt dazu gespiegelt, in eigenen Maßen und Farben vor */
export const FORMEN = 6;
const WAND = [[1, 1, 1], [1.08, 0.84, 0.5], [0.64, 0.76, 0.88], [1.06, 0.72, 0.58], [0.74, 0.88, 0.64], [0.62, 0.53, 0.45], [1.25, 1.22, 1.15]]; // wirken linear, deshalb kräftig
/** Aussehen eines Wohnhauses aus seiner Nummer; bleibt über Zeitalter und Spielstände dasselbe */
export function hausArt(aera, look = 1, id = look) {
  const R = rng(look * 7919 + id * 131 + 17), j = (a, b) => a + R() * (b - a), W = WAND[(look * 3 + Math.floor(look / 7)) % 7], d = j(0.5, 1.3), w = j(-0.2, 0.2), z = j(0.5, 1.2), h = j(0.94, 1.05);
  return { form: (look + Math.floor(look / FORMEN) * 2 + aera) % FORMEN, spiegel: R() < 0.5, mass: [j(0.96, 1.04), j(0.95, 1.07), j(0.96, 1.04)], farbe: [[d * (1 + w), d, d * (1 - w)], W.map((x) => x * h), [z, z, z]] }; // versetzt, damit auch Reihen hintereinander wechseln
}
const WENDBAR = new Set(['market', 'barracks', 'stable', 'post', 'foundry', 'plantation', 'mill']), EINS = [1, 1, 1];
/** Gemüsegarten neben dem Haus: [Form, x, z, Höhe] in den Furchen des Modells */
const GARTEN = { mill: [['kohl_h', -1.2, 1.3], ['karotte_h', -0.2, 1.3], ['kohl_r', 0.8, 1.3], ['kartoffel_h', 1.2, 0.3], ['karotte_h', 1.2, -0.7]], plantation: [['kartoffel_h', -1.2, 1.2], ['karotte_h', -0.2, 1.2], ['kohl_h', 0.8, 1.2], ['kohl_r', 1.15, 0.2], ['kartoffel_h', 1.15, -0.8]] };
/** Modell eines Gebäudes. Ist seine Datei noch unterwegs, steht `warte` dabei; ein Wohnhaus zeigt solange die nächstliegende Bauart. */
export function blenderModell(type, age, b, fein = true) {
  const stufe = bauart(type, age, b), H = type === 'house' && hausArt(age, b?.look ?? b?.id ?? 1, b?.id ?? 1), datei = H ? `house${Math.min(4, Math.max(0, stufe))}` : type, r = { smoke: [], flag: null, teile: [], garten: [], mass: EINS, farbe: null };
  let S = da.get(datei); if (!S) { r.warte = holeBau(datei); if (H) { const n = [0, 1, 2, 3, 4].filter((e) => da.has(`house${e}`)).sort((x, y) => Math.abs(x - stufe) - Math.abs(y - stufe))[0]; if (n != null) S = da.get(`house${n}`); } if (!S) return { ...r, geo: leer }; }
  const st = H ? Object.keys(S).find((k) => k.endsWith(`v${H.form}`)) : stilVon(S, stufe), q = S[st], sp = H ? H.spiegel : WENDBAR.has(type) && b?.id % 2 === 1, m = sp ? -1 : 1, [sx, sy, sz] = H ? H.mass : EINS, um = ([x, y, z, ...w]) => [x * sx * m, y * sy, z * sz, ...w];
  return { ...r, geo: fein ? q.a : q.b, smoke: q.rauch.map(um), flag: q.fahne && um(q.fahne), teile: q.teile, garten: (GARTEN[type] || []).map(([art, x, z]) => [art, x * m, z]), mass: [sx * m, sy, sz], farbe: H ? H.farbe : null, stil: st, blender: true };
}
/** Was in jeder Partie sofort zu sehen ist, vorab; die Häuser späterer Zeitalter folgen im Hintergrund */
export const ladeGrund = async () => { await Promise.all([lade('gebaeude/wall'), lade('gebaeude/gate'), ...['burgmauer', 'treppe', 'burgturm', 'burgtor', 'hochmauer', 'hochtor', 'niedermauer', 'graben', 'zugbruecke'].map((n) => lade(`gebaeude/${n}`)), ...['towncenter', 'house0', 'house1'].map(holeBau)]); for (const e of [2, 3, 4]) holeBau(`house${e}`).catch(() => {}); };
/** Sichtbare Bauart: beim Wohnhaus zeigt sie die Schicht der Bewohner, das Zeitalter wechselt nur den Grundriss; andere Gebäude mit Ausbaustufen hinken dem Zeitalter eine Stufe hinterher, bis sie ausgebaut sind */
export const bauart = (type, age, b) => (STUFEN[type] && b?.st != null ? (type === 'house' ? b.st : Math.max(b.st, age - 1)) : age);
/** Farbwirkung je Volk auf Dach, Wand und Zierwerk */
const VOLK = { albion: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], nordmark: [[0.55, 0.72, 0.95], [0.94, 0.97, 1], [0.8, 0.85, 0.9]], sahran: [[1.12, 0.95, 0.72], [1.1, 0.95, 0.72], [1.08, 0.98, 0.8]] };
export const volksfarben = (civ, f) => (VOLK[civ] || VOLK.albion).map((c, i) => new THREE.Vector3(...c.map((x, j) => x * (f ? f[i][j] : 1))));
/** Bewegung eines Teils: t läuft mit der wirklichen Geschwindigkeit des Betriebs */
export function bewege(m, q, t) { if (q.weise === 'hub') m.position[q.achse] = q.ort['xyz'.indexOf(q.achse)] + Math.sin(t * q.tempo) * 0.14; else m.rotation[q.achse] = q.weise === 'dreh' ? t * q.tempo : Math.sin(t * q.tempo) * (q.achse === 'y' ? 0.9 : 0.24); }
