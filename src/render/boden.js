// Boden, Wasser und Wiese. Der Boden mischt zehn Oberflächen nach Höhe, Hang, Rauschen, Wald, Wegen und Bauten;
// die drei stärksten werden nach ihrer Höhe ineinander geblendet. Das Gras wächst als Feld um die Kamera.
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { U, FOW, SUN, HOLE, TEXTUR, licht } from './shared.js';
import { S, WOLKE, LICHT } from './stoff.js';
import { BODEN } from './materialien.js';
import { pflanze, WIND } from './wald.js';
import { KACHEL, A, AZ } from './laub.js';
import { bueschel } from './baum.js';

/** Großräumige Farbschwankung, gleich für Boden und Gras, damit die Wiese nahtlos in die Ferne übergeht */
const MAKRO = `vec3 makro(vec2 p){ vec4 a = texture2D(uNoise, p*.0085), b = texture2D(uNoise, p*.031); float k = clamp(a.r*.75 + b.g*.45 - .1, 0., 1.); return mix(vec3(1.34,1.22,1.30), vec3(2.05,1.55,1.30), k) * (.82 + .36*b.a); }`;
export const HOEHE = `float ht(vec2 p){ p = clamp(p, vec2(0.), vec2(uN - .001)); vec2 f = fract(p); ivec2 i = ivec2(p); return mix(mix(texelFetch(uH,i,0).r, texelFetch(uH,i+ivec2(1,0),0).r, f.x), mix(texelFetch(uH,i+ivec2(0,1),0).r, texelFetch(uH,i+ivec2(1,1),0).r, f.x), f.y); }`;

