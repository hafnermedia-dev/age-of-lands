// Himmelskuppel: Verlauf, Sonnenhof, treibende Haufenwolken, Sterne. Nur zu sehen, wenn die Kamera den Horizont zeigt
// (Hauptmenü, Zuschauerkameras, Illustrationen); im Spiel blickt sie nach unten und die Kuppel bleibt aus.
import * as THREE from 'three';
import { U, SUN } from './shared.js';
U.uDunst ||= { value: new THREE.Vector4(0.4, 0.45, 0.42, 0) }; // Farbe des Horizonts, w: Stärke (0 = aus)
export class Kuppel {
  constructor(scene) {
    this.u = { uNoise: U.uNoise, uTime: U.uTime, uNacht: U.uNacht, uDunst: U.uDunst, uSun: { value: SUN }, uGlut: { value: 0 }, uTag: { value: 1 }, uGrau: { value: 0 } };
    this.m = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; uniform float uTime, uNacht, uGlut, uTag, uGrau; uniform vec3 uSun; uniform vec4 uDunst;
      float w(vec2 p){ vec2 q = p + (texture2D(uNoise, p*.31).rg - .5)*.35; return texture2D(uNoise, q*.23).r*.42 + texture2D(uNoise, q*.52 + 3.1).g*.28 + texture2D(uNoise, q*1.3 + 7.).b*.18 + texture2D(uNoise, q*3.1).a*.12; }
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(0., dot(d, normalize(uSun))); vec3 hor = uDunst.rgb, glut = vec3(1.05,.50,.20);
        vec3 zen = mix(vec3(.006,.011,.026), mix(vec3(.10,.20,.42), vec3(.13,.17,.30), uGlut), uTag); zen = mix(zen, hor*.7, uGrau); vec3 c = mix(hor, zen, 1. - exp(-h*4.2));
        float tief = exp(-h*5.); c += glut*uTag*(uGlut*(pow(s, 3.)*.34 + .10)*tief + pow(s, 14.)*mix(.16,.42,uGlut) + pow(s, 900.)*6.*(1. - uGrau)); 
        // Wolken auf einer flachen Schicht; zum Horizont hin dichter und in Dunst gehüllt
        vec2 p = d.xz/(h + .16)*.62 + vec2(uTime*.0035, uTime*.0012); vec2 l = normalize(uSun.xz + 1e-4)*.10; float a = w(p), b = w(p + l), dicht = smoothstep(.49 - uGrau*.2, .63, a + tief*.03), licht = clamp(.62 + (a - b)*5., 0., 1.4);
        vec3 hell = mix(vec3(.62,.62,.60), vec3(.98,.60,.34), uGlut*.8), schatten = mix(vec3(.25,.29,.36), vec3(.27,.20,.27), uGlut); vec3 wc = mix(schatten, hell, licht)*mix(.05, 1., uTag); wc += glut*pow(s, 5.)*.4*uGlut*(1. - dicht*.6)*uTag; wc = mix(wc, hor, .25 + uGrau*.45);
        c = mix(c, wc, dicht*smoothstep(.015, .16, h)*.92); 
        vec3 g = floor(d*210.); float st = fract(sin(dot(g, vec3(12.98,78.23,37.71)))*43758.5); c += vec3(.8,.85,1.)*step(.9975, st)*uNacht*(1. - dicht)*smoothstep(.05,.3,h)*(.35 + .5*fract(st*917.));
        gl_FragColor = vec4(max(c, 0.), 1.); }`,
    })); this.m.renderOrder = -20; this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m); this.C = new THREE.Color();
  }
  /** an: 0 bis 1, wie sehr der Horizont ins Bild kommt; fog: Nebelfarbe der Szene; tag 0–1, glut 0–1 (tiefe Sonne), grau 0–1 (Wetter) */
  update(an, cam, fog, tag = 1, glut = 0, grau = 0) { an = +an; this.m.visible = an > 0; U.uDunst.value.w = an; if (!an) return; this.m.position.copy(cam.position); const c = this.C.copy(fog); U.uDunst.value.set(c.r, c.g, c.b, an); this.u.uTag.value = tag; this.u.uGlut.value = glut; this.u.uGrau.value = grau; }
}
