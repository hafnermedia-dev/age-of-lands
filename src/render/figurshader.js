// Shaderbausteine für Figuren und alle Modelle mit Materialebene im Vertex.
import { OBJEKT } from './materialien.js';
import { HOLE } from './shared.js';
/** Fragmentteil: Oberfläche aus der Bibliothek. Erwartet vP (Modellpunkt), vNo (Modellnormale), vMat (Ebene), vAO */
export const pbrTeile = {
  get kopf() { return `
precision highp sampler2DArray;
${HOLE()}
uniform sampler2DArray tObjA, tObjN; uniform vec4 uStoff[${OBJEKT.length}]; uniform float uStoffK;
vec3 gTex; vec3 gNh; vec2 gDx, gDy; float gRau, gMet, gHoch;
void stoff(vec3 P, vec3 N, float mat) {
  int L = int(mat + .5); vec4 q = uStoff[L]; vec3 a = abs(N), dx = dFdx(P), dy = dFdy(P); vec2 uv;
  if (a.y > max(a.x, a.z)) { uv = P.xz; gDx = dx.xz; gDy = dy.xz; } else if (a.x > a.z) { uv = P.zy; gDx = dx.zy; gDy = dy.zy; } else { uv = P.xy; gDx = dx.xy; gDy = dy.xy; }
  uv *= q.z; gDx *= q.z; gDy *= q.z; vec3 s = vec3(uv, float(L)); float l = STUFEVON(tObjA, gDx, gDy);
  gTex = HOLE(tObjA, s, l, gDx, gDy).rgb * q.w * 2.;
  #ifdef OHNE_RELIEF
  gNh = vec3(.5, .5, .55); gHoch = .55;
  #else
  gNh = HOLE(tObjN, s, l, gDx, gDy).rgb; gHoch = gNh.z;
  #endif
  gRau = q.x; gMet = q.y;
}
vec3 stoffNormale(vec3 n, float k) {
  #ifdef OHNE_RELIEF
  return n;
  #else
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, n), b = cross(n, q0), T = a*gDx.x + b*gDy.x, B = a*gDx.y + b*gDy.y;
  float d = max(dot(T,T), dot(B,B)), s = d < 1e-16 ? 0. : inversesqrt(d); vec2 t = (gNh.xy - .5) * 2. * k; return normalize(n + (T*t.x + B*t.y)*s);
  #endif
}`; },
};
export const shaderTeile = {
  /** Vertexkopf: Knochentextur, Instanzdaten, Farbtöne je Person */
  figurVert: `
attribute vec4 aN, aC, aB, aW, iM0, iM1, iM2, iA, iC; uniform sampler2D uAnim; uniform vec2 uAnimS;
varying vec3 vP, vNo, vC, vW; varying float vMat, vAO;
vec3 gP, gN;
void kn(float b, float v, float w, inout vec4 a, inout vec4 c, inout vec4 d) { float x = b*3. + .5; a += w*texture2D(uAnim, vec2(x*uAnimS.x, v)); c += w*texture2D(uAnim, vec2((x+1.)*uAnimS.x, v)); d += w*texture2D(uAnim, vec2((x+2.)*uAnimS.x, v)); }
void haut() {
  vec3 p = position * 4.095875; vec4 a = vec4(0.), c = a, d = a; float v = iA.x*uAnimS.y;
  #ifdef EIN_KNOCHEN
  kn(aB.x, v, 1., a, c, d);
  #else
  float r = 1. - iA.z; kn(aB.x, v, aW.x*r, a, c, d); if (aW.y > 0.) kn(aB.y, v, aW.y*r, a, c, d); if (aW.z > 0.) kn(aB.z, v, aW.z*r, a, c, d);
  if (iA.z > 0.) { v = iA.y*uAnimS.y; kn(aB.x, v, aW.x*iA.z, a, c, d); if (aW.y > 0.) kn(aB.y, v, aW.y*iA.z, a, c, d); if (aW.z > 0.) kn(aB.z, v, aW.z*iA.z, a, c, d); }
  #endif
  vec4 q = vec4(p, 1.); vec3 s = vec3(dot(a,q), dot(c,q), dot(d,q)), n = vec3(dot(a.xyz,aN.xyz), dot(c.xyz,aN.xyz), dot(d.xyz,aN.xyz));
  q = vec4(s, 1.); gP = vec3(dot(iM0,q), dot(iM1,q), dot(iM2,q)); gN = normalize(vec3(dot(iM0.xyz,n), dot(iM1.xyz,n), dot(iM2.xyz,n)) + 1e-6);
}`,
  toene: `
float hs(float k) { return fract(sin(iC.w*91.7 + k*37.3)*4375.85); }
vec3 ton(int art) {
  if (art == 1) return pow(iC.rgb, vec3(.4545));
  if (art == 2) { float h = hs(1.); return h < .3 ? vec3(.89,.69,.56) : h < .62 ? vec3(.82,.60,.46) : h < .85 ? vec3(.71,.49,.36) : vec3(.55,.37,.26); }
  if (art == 3) { float h = hs(2.); return h < .32 ? vec3(.26,.17,.11) : h < .52 ? vec3(.12,.10,.09) : h < .7 ? vec3(.50,.30,.15) : h < .86 ? vec3(.68,.53,.31) : vec3(.62,.60,.57); }
  if (art == 4) { float h = hs(3.); return h < .22 ? vec3(.80,.74,.60) : h < .42 ? vec3(.62,.44,.28) : h < .6 ? vec3(.45,.50,.42) : h < .8 ? vec3(.60,.32,.24) : vec3(.42,.46,.56); }
  if (art == 5) { float h = hs(4.); return h < .25 ? vec3(.46,.37,.26) : h < .5 ? vec3(.36,.34,.32) : h < .72 ? vec3(.55,.47,.34) : h < .88 ? vec3(.34,.27,.21) : vec3(.35,.39,.46); }
  if (art == 6) { float h = hs(5.); return h < .28 ? vec3(.44,.26,.15) : h < .5 ? vec3(.56,.31,.16) : h < .66 ? vec3(.30,.19,.13) : h < .8 ? vec3(.66,.64,.61) : h < .9 ? vec3(.17,.14,.13) : vec3(.66,.50,.32); }
  return vec3(.5);
}`,
};