export function bodenMat(stufe = 2) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, S, { uErd: { value: BODEN.map((o) => new THREE.Vector2(o.rau, o.mass)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vNo = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; varying vec3 vW, vNo; uniform sampler2DArray tBodA, tBodN; uniform vec2 uErd[10]; uniform sampler2D uNoise, uWear, uFog, uGround, uOver; uniform float uN, uFow, uTime, uWolke, uOverK, uGrid, uSnow, uFall, uDry, uWet; float gR, gH; vec3 gNb; vec4 wA, wB; vec2 wC; vec2 gBx, gBy;
      ${HOLE()}
      ${WOLKE}\n${MAKRO}
      // Zehn Gewichte in drei Vektoren: Felder mit laufendem Index sind auf vielen Grafikkarten langsam
      #define MISCH(a) float q = clamp(a, 0., 1.), r = 1. - q; wA *= r; wB *= r; wC *= r;
      #define DAZU(ziel, a) { MISCH(a) ziel += q; }
      void rang(int k, float q, inout vec3 m, inout ivec3 A){ bvec3 g = greaterThan(vec3(q), m); A = g.x ? ivec3(k, A.xy) : g.y ? ivec3(A.x, k, A.y) : g.z ? ivec3(A.xy, k) : A; m = g.x ? vec3(q, m.xy) : g.y ? vec3(m.x, q, m.y) : g.z ? vec3(m.xy, q) : m; }
      vec3 linear(vec3 c){ return c*(c*(c*.305306 + .682171) + .012523); }
      void schicht(int k, vec3 P, vec3 n, float mischen, out vec3 c, out vec3 b){ float q = uErd[k].y; vec2 uv = P.xz; if (k == 6) { vec3 a = abs(n); if (a.x > .5 && a.x > a.z) uv = P.zy; else if (a.z > .5) uv = P.xy; } uv *= q; vec2 dx = k == 6 ? dFdx(uv) : gBx*q, dy = k == 6 ? dFdy(uv) : gBy*q; float l = STUFEVON(tBodA, dx, dy); c = HOLE(tBodA, vec3(uv, float(k)), l, dx, dy).rgb; 
        #if STUFE > 0
        b = HOLE(tBodN, vec3(uv, float(k)), l, dx, dy).rgb;
        #else
        b = vec3(.5,.5,dot(c, vec3(.6)));
        #endif
        #if STUFE > 1
        if (mischen > .02) { mat2 r = mat2(.80,.60,-.60,.80); vec2 v = r*uv*.83 + 7.3; vec3 c2 = HOLE(tBodA, vec3(v, float(k)), l, r*dx*.83, r*dy*.83).rgb, b2 = HOLE(tBodN, vec3(v, float(k)), l, r*dx*.83, r*dy*.83).rgb; b2.xy = (transpose(r)*(b2.xy-.5)) + .5; float t = smoothstep(.35,.65, mischen + (b2.z - b.z)*.35); c = mix(c, c2, t); b = mix(b, b2, t); }
        #endif
      }`)
      .replace('#include <color_fragment>', `
        vec2 p = vW.xz; vec4 n0 = texture2D(uNoise, p*.011), n1 = texture2D(uNoise, p*.047), n2 = texture2D(uNoise, p*.21); vec3 gn = normalize(vNo); float slope = 1. - gn.y; vec4 wear = texture2D(uWear, p/uN + (n2.rg-.5)*.004), gr = texture2D(uGround, p/uN + (n2.rg-.5)*.006);
        gBx = dFdx(p); gBy = dFdy(p); wA = vec4(1.,0.,0.,0.); wB = vec4(0.); wC = vec2(0.); float hh = vW.y + (n2.r-.5)*.45;
        DAZU(wA.y, smoothstep(.50,.78, n0.r*.62 + n1.g*.42) * .85); DAZU(wA.z, smoothstep(.60,.76, n1.g*.6 + n2.b*.4) * .62);
        DAZU(wA.w, smoothstep(.12,.55, wear.b + (n2.g-.5)*.35)); DAZU(wB.y, smoothstep(.62,.8, n1.b*.55 + n2.r*.45) * smoothstep(1.1,.5,hh)*.8);
        DAZU(wB.x, 1. - smoothstep(.30,.72, hh)); DAZU(wB.y, smoothstep(.18,.02,hh)*smoothstep(.45,.65,n1.a*.6+n2.g*.4)*.8);
        DAZU(wB.z, smoothstep(.10,.24, slope + (n2.g-.5)*.12));
        DAZU(wA.z, smoothstep(.14,.6, wear.r*(.65+.7*n2.r))); DAZU(wA.z, smoothstep(.25,.7, wear.a + (n2.b-.5)*.5)*.9); DAZU(wB.y, smoothstep(.72,.95, wear.a*.8 + n2.r*.35)*.5);
        DAZU(wB.x, smoothstep(.3,.6,gr.r)); DAZU(wB.z, smoothstep(.3,.6,gr.a)); DAZU(wB.w, smoothstep(.3,.6,gr.b));
        float sn = clamp(max(smoothstep(.3,.6,gr.g), uSnow*smoothstep(.25,.6, uSnow*.75 + (n1.r-.5)*.8 + (n2.g-.5)*.4)*smoothstep(.0,.3,vW.y)*(1.-gr.b*.75)) * (1.-smoothstep(.3,.5,slope)), 0., 1.); DAZU(wC.y, sn);
        vec3 col = vec3(0.), nb = vec3(0.); float sum = 0., rau = 0.; vec3 mr = vec3(-1.); ivec3 Ar = ivec3(0); rang(0, wA.x, mr, Ar); rang(1, wA.y, mr, Ar); rang(2, wA.z, mr, Ar); rang(3, wA.w, mr, Ar); rang(4, wB.x, mr, Ar); rang(5, wB.y, mr, Ar); rang(6, wB.z, mr, Ar); rang(7, wB.w, mr, Ar); rang(9, wC.y, mr, Ar); /* Oberfläche 8 legt niemand an */ int A0 = Ar.x, A1 = Ar.y, A2 = Ar.z; float m0 = mr.x, m1 = mr.y, m2 = mr.z;
        vec3 c0, b0, c1 = vec3(0.), b1 = vec3(0.), c2 = vec3(0.), b2 = vec3(0.); schicht(A0, vW, gn, clamp(n1.b*1.6-.3,0.,1.), c0, b0); bool z1 = m1 > max(.02, m0 - .62), z2 = m2 > max(.04, m0 - .62); /* schwächere Schichten blieben unter der stärksten unsichtbar */ if (z1) schicht(A1, vW, gn, 0., c1, b1); if (z2) schicht(A2, vW, gn, 0., c2, b2);
        float h0 = m0 + b0.z*.5, h1 = z1 ? m1 + b1.z*.5 : -1., h2 = z2 ? m2 + b2.z*.5 : -1., mx = max(h0, max(h1,h2)) - .22; h0 = max(0.,h0-mx); h1 = max(0.,h1-mx); h2 = max(0.,h2-mx); sum = h0+h1+h2;
        vec3 mk = makro(p); c0 = linear(c0); c1 = linear(c1); c2 = linear(c2); if (A0 < 2) c0 *= mk; if (A1 < 2) c1 *= mk; if (A2 < 2) c2 *= mk; { const vec3 eg = vec3(1.05,1.25,1.5), kg = vec3(.72); if (A0 == 2) c0 *= eg; if (A1 == 2) c1 *= eg; if (A2 == 2) c2 *= eg; if (A0 == 5) c0 *= kg; if (A1 == 5) c1 *= kg; if (A2 == 5) c2 *= kg; }
        col = (c0*h0 + c1*h1 + c2*h2)/sum; nb = (b0*h0 + b1*h1 + b2*h2)/sum; rau = (uErd[A0].x*h0 + uErd[A1].x*h1 + uErd[A2].x*h2)/sum; float gruen = wA.x + wA.y;
        col *= .84 + .32*n0.b; col = mix(col, vec3(.012,.010,.009), clamp(wear.g*(.6+.8*n2.g), 0., .88));
        float dry = dot(col, vec3(.3,.6,.1)); col = mix(col, vec3(dry*1.75, dry*1.35, dry*.62), gruen*max(uDry*.75, uFall*.25));
        float nass = max(smoothstep(.16,-.02, vW.y + (n2.g-.5)*.12), uWet*.75); col *= mix(1., .48, nass); rau = mix(rau, .34, nass*.8); col *= mix(1., .35, smoothstep(-.1,-1.6, vW.y));
        if (uOverK > 0.) { vec4 ov = texture2D(uOver, p/uN); col = mix(col, ov.rgb*(.45+.5*n1.r), ov.a*uOverK); } if (uGrid > .5) { vec2 f = abs(fract(p-.5)-.5)/fwidth(p); col = mix(col, vec3(.8,.75,.55), (1.-min(1.,min(f.x,f.y)))*.4); }
        diffuseColor.rgb = col; gR = rau; gNb = nb; gH = mix(1., .74, wear.b) * mix(1., .72, smoothstep(.2,.8,wear.a));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR + (.5-gNb.z)*.2, .15, 1.);')
      .replace('#include <normal_fragment_maps>', '{ vec2 t = (gNb.xy-.5)*1.5; vec3 g = normalize(gn + vec3(t.x, 0., t.y)); normal = normalize((viewMatrix*vec4(g,0.)).xyz); }')
      .replace('#include <aomap_fragment>', LICHT('mix(.55, 1.1, gNb.z)*gH')).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + FOW).replace('void main() {', `#define LAUF\nvoid main() {`);
    s.fragmentShader = `#define STUFE ${stufe}\n` + s.fragmentShader; licht(s);
  }; m.customProgramCacheKey = () => 'boden' + stufe + TEXTUR.fein; return m;
}

