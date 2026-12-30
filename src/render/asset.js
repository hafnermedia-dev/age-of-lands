// Lädt die in Blender erstellten Modelle (GLB, Meshopt) und wandelt sie in die kompakten Vertexformate des Spiels.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const ORT = () => `${import.meta.env?.BASE_URL ?? '/'}assets/`, L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
const merk = new Map();
/** Netze einer Datei nach Namen; jede Datei wird nur einmal geholt */
export function lade(pfad) { if (!merk.has(pfad)) merk.set(pfad, (async () => { const r = await fetch(`${ORT()}models/${pfad}.glb`); if (!r.ok) throw new Error(`Modell fehlt: ${pfad}`); return lese(await r.arrayBuffer()); })().catch((e) => { merk.delete(pfad); throw e; })); return merk.get(pfad); }
export async function lese(buf) { const g = await L.parseAsync(buf, ''), o = {}; g.scene.traverse((m) => { if (m.isMesh) o[m.name] = m; }); return o; }
export async function bild(pfad) { const r = await fetch(`${ORT()}textures/${pfad}`); if (!r.ok) throw new Error(`Bild fehlt: ${pfad}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }

const werte = (a) => { const k = a.itemSize, o = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) o[i * k + j] = a.getComponent(i, j); return o; };
const klemm = (x) => Math.min(255, Math.max(0, Math.round(x)));
/** Pflanze: Stamm mit Bibliotheksstoff, Blattkarten mit Atlas; Normalen des Laubs zeigen aus der Krone heraus */
export function pflanzeGeo(mesh, REIHEN) {
  const q = mesh.geometry, A = q.attributes, n = A.position.count, g = new THREE.BufferGeometry(), C = werte(A.color), N = werte(A.normal), X = werte(A._nx), mat = werte(A._mat), fl = werte(A._flex), ph = werte(A._ph), uv = werte(A.uv), k = A.color.itemSize, aN = new Int8Array(n * 4), aC = new Uint8Array(n * 4), aT = new Uint8Array(n * 4), aU = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const blatt = mat[i] > 200, L = Math.hypot(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]) > 0.1 ? X : N; for (let j = 0; j < 3; j++) { aN[i * 4 + j] = Math.round(L[i * 3 + j] * 127); aC[i * 4 + j] = klemm(255 * (blatt ? C[i * k + j] * 1.75 : C[i * k + j] ** 0.4545)); } aC[i * 4 + 3] = klemm((blatt ? 0.42 + 0.58 * C[i * k + 3] : C[i * k + 3]) * 255);
    aT[i * 4] = mat[i]; aT[i * 4 + 1] = klemm(fl[i] * 255); aT[i * 4 + 2] = klemm(ph[i] * 255); aU[i * 2] = uv[i * 2] * 65535; aU[i * 2 + 1] = ((4 + uv[i * 2 + 1] * 2) / REIHEN) * 65535;
  }
  g.setAttribute('position', new THREE.BufferAttribute(werte(A.position), 3)); g.setAttribute('aN', new THREE.BufferAttribute(aN, 4, true)); g.setAttribute('normal', g.attributes.aN); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(aU, 2, true)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 4, false)); g.setIndex(q.index); g.tri = q.index.count / 3; return g;
}

/** Gebautes und Gestreutes für plast(): Farbe, Stoffebene und aVs = (Bauphase, Schadensschwelle, Farbgruppe, Verschattung) */
export function bauGeo(mesh, g = new THREE.BufferGeometry()) {
  const q = mesh.geometry, A = q.attributes, n = A.position.count, C = werte(A.color), k = A.color.itemSize, N = werte(A.normal), mat = werte(A._mat), ph = A._phase && werte(A._phase), sch = A._schad && werte(A._schad), gr = A._gruppe && werte(A._gruppe), aN = new Int8Array(n * 4), c = new Uint16Array(n * 3), m = new Uint8Array(n), v = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { aN[i * 4 + j] = Math.round(N[i * 3 + j] * 127); c[i * 3 + j] = Math.min(65535, Math.max(0, C[i * k + j] * 65535)); } m[i] = Math.round(mat[i]); v[i * 4] = ph ? klemm(ph[i] * 255) : 0; v[i * 4 + 1] = sch ? klemm(sch[i] * 255) : 0; v[i * 4 + 2] = gr ? Math.round(gr[i]) : 0; v[i * 4 + 3] = k > 3 ? klemm(C[i * k + 3] * 255) : 255; }
  g.setAttribute('position', new THREE.BufferAttribute(werte(A.position), 3)); g.setAttribute('normal', new THREE.BufferAttribute(aN, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 1)); g.setAttribute('aVs', new THREE.BufferAttribute(v, 4, true)); g.setIndex(q.index); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** Gehäutete Figur aus Blender: Punkte in Metern, bis zu drei Knochen, Farbe mit Farbgruppe (Volk, Haut, Haar …) und Verschattung. sk = Knochenname → Nummer */
export function figurGeo(mesh, sk) {
  const A = mesh.geometry.attributes, n = A.position.count, p = werte(A.position), N = werte(A.normal), C = werte(A.color), k = A.color.itemSize, mat = werte(A._mat), art = werte(A._art), J = werte(A.skinIndex), G = werte(A.skinWeight), kn = mesh.skeleton.bones.map((b) => sk[b.name]);
  const P = new Int16Array(n * 4), aN = new Int8Array(n * 4), aC = new Uint8Array(n * 4), aB = new Uint8Array(n * 4), aW = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const L = [0, 1, 2, 3].map((j) => [kn[J[i * 4 + j]], G[i * 4 + j]]).filter((q) => q[1] > 0.002).sort((a, b) => b[1] - a[1]).slice(0, 3), s = L.reduce((a, q) => a + q[1], 0); let rest = 255;
    L.forEach(([b, w], j) => { if (b == null) throw new Error(`Unbekannter Knochen in ${mesh.name}`); const v = j === L.length - 1 ? rest : Math.round((w / s) * 255); rest -= v; aB[i * 4 + j] = b; aW[i * 4 + j] = v; }); aB[i * 4 + 3] = Math.round(art[i]);
    for (let j = 0; j < 3; j++) { P[i * 4 + j] = Math.round(p[i * 3 + j] * 8000); aN[i * 4 + j] = Math.round(N[i * 3 + j] * 127); aC[i * 4 + j] = klemm(255 * Math.max(0, C[i * k + j]) ** (1 / 2.2)); } aN[i * 4 + 3] = Math.round((k > 3 ? C[i * k + 3] : 1) * 127); aC[i * 4 + 3] = Math.round(mat[i]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 4, true)); g.setAttribute('aN', new THREE.BufferAttribute(aN, 4, true)); g.setAttribute('normal', g.attributes.aN); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(aB, 4, false)); g.setAttribute('aW', new THREE.BufferAttribute(aW, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(mesh.geometry.index.array), 1)); return g;
}
/** Gestalten einer Figurendatei in fester Reihenfolge: Name, Volk, Zeitalter von/bis und drei Netzstufen */
export function gestalten(netze, sk) {
  const G = []; for (const m of Object.values(netze)) { const [, name, l] = /^(.+)_(\d)$/.exec(m.name), u = m.userData, geo = figurGeo(m, sk); (G[u.nr] ||= { name, civ: u.volk, ab: u.ab, bis: u.bis, lods: [] }).lods[l] = { tri: geo.index.count / 3, geo }; } return G;
}
const formen = new Map(), offen = [];
/** Geometrie eines Modells sofort in die Hand; sie füllt sich, sobald die Datei da ist */
export function form(datei, name) {
  const s = `${datei}|${name}`; if (formen.has(s)) return formen.get(s); const g = new THREE.BufferGeometry(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); formen.set(s, g);
  offen.push(lade(datei).then((o) => { if (!o[name]) throw new Error(`Netz fehlt: ${s}`); bauGeo(o[name], g); })); return g;
}
export const LANDSCHAFT = ['felsen', 'holz', 'mine', 'dinge', 'arbeit', 'stapel', 'stadtteile', 'schiffe', 'truhe', 'gebeine'];
export const ladeLandschaft = async () => { await Promise.all(LANDSCHAFT.map((n) => lade(`landschaft/${n}`))); await Promise.all(offen); };
