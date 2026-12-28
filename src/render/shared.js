// Gemeinsame Texturen, Uniforms und Shader-Erweiterungen aller Materialien.
import * as THREE from 'three';
import { N, COLORS } from '../sim/data.js';
import { fbm, rng } from '../sim/map.js';

// Spieler 0 bis 7, Platz 8 gehört den Neutralen (NEUTRAL)
export const TEAM = [...COLORS, 0x8a8172].map((c) => new THREE.Color(c));
const CSS = ['#4c86ea', '#e0483c', '#3fbf74', '#f0bd3a', '#a47be0', '#3cc3d0', '#ef8f4e', '#efe9da']; export const TEAM_CSS = [...CSS, '#cfc4a8'];
const NAMEN = ['Blau', 'Rot', 'Grün', 'Gelb', 'Violett', 'Türkis', 'Orange', 'Weiß']; export const FARBEN = CSS, FARBNAMEN = NAMEN, TEAM_NAME = [...NAMEN];
/** Übernimmt frei gewählte Farben der Seiten; in der Oberfläche werden dunkle Töne aufgehellt. */
export function setTeams(players) {
  COLORS.forEach((c, i) => { const own = players[i]?.color, j = own ? COLORS.indexOf(own) : i; TEAM[i].set(own || c); TEAM_NAME[i] = NAMEN[j < 0 ? i : j]; if (j >= 0) { TEAM_CSS[i] = CSS[j]; return; } const h = TEAM[i].getHSL({}); TEAM_CSS[i] = `#${new THREE.Color().setHSL(h.h, h.s, Math.max(0.55, h.l)).getHexString()}`; });
}
export const SUN = new THREE.Vector3(-0.55, 0.78, 0.42).normalize();

function makeNoise() {
  const S = 256, d = new Uint8Array(S * S * 4);
  const tile = (x, y, f, s) => { // kachelbar durch Überblenden
    const u = x / S, v = y / S, a = fbm(u * f, v * f, s), b = fbm((u - 1) * f, v * f, s), c = fbm(u * f, (v - 1) * f, s), e = fbm((u - 1) * f, (v - 1) * f, s);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    for (let k = 0; k < 4; k++) d[i + k] = Math.min(255, Math.max(0, (tile(x, y, [8, 16, 16, 40][k], 11 + k * 40) - 0.5) * 420 + 128));
  }
  const t = new THREE.DataTexture(d, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;

export const U = {
  uTime: { value: 0 }, uFog: { value: blank }, uFow: { value: 1 }, uNoise: { value: makeNoise() }, uWear: { value: blank }, uN: { value: N },
  // Sandbox: Bodenarten, Einfärbung (Gebiete, Kämpfe), Raster und Jahreszeit
  uGround: { value: none }, uOver: { value: none }, uOverK: { value: 0 }, uGrid: { value: 0 }, uSnow: { value: 0 }, uFall: { value: 0 }, uDry: { value: 0 }, uWet: { value: 0 }, uWolke: { value: 1 }, uNacht: { value: 0 }, uWind: { value: 1 }, uHell: { value: 1 },
};

/** Kriegsnebel im linearen Farbraum: unentdeckt fast schwarz, erkundet entsättigt und gedämpft */
export const FOW = `{ float e = texture2D(uFog, vW.xz / uN).r; vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.3,.59,.11)); vec3 dim = mix(vec3(l), c, .4) * vec3(.17,.205,.26);
  vec3 r = mix(vec3(.0006,.0010,.0016), dim, smoothstep(0., .5, e)); r = mix(r, c, smoothstep(.5, 1., e)); gl_FragColor.rgb = mix(c, r, uFow); }`;