U.uHell ||= { value: 1 }; U.uDunst ||= { value: new THREE.Vector4(0, 0, 0, 0) }; U.uWeite ||= { value: 1 }; // Sichtweite aus den Optionen
export const wasserMat = (uH) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...U, uH, uSun: { value: SUN }, uHell: U.uHell, uFlut: { value: 0 } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vW; uniform sampler2D uH, uNoise, uFog; uniform float uTime, uN, uFow, uWolke, uHell, uWind, uFlut; uniform vec3 uSun; uniform vec4 uDunst; uniform float uWeite; ${HOEHE}\n${WOLKE}
  float tief(vec2 p){ if (p.x<0.||p.y<0.||p.x>=uN||p.y>=uN) return 2.6; return max(0., uFlut - ht(p)); }
  void main(){ vec2 p = vW.xz; float t = uTime, fern = length(cameraPosition - vW);
    vec4 a = texture2D(uNoise, p*.035 + t*vec2(.007,.010)), b = texture2D(uNoise, p*.093 - t*vec2(.015,.006)), c = texture2D(uNoise, p*.29 + t*vec2(-.021,.027)), d = texture2D(uNoise, p*.83 + t*vec2(.05,.035)); float ruhe = 1./(1. + fern*.012);
    vec2 n2 = (a.rg-.5)*.9 + (b.gb-.5)*.9 + ((c.rg-.5)*.7 + (d.ab-.5)*.45)*ruhe; vec3 n = normalize(vec3(n2.x*.30*uWind, 1., n2.y*.30*uWind)), v = normalize(cameraPosition - vW);
    float dep = tief(p + n2*.28), fr = .02 + .98*pow(1. - max(0., dot(n, v)), 5.), w = wolke(p);
    // Licht wird mit der Tiefe verschluckt: Rot zuerst, dann Grün
    vec3 durch = exp(-dep*vec3(2.1,.85,.70)*1.15), tint = mix(vec3(.012,.055,.060), vec3(.030,.105,.085), exp(-dep*.8)) * uHell; /* Hochwasser führt Schlamm mit */ float sl = min(1., uFlut*1.4)*smoothstep(3.2,.6,dep); durch *= mix(vec3(1.), exp(-dep*vec3(2.2,2.6,3.4)), sl); tint = mix(tint, vec3(.135,.092,.050)*(.8 + .5*b.r)*uHell, sl*.85); vec3 body = tint*(1. - durch.g*.8) + vec3(.004,.012,.010)*(a.r-.5);
    vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 sky = mix(vec3(.70,.74,.76), vec3(.17,.31,.60), pow(r.y,.45)); sky = mix(sky, vec3(.82,.82,.80), smoothstep(.55,.8, texture2D(uNoise, r.xz/(r.y+.35)*.12 + t*.002).r)*.45)*uHell*.9;
    vec3 hv = normalize(uSun + v); float sp = pow(max(0., dot(n, hv)), 420.)*9. + pow(max(0., dot(n, hv)), 60.)*.16; vec3 col = mix(body, sky, fr) + vec3(1.,.86,.62)*sp*w*uHell;
    // Brandung läuft in Bändern auf das Ufer zu
    float wv = sin(dep*13. - t*1.3 + a.r*8.)*.5+.5, sc = c.r*.55 + d.g*.45, foam = smoothstep(.34,.0,dep)*smoothstep(.55,.72, sc*.7 + wv*.36)*.8 + smoothstep(.07,.0,dep)*smoothstep(.35,.6,sc)*.7;
    col = mix(col, vec3(.62,.66,.64)*uHell*w, clamp(foam,0.,1.)*.85); float al = clamp(1. - durch.g*.92 + fr*.5 + foam*.6 + sp*.2, 0., .97) * smoothstep(-.005,.05,dep); gl_FragColor = vec4(col, al);
    gl_FragColor = mix(gl_FragColor, vec4(uDunst.rgb, 1.), smoothstep(55.*uWeite, 300.*uWeite, fern)*uDunst.w); float e = (p.x<0.||p.y<0.||p.x>uN||p.y>uN) ? .25 + uDunst.w : texture2D(uFog, p/uN).r; vec3 q = gl_FragColor.rgb; float l = dot(q, vec3(.33)); vec3 z = mix(vec3(.0006,.0010,.0016), mix(vec3(l),q,.4)*vec3(.17,.205,.26), smoothstep(0.,.5,e)); z = mix(z, q, smoothstep(.5,1.,e)); gl_FragColor.rgb = mix(q, z, uFow); if (e < .5 && uFow > .5) gl_FragColor.a = max(al, 1. - e*2.*(1.-al)); }`,
});

/** Wiese: ein Raster von Büscheln folgt dem Blickpunkt, jedes steht fest in der Welt. Kostet keine Rechenzeit auf dem Prozessor.
 *  Zoom ändert weder Ort noch Art eines Büschels. Höhere Grafikstufen legen Schichten dazu, die unteren bleiben gleich.
 *  Je Stufe: Zahl der Schichten, Radius der ersten (reicht weit) und der übrigen. */
const ZELLE = 0.62, WIESE = [[1, 22, 0], [2, 30, 19], [3, 36, 25], [5, 42, 29]];
export class Wiese {
  constructor(scene, uH) {
    this.u = { uH, uC: { value: new THREE.Vector2() }, uG: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2() }, uKl: { value: 1 } }; this.geo = new THREE.InstancedBufferGeometry(); const b = bueschel(); this.geo.index = b.index; for (const k in b.attributes) this.geo.setAttribute(k, b.attributes[k]);
    const geo = `uniform sampler2D uH, uWear, uGround, uNoise; uniform vec2 uC, uG, uR; uniform float uKl, uTime, uWind, uN, uSnow; varying vec3 vP, vNo, vC, vW; varying float vMat, vAO; varying vec2 vUv2; vec3 gP, gN;\n${WIND}\n${HOEHE}\n${MAKRO}
      float hx(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
      void form(){ int id = gl_InstanceID, g = int(uG.x), lage = 0; float R = uR.x; if (id >= g*g) { id -= g*g; g = int(uG.y); lage = 1 + id/(g*g); id %= g*g; R = uR.y; } vec2 c = floor(uC/${ZELLE}) + vec2(id % g - g/2, id/g - g/2) /* ganze Zellen, sonst würfelt der Zufall neu */, z = c + float(lage)*211.; float r1 = hx(z), r2 = hx(z+17.3), r3 = hx(z+41.7), r4 = hx(z+73.1); vec2 p = (c + vec2(r1, r2))*${ZELLE}; vMat = 255.; vNo = vec3(0.,1.,0.); vP = position; gN = vec3(0.,1.,0.);
        vec4 n1 = texture2D(uNoise, p*.047), n0 = texture2D(uNoise, p*.011), n2 = texture2D(uNoise, p*.21), we = texture2D(uWear, p/uN), gr = texture2D(uGround, p/uN); float h = ht(p), sl = abs(ht(p+vec2(.5,0.))-h) + abs(ht(p+vec2(0.,.5))-h), d = distance(p, uC);
        float erde = smoothstep(.60,.76, n1.g*.6 + n2.b*.4)*.8, wald = smoothstep(.15,.5, we.b), k = 1. - erde - smoothstep(.1,.4,we.r)*1.2 - step(.12,we.a)*2. - smoothstep(.35,.6,max(max(gr.r,gr.g),max(gr.b,gr.a)))*2. - we.g*2. - wald*.62 - uSnow*1.05; k *= smoothstep(.42,.75,h)*smoothstep(.34,.16,sl); float rand = smoothstep(0., .3, (1. - d/R)/.5 - hx(z+97.9)*.7)*uKl; /* am Rand wächst jedes Büschel für sich aus dem Boden */ k = smoothstep(.12,.55, k - r3*.32);
        if (k < .05 || rand < .02 || p.x < 1. || p.y < 1. || p.x > uN-1. || p.y > uN-1.) { gP = vec3(0.,-50.,0.); vC = vec3(0.); vAO = 0.; vUv2 = vec2(0.); return; }
        float dry = smoothstep(.50,.78, n0.r*.62 + n1.g*.42), blum = smoothstep(.60,.70, n1.a*.7 + n2.a*.3), kk = r4 < .5 ? ${KACHEL.gras2}. : ${KACHEL.gras}.; if (r4 > .994 - dry*.10) kk = ${KACHEL.halm}.; if (r2 < blum*.42) kk = r1 < .55 ? ${KACHEL.weiss}. : ${KACHEL.bunt}.; if (r3 < .10) kk = ${KACHEL.klee}.; if (wald > .4) kk = r4 < .35 ? ${KACHEL.klee}. : ${KACHEL.gras2}.;
        float a = r3*6.283, cs = cos(a), sn = sin(a), hoch = (kk == ${KACHEL.klee}. ? .15 : kk == ${KACHEL.halm}. ? .52 : .34)*(.7 + .6*r1)*mix(.45,1.,k)*rand, breit = (.46 + .28*r2)*mix(.6,1.,k)*mix(.5,1.,rand)*(kk == ${KACHEL.klee}. ? .62 : 1.); vec3 q = vec3(position.x*breit, position.y*hoch, position.z*breit); q = vec3(q.x*cs + q.z*sn, q.y, -q.x*sn + q.z*cs); vec3 o = vec3(p.x, h - .02, p.y); gP = o + q; vec3 we2 = wehen(gP, o, position.y*2.2, r1); float bo = texture2D(uNoise, p*.02 - uTime*vec2(.05,.032)).g; gP += we2 + vec3(.8,0.,.55)*position.y*position.y*hoch*.55*uWind*smoothstep(.42,.72,bo);
        vUv2 = (vec2(mod(kk,${A}.), floor(kk/${A}.)) + vec2(.01 + uv.x*.98, .01 + uv.y*.97))/vec2(${A}., ${AZ}.); vC = makro(p)*(.85 + .3*r2)*mix(vec3(1.), vec3(1.12,1.04,.78), dry*.6)*(kk == ${KACHEL.halm}. ? .62 : 1.)*(1. + .35*smoothstep(.45,.75,bo)*position.y)*mix(1., .55, wald); vAO = mix(.42, 1., position.y)*mix(1.,.8,wald); }`;
    this.mesh = new THREE.Mesh(this.geo, pflanze({ geo, extra: this.u, key: 'wiese', hell: 1.35 })); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 0.5; scene.add(this.mesh); this.stufe = 2;
  }
  update(look) {
    const [n, R0, R1] = WIESE[this.stufe], G = (R) => (R ? Math.ceil(R / ZELLE) * 2 + 2 : 1), a = G(R0), b = G(R1), t = Math.min(1, Math.max(0, (look.dist - 64) / 26)); // blendet erst jenseits des normalen Zooms aus (Sandbox)
    this.u.uG.value.set(a, b); this.u.uR.value.set(R0, R1); this.u.uKl.value = 1 - t; this.mesh.visible = t < 1; this.geo.instanceCount = a * a + (n - 1) * b * b;
    this.u.uC.value.set(look.x - Math.sin(look.yaw) * 4, look.z - Math.cos(look.yaw) * 4);
  }
}
