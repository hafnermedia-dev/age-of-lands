// Materialbibliothek zur Laufzeit: lädt die gebackenen PBR-Texturen als Arrays und liefert den Shaderteil,
// der sie ohne UV über die Hauptachse der Fläche aufträgt (Farbe, Normale, Rauheit, Metall, Vertiefungen).
import * as THREE from 'three';
import { OBJEKT, BODEN } from './materialien.js';
import { bild } from './asset.js';
import { shaderTeile, pbrTeile } from './figurshader.js';
import { U, FOW, lochen, TEXTUR } from './shared.js';

const leer = () => { const t = new THREE.DataArrayTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, 1); t.needsUpdate = true; return t; };
export const S = { tObjA: { value: leer() }, tObjN: { value: leer() }, tBodA: { value: leer() }, tBodN: { value: leer() }, uStoff: { value: OBJEKT.map((o) => new THREE.Vector4(o.rau, o.metall, o.mass, 1)) }, uStoffK: { value: 1 } };
let laden = null;
async function streifen(name, L, teiler) {
  const n = L.length, fest = L.filter((o) => !o.eigen).length;
  const b = await createImageBitmap(await (await fetch(`${import.meta.env.BASE_URL}grafik/${name}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), k = b.width / teiler, d = new Uint8Array(k * k * 4 * n), c = new OffscreenCanvas(k, k), g = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < fest; i++) { g.drawImage(b, 0, i * b.width, b.width, b.width, 0, 0, k, k); d.set(g.getImageData(0, 0, k, k).data, i * k * k * 4); await 0; } b.close();
  for (let i = fest; i < n; i++) { const e = await bild(`${L[i].name}_${name.slice(-1)}.webp`); g.drawImage(e, 0, 0, k, k); d.set(g.getImageData(0, 0, k, k).data, i * k * k * 4); e.close(); }
  const t = new THREE.DataArrayTexture(d, k, k, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return [t, d, k];
}
/** Lädt alle Texturen einmal; teiler 2 halbiert die Auflösung für schwache Geräte */
export function ladeStoffe(teiler = 1) {
  return (laden ||= (async () => {
    const [oa, on, ba, bn] = await Promise.all([streifen('objekt_a', OBJEKT, teiler), streifen('objekt_n', OBJEKT, teiler), streifen('boden_a', BODEN, teiler), streifen('boden_n', BODEN, teiler)]);
    OBJEKT.forEach((_, i) => { const [, d, k] = oa; let s = 0, m = 0; for (let j = i * k * k * 4; j < (i + 1) * k * k * 4; j += 68) { s += d[j] * 0.3 + d[j + 1] * 0.6 + d[j + 2] * 0.1; m++; } S.uStoff.value[i].w = 127 / (s / m); });
    S.tObjA.value = oa[0]; S.tObjN.value = on[0]; S.tBodA.value = ba[0]; S.tBodN.value = bn[0];
  })());
}
export { shaderTeile, pbrTeile };

/** Wolkenschatten: große, langsam ziehende Flecken; wirken nur auf direktes Sonnenlicht */
export const WOLKE = `float wolke(vec2 p){ float a = texture2D(uNoise, p*.0045 + uTime*vec2(.0016,.0009)).r*.65 + texture2D(uNoise, p*.012 + uTime*vec2(.0022,-.0004)).g*.35; return mix(1., .52, smoothstep(.54,.74,a)*uWolke); }`;
/** Licht nach Vertiefung und Wolken abdunkeln; ersetzt den aomap-Baustein */
export const LICHT = (ao) => `float gAo = ${ao}; reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= gAo; { float w = wolke(vW.xz) * mix(.55, 1., gAo); reflectedLight.directDiffuse *= w; reflectedLight.directSpecular *= w; }`;
/** Material für alles Gebaute und Gestreute: Vertexfarbe × Bibliothek, Schnee, Nässe, Ruß, Kriegsnebel.
 *  build: wächst von unten (uBuild) und verkohlt (uBurn); team: Platzhalterfarbe wird zur Instanzfarbe; platz: verschwindet, wo gebaut wurde */
export function plast({ build = false, team = false, platz = false, fuss = 0.35, own = {}, relief = 1, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, vertexColors: true, ...rest });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, S, { uBuild: { value: 99 }, uBurn: { value: 0 }, uPhase: { value: 2 }, uSchad: { value: 0 }, uGr: { value: [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)] }, uTeam: { value: new THREE.Color(0x3a6ad0) } }, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aMat; attribute vec4 aVs; varying vec4 vVs; varying float vMat; varying vec3 vP, vNo, vW; uniform sampler2D uWear; uniform float uN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP = position; vNo = normal; vMat = aMat; vVs = aVs; // ohne Attribut liefert WebGL (0, 0, 0, 1): keine Stufen, volle Helligkeit
        #ifdef USE_INSTANCING
        ${platz ? 'if (texture2D(uWear, instanceMatrix[3].xz/uN).a > .3) transformed *= 0.;' : ''}
        vP += fract(instanceMatrix[3].xyz*vec3(.37,.0,.61))*7.;
        #endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 w4 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw4 = instanceMatrix * w4;\n#endif\nvW = (modelMatrix * w4).xyz; }`);
    if (team) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb = (color.r > .95 && color.b > .95 && color.g < .05) ? instanceColor.rgb : color.rgb;\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${relief ? '' : '#define OHNE_RELIEF\n'}varying vec4 vVs; varying float vMat; varying vec3 vP, vNo, vW; uniform sampler2D uFog, uNoise; uniform float uN, uFow, uWet, uSnow, uTime, uWolke, uBuild, uBurn, uNacht, uPhase, uSchad; uniform vec3 uTeam, uGr[3]; float gSn;\n${WOLKE}`).replace('void main() {', pbrTeile.kopf + '\nvoid main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${build ? 'if (vP.y > uBuild || vVs.x > uPhase || (vVs.y > .01 && uSchad > vVs.y)) discard; { float gr = floor(vVs.z*255. + .5); if (gr > .5) diffuseColor.rgb *= gr < 1.5 ? uGr[0] : gr < 2.5 ? uGr[1] : uGr[2]; } if (vColor.r > .95 && vColor.b > .95 && vColor.g < .05) diffuseColor.rgb = mix(vec3(dot(uTeam, vec3(.3,.6,.1))), uTeam, .86)*.8 + .012;' : ''}
        float fa = floor(vMat/32. + .01), mt = vMat - fa*32.; bool glas = mt > 19.5; { vec3 sp = vP, sn = normalize(vNo); if (fa > 1.5) { sp = sp.zyx; sn = sn.zyx; } else if (fa > .5) { sp = sp.yxz; sn = sn.yxz; } stoff(sp, sn, min(mt, 19.)); } if (glas) { gTex = vec3(1.); gRau = .09; gMet = .55; gHoch = .5; gNh = vec3(.5,.5,.5); } { vec4 nn = texture2D(uNoise, vW.xz*.05 + vP.y*.07); diffuseColor.rgb *= pow(gTex, vec3(2.2)) * (.8 + .4*nn.r);
        ${fuss ? `float fu = smoothstep(${fuss.toFixed(2)}, -.05, vP.y + (nn.g-.5)*.5); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.55,.52,.42) + vec3(.006,.008,.002), fu*.75);` : ''}
        vec3 wn = normalize(vNo); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010,.009,.008), uBurn * smoothstep(.35,.7, nn.g + .15*vP.y*.2)); gSn = uSnow * smoothstep(.35,.8, wn.y) * smoothstep(.25,.5, nn.b + uSnow*.4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.77,.84), gSn*.92); diffuseColor.rgb *= 1. - uWet*.25; }`)
      .replace('#include <emissivemap_fragment>', 'if (glas) totalEmissiveRadiance += vec3(1.,.50,.17) * uNacht * step(.3, fract(sin(dot(floor(vW*1.7), vec3(12.9,78.2,37.7)))*4375.5)) * 1.6;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(gRau + (.5 - gHoch)*.3, .7, gSn) - uWet*.35, .12, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet * (1.-gSn);')
      .replace('#include <normal_fragment_maps>', 'normal = stoffNormale(normal, 1.*(1.-gSn*.7));').replace('#include <aomap_fragment>', LICHT('mix(.62, 1.08, gHoch) * vVs.a')).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FOW); lochen(s);
  }; m.customProgramCacheKey = () => `plast${build}${team}${platz}${fuss}${relief}${TEXTUR.fein}`; return m;
}
