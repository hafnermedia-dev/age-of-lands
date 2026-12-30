// Bildkette: Szene in HDR → Umgebungsverdeckung in halber Auflösung → Überstrahlung → Tonwerte, Farbstimmung, Kantenglättung.
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
/** Farbstimmung, Randabdunklung und feines Korn gegen Streifen; immer als letzter Schritt */
const ENDE = `float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.06); c = mix(c, c*c*(3.-2.*c), .16); c += mix(vec3(-.006,.0,.014), vec3(.012,.005,-.010), smoothstep(.1,.8,l)); // kühle Schatten, warme Lichter
        vec2 q = v - .5; c *= 1. - dot(q,q)*.16; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453) - .5)/255.;`;
/** Stufen: Glättung (MSAA), Verdeckung (Proben), Überstrahlung, FXAA */
export const STUFEN = [{ msaa: 0, ao: 0, bloom: 0, fxaa: 1 }, { msaa: 0, ao: 6, bloom: 1, fxaa: 1 }, { msaa: 4, ao: 9, bloom: 1, fxaa: 0 }, { msaa: 4, ao: 16, bloom: 1, fxaa: 0 }];
export class Post {
  constructor(r) {
    this.r = r; this.sc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); this.w = this.h = 0; this.st = STUFEN[2]; this.skala = 1; // Anteil der Auflösung, mit dem die Szene gerechnet wird; der letzte Schritt vergrößert und schärft nach
    this.ao = mat(`varying vec2 v; uniform sampler2D tD; uniform vec2 uPx; uniform vec4 uP; uniform float uR; 
      float z(vec2 u){ float d = texture2D(tD, u).x; return uP.z*uP.w / (uP.w - d*(uP.w - uP.z)); }
      vec3 pos(vec2 u){ float q = z(u); return vec3((u*2.-1.)*uP.xy*q, -q); }
      void main(){ vec3 p = pos(v); if (-p.z > uP.w*.6) { gl_FragColor = vec4(1.); return; }
        vec3 a = pos(v+vec2(uPx.x,0.))-p, b = p-pos(v-vec2(uPx.x,0.)), c = pos(v+vec2(0.,uPx.y))-p, d = p-pos(v-vec2(0.,uPx.y)); vec3 n = normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
        float ph = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2832, o = 0., R = uR, s = R/(-p.z)/uP.y*.5; s = min(s, .12);
        for (int i = 0; i < PROBEN; i++) { float t = (float(i)+.5)/float(PROBEN), w = ph + float(i)*2.39996; vec2 u = v + vec2(cos(w)*uP.y/uP.x, sin(w))*s*t; vec3 e = pos(u) - p; float l = length(e); o += max(0., dot(n, e)/(l+1e-4) - .12) * smoothstep(R*1.3, R*.35, l); }
        gl_FragColor = vec4(clamp(1. - o*2.1/float(PROBEN), 0., 1.), -p.z*.01, 0., 1.); }`, { tD: { value: null }, uPx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector4() }, uR: { value: 0.9 } });
    this.bl = mat(`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec2 c = texture2D(t, v).rg; float s = c.r, w = 1.; for (int i = -3; i <= 3; i++) if (i != 0) { vec2 q = texture2D(t, v + d*float(i)).rg; float k = exp(-float(i*i)*.12)*step(abs(q.g-c.g), .004 + c.g*.02); s += q.r*k; w += k; } gl_FragColor = vec4(s/w, c.g, 0., 1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.dn = mat(`varying vec2 v; uniform sampler2D t; uniform vec2 d; uniform float hell; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i&1), float(i>>1))*2.-1.; c += min(texture2D(t, v + o*d).rgb, vec3(12.)); } c *= .25; if (hell > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(hell, hell*2.4, l); } gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() }, hell: { value: 0 } });
    this.up = mat(`varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, v).rgb*4.; for (int i = 0; i < 4; i++) { float a = float(i)*1.5708; c += texture2D(t, v + vec2(cos(a), sin(a))*d*1.5).rgb*2. + texture2D(t, v + vec2(cos(a+.785), sin(a+.785))*d*1.8).rgb; } gl_FragColor = vec4(c/16., 1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = mat(`varying vec2 v; uniform sampler2D tC, tA, tB; uniform vec2 uPx; uniform float uAo, uBl, uBel, uTime; uniform vec3 uTon;
      vec3 aces(vec3 c){ c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c = (c*(c + .0245786) - .000090537)/(c*(.983729*c + .4329510) + .238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c, 0., 1.); }
      #ifdef TIEFE
      uniform sampler2D tD; uniform vec4 uFokus; // Entfernung des Motivs, größter Zerstreuungskreis in Bildpunkten, nahe und ferne Ebene
      float weite(vec2 u){ float d = texture2D(tD, u).x; return uFokus.z*uFokus.w/(uFokus.w - d*(uFokus.w - uFokus.z)); }
      float kreis(float z){ float d = abs(z - uFokus.x); return clamp((d - uFokus.x*.22)/z*.9, 0., 1.)*uFokus.y; }
      vec3 bild(vec2 u){ float z0 = weite(u), c0 = kreis(z0); vec3 s = max(texture2D(tC, u).rgb, 0.); float w = 1., a = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2832; for (int i = 1; i <= 28; i++) { float r = sqrt(float(i)/28.)*uFokus.y, p = a + float(i)*2.39996; vec2 q = u + vec2(cos(p), sin(p))*r*uPx; float z = weite(q), c = kreis(z); if (z > z0) c = min(c, c0); float k = smoothstep(r - 1., r + 1., c); s += min(max(texture2D(tC, q).rgb, 0.), vec3(9.))*k; w += k; } return s/w; }
      #else
      #define bild(u) max(texture2D(tC, u).rgb, 0.)
      #endif
      vec3 hol(vec2 u){ vec3 c = bild(u);
        #ifdef AO
        float a = texture2D(tA, u).r; float l = dot(c, vec3(.3,.6,.1)); c *= mix(1., a, uAo*(1. - .45*smoothstep(.2, 1.2, l)));
        #endif
        #ifdef BLOOM
        c += texture2D(tB, u).rgb*uBl;
        #endif
        c *= uBel*uTon; c = aces(c); c = pow(c, vec3(1./2.2)); return c; }
      void main(){ vec3 c = hol(v);
        #ifndef FXAA
        ${ENDE}
        #endif
        gl_FragColor = vec4(c, 1.); }`, { tC: { value: null }, tA: { value: null }, tB: { value: null }, tD: { value: null }, uFokus: { value: new THREE.Vector4() }, uPx: { value: new THREE.Vector2() }, uAo: { value: 0.85 }, uBl: { value: 0.09 }, uBel: { value: 1.95 }, uTon: { value: new THREE.Vector3(1, 1, 1) }, uTime: { value: 0 } });
    // Kantenglättung auf dem fertigen 8-Bit-Bild: jeder Nachbarpunkt ist nur noch ein Texturzugriff
    this.gl = mat(`varying vec2 v; uniform sampler2D tC; uniform vec2 uPx; uniform float uScharf;
      #define hol(u) texture2D(tC, u).rgb
      void main(){ vec3 c = hol(v);
        vec3 L = vec3(.299,.587,.114), nw = hol(v-uPx*.5), se = hol(v+uPx*.5), ne = hol(v+uPx*vec2(.5,-.5)), sw = hol(v+uPx*vec2(-.5,.5)); float a = dot(nw,L), b = dot(ne,L), d = dot(sw,L), e = dot(se,L), m = dot(c,L), mn = min(m,min(min(a,b),min(d,e))), mx = max(m,max(max(a,b),max(d,e)));
        if (mx - mn > max(.04, mx*.1)) { vec2 r = vec2(-((a+b)-(d+e)), (a+d)-(b+e)); r = clamp(r/(min(abs(r.x),abs(r.y)) + max((a+b+d+e)*.03, .008)), -6., 6.)*uPx; c = .5*(hol(v - r/6.) + hol(v + r/6.)); } vec3 u = min(min(nw, ne), min(sw, se)), o = max(max(nw, ne), max(sw, se)); c = clamp(c + (c - (nw+ne+sw+se)*.25)*uScharf, min(c, u) - .02, max(c, o) + .02);
        ${ENDE} gl_FragColor = vec4(c, 1.); }`, { tC: { value: null }, uPx: this.fin.uniforms.uPx, uScharf: { value: 0 } });
  }
  /** fein: Abweichungen von der Stufe, etwa { msaa, fxaa, ao, bloom } */
  stufe(i, fein) { this.st = { ...STUFEN[i], ...fein }; const d = {}; if (this.st.ao) d.AO = 1; if (this.st.bloom) d.BLOOM = 1; if (this.st.fxaa) d.FXAA = 1; this.fin.defines = d; this.fin.needsUpdate = true; this.ao.defines = { PROBEN: this.st.ao || 1 }; this.ao.needsUpdate = true; this.w = 0; }
  groesse() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()); s.set(Math.max(1, Math.round(s.x * this.skala)), Math.max(1, Math.round(s.y * this.skala))); if (s.x === this.w && s.y === this.h) return; this.dispose(); this.w = s.x; this.h = s.y; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, hw = Math.max(1, s.x >> 1), hh = Math.max(1, s.y >> 1); this.a = new THREE.WebGLRenderTarget(s.x, s.y, { ...o, depthBuffer: true, samples: this.st.msaa }); if (this.st.ao || this.fokus != null) this.a.depthTexture = new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType); if (this.st.ao) { this.o1 = new THREE.WebGLRenderTarget(hw, hh, o); this.o2 = new THREE.WebGLRenderTarget(hw, hh, o); } if (this.st.fxaa) this.l = new THREE.WebGLRenderTarget(s.x, s.y, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.b = []; if (this.st.bloom) for (let i = 1; i < 6; i++) this.b.push(new THREE.WebGLRenderTarget(Math.max(1, s.x >> i), Math.max(1, s.y >> i), o)); }
  zug(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r, F = this.fin.uniforms; if (this.fokus != null && this.a && !this.a.depthTexture) this.w = 0; this.groesse(); r.setRenderTarget(this.a); r.render(scene, cam); this.info = { ...r.info.render }; const auto = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    if (this.st.ao) { const u = this.ao.uniforms, f = Math.tan((cam.fov * Math.PI) / 360); u.tD.value = this.a.depthTexture; u.uPx.value.set(1 / this.w, 1 / this.h); u.uP.value.set(f * cam.aspect, f, cam.near, cam.far); this.zug(this.ao, this.o1); this.bl.uniforms.t.value = this.o1.texture; this.bl.uniforms.d.value.set(2 / this.w, 0); this.zug(this.bl, this.o2); this.bl.uniforms.t.value = this.o2.texture; this.bl.uniforms.d.value.set(0, 2 / this.h); this.zug(this.bl, this.o1); F.tA.value = this.o1.texture; }
    if (this.st.bloom) { let s = this.a; this.b.forEach((t, i) => { const u = this.dn.uniforms; u.t.value = s.texture; u.d.value.set(0.5 / s.width, 0.5 / s.height); u.hell.value = i ? 0 : 1.15; this.zug(this.dn, t); s = t; }); r.autoClear = false; for (let i = this.b.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.b[i].texture; this.up.uniforms.d.value.set(1 / this.b[i].width, 1 / this.b[i].height); this.zug(this.up, this.b[i - 1]); } r.autoClear = true; F.tB.value = this.b[0].texture; }
    F.tC.value = this.a.texture; F.uPx.value.set(1 / this.w, 1 / this.h); { const an = this.fokus != null; if (an !== !!this.fin.defines.TIEFE) { if (an) this.fin.defines.TIEFE = 1; else delete this.fin.defines.TIEFE; this.fin.needsUpdate = true; } if (an) { F.tD.value = this.a.depthTexture; F.uFokus.value.set(this.fokus, this.h * 0.011, cam.near, cam.far); } }
    if (this.st.fxaa) { this.zug(this.fin, this.l); this.gl.uniforms.tC.value = this.l.texture; this.gl.uniforms.uScharf.value = Math.min(1.4, (1 - this.skala) * 4); this.zug(this.gl, null); } else this.zug(this.fin, null); void auto;
  }
  dispose() { for (const t of [this.a, this.l, this.o1, this.o2, ...(this.b || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } this.a = this.l = this.o1 = this.o2 = null; }
}

/** Umgebungslicht aus einem gerechneten Himmel, vorgefiltert für Rauheit; wird bei Tageszeitwechsel erneuert */
export class Himmel {
  constructor(r) { this.pm = new THREE.PMREMGenerator(r); this.sc = new THREE.Scene(); this.m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { zen: { value: new THREE.Color(0.17, 0.31, 0.62) }, hor: { value: new THREE.Color(0.72, 0.78, 0.82) }, bod: { value: new THREE.Color(0.17, 0.15, 0.09) }, son: { value: new THREE.Color(1, 0.84, 0.6) }, dir: { value: new THREE.Vector3(0, 1, 0) } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 zen, hor, bod, son, dir; void main(){ vec3 n = normalize(d); float y = n.y; vec3 c = y > 0. ? mix(hor, zen, pow(y, .45)) : mix(hor*.55, bod, smoothstep(0., -.25, y)); float s = max(0., dot(n, dir)); c += son*(pow(s, 6.)*.5 + pow(s, 90.)*3.); gl_FragColor = vec4(c, 1.); }' }); this.sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.m)); }
  tex(dir) { this.m.uniforms.dir.value.copy(dir); const t = this.pm.fromScene(this.sc, 0.02); this.alt?.dispose(); this.alt = t; return t.texture; }
}
