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
/** Texturzugriff aller Oberflächen. fein: mit Ableitungen und anisotrop (Hoch, Ultra). Sonst eine selbst berechnete Bildstufe: auf eingebauter Grafik mehrfach schneller, bei schrägem Blick kaum weicher. */
export const TEXTUR = { fein: true };
export const HOLE = () => `#ifndef HOLE\n${TEXTUR.fein ? '#define HOLE(t, s, l, dx, dy) textureGrad(t, s, dx, dy)\n#define STUFEVON(t, dx, dy) 0.' : `#define HOLE(t, s, l, dx, dy) textureLod(t, s, l)
float stufeVon(vec2 a, vec2 b, float g){ float p = log2(max(dot(a,a)*g*g, 1e-9)), q = log2(max(dot(b,b)*g*g, 1e-9)); return max((p + q)*.25, max(p, q)*.5 - .75); }
#define STUFEVON(t, dx, dy) stufeVon(dx, dy, float(textureSize(t, 0).x))`}\n#endif\n`;
/** Knappe Lichtformel für Mittel und Niedrig: eine Sonne mit Schatten, Himmelslicht, Umgebung. Gleiche Helligkeit wie die ausführliche von three.js, aber ohne Mehrfachstreuung und Nachschlagetabelle. */
const LICHTKURZ = `vec3 geometryPosition = -vViewPosition, geometryNormal = normal, geometryViewDir = normalize(vViewPosition);
{ float rau = clamp(roughnessFactor, .045, 1.), nv = saturate(dot(normal, geometryViewDir)); vec3 df = diffuseColor.rgb*(1. - metalnessFactor)*RECIPROCAL_PI, f0 = mix(vec3(.04), diffuseColor.rgb, metalnessFactor);
  vec4 r = rau*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float k = min(r.x*r.x, exp2(-9.28*nv))*r.x + r.y; vec3 sp = f0*(-1.04*k + r.z) + (1.04*k + r.w);
  #if NUM_DIR_LIGHTS > 0
  vec3 ls = directionalLights[0].direction, lc = directionalLights[0].color; float nl = saturate(dot(normal, ls));
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if (nl > 0. && receiveShadow) nl *= getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
  #endif
  vec3 h = normalize(ls + geometryViewDir); float nh = saturate(dot(normal, h)), vh = saturate(dot(geometryViewDir, h)), a = rau*rau, a2 = a*a, d = nh*nh*(a2 - 1.) + 1.00001; lc *= nl;
  reflectedLight.directDiffuse += lc*df*.96; reflectedLight.directSpecular += lc*f0*min(a2/(d*d*max(.1, vh*vh)*(a*4. + 2.)), 40.)*RECIPROCAL_PI;
  #endif
  #if NUM_POINT_LIGHTS > 0
  // Mündungsfeuer und Explosionen: nur rechnen, solange sie leuchten
  PointLight pl; IncidentLight il;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_POINT_LIGHTS; i ++) {
  pl = pointLights[ i ]; if (pl.color.r > 0.) { getPointLightInfo(pl, geometryPosition, il); reflectedLight.directDiffuse += saturate(dot(normal, il.direction))*il.color*df; }
  }
  #pragma unroll_loop_end
  #endif
  vec3 ir = ambientLightColor;
  #if NUM_HEMI_LIGHTS > 0
  ir += getHemisphereLightIrradiance(hemisphereLights[0], normal);
  #endif
  #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
  ir += getIBLIrradiance(normal); reflectedLight.indirectSpecular += getIBLRadiance(geometryViewDir, normal, rau)*sp;
  #endif
  reflectedLight.indirectDiffuse += ir*df*(1. - sp); }
`;
/** Setzt die knappe Lichtformel ein, solange die Grafikstufe sie verlangt; Aufruf in onBeforeCompile */
export const licht = (s) => { if (TEXTUR.fein) return; const F = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('Baustein fehlt: ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); }; F('#include <lights_physical_fragment>', ''); F('#include <lights_fragment_begin>', LICHTKURZ); F('#include <lights_fragment_maps>', ''); F('#include <lights_fragment_end>', ''); };
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
const none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;

export const U = {
  uTime: { value: 0 }, uFog: { value: blank }, uFow: { value: 1 }, uNoise: { value: makeNoise() }, uWear: { value: blank }, uN: { value: N },
  // Sandbox: Bodenarten, Einfärbung (Gebiete, Kämpfe), Raster und Jahreszeit
  uGround: { value: none }, uOver: { value: none }, uOverK: { value: 0 }, uGrid: { value: 0 }, uSnow: { value: 0 }, uFall: { value: 0 }, uKahl: { value: 0 }, uDry: { value: 0 }, uWet: { value: 0 }, uWolke: { value: 1 }, uNacht: { value: 0 }, uWind: { value: 1 }, uHell: { value: 1 },
};

// Sichtlöcher: was vor einer ausgewählten Einheit steht, wird rund um sie gerastert ausgeblendet. xy: Bildpunkt, z: Tiefe der Einheit, w: Halbmesser
U.uSicht = { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }; U.uSichtN = { value: 0 }; U.uNahweg = { value: 0 };
const LOCH = (nah) => `uniform vec4 uSicht[8]; uniform int uSichtN; uniform float uNahweg;
void loch(){ float z = 1./gl_FragCoord.w, k = ${nah ? 'smoothstep(uNahweg*.55, uNahweg, z)' : '1.'}; for (int i = 0; i < 8; i++) { if (i >= uSichtN) break; vec4 s = uSicht[i]; if (z < s.z && s.w > 1.) k = min(k, smoothstep(s.w*.55, s.w, distance(gl_FragCoord.xy, s.xy))); } if (k < 1. && fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(.06711056,.00583715)))) > ${nah ? 'k' : '.14 + .86*k'}) discard; }`;
/** Setzt die Sichtlöcher in einen fertigen Shader ein; braucht U in den Uniforms. nah: Laub, das auch dicht vor der Kamera verschwindet; ohneLicht: reiner Tiefendurchgang */
export const lochen = (s, nah, ohneLicht) => { if (!ohneLicht) licht(s); s.fragmentShader = s.fragmentShader.replace('void main() {', LOCH(nah) + '\nvoid main() {\nloch();'); };

/** Kriegsnebel im linearen Farbraum: unentdeckt fast schwarz, erkundet entsättigt und gedämpft */
export const FOW = `{ float e = texture2D(uFog, vW.xz / uN).r; vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.3,.59,.11)); vec3 dim = mix(vec3(l), c, .4) * vec3(.17,.205,.26);
  vec3 r = mix(vec3(.0006,.0010,.0016), dim, smoothstep(0., .5, e)); r = mix(r, c, smoothstep(.5, 1., e)); gl_FragColor.rgb = mix(c, r, uFow); }`;
