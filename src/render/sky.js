// Himmel der Sandbox: Tageszeit, Jahreszeit, Regen, Schnee, Nebel, Blitze, Meteore und Brände.
import * as THREE from 'three';
import { U, SUN } from './shared.js';
import { daylight } from '../sim/sandbox.js';

const NOON = SUN.clone(), DROPS = 1700, FLAKES = 2600, BOX = 46, C = new THREE.Color(), D = new THREE.Color();
const mix = (a, b, k) => a + (b - a) * k;

export class Sky {
  constructor(view) {
    this.v = view; this.bolts = []; this.rocks = []; this.flash = 0; this.rain = this.snow = this.haze = 0;
    const box = (n, two) => {
      const g = new THREE.BufferGeometry(), p = new Float32Array(n * (two ? 6 : 3)), e = new Float32Array(n * (two ? 2 : 1));
      for (let i = 0; i < n; i++) { const q = [Math.random() * BOX, Math.random() * BOX, Math.random() * BOX]; if (two) { p.set([...q, ...q], i * 6); e[i * 2 + 1] = 1; } else { p.set(q, i * 3); e[i] = Math.random(); } }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1)); return g;
    };
    this.u = { uTime: U.uTime, uC: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2() }, uA: { value: 0 }, uB: { value: 0 } };
    const wrap = `vec3 wrap(vec3 q){ return mod(q - uC + ${BOX / 2}., ${BOX}.) + uC - ${BOX / 2}.; }`;
    const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute float aE; uniform float uTime; uniform vec3 uC; uniform vec2 uW; varying float vA; ${wrap} void main(){ vec3 q = wrap(position + vec3(uW.x*uTime*5., -uTime*30., uW.y*uTime*5.)); q += aE*vec3(-uW.x*.13, .75, -uW.y*.13); vA = aE; gl_Position = projectionMatrix*viewMatrix*vec4(q,1.); }`, fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor = vec4(.72,.80,.88,(1.-vA)*.42*uA); }' });
    const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute float aE; uniform float uTime; uniform vec3 uC; uniform vec2 uW; ${wrap} void main(){ vec3 q = wrap(position + vec3(uW.x*uTime*2. + sin(uTime*.8+aE*40.)*.9, -uTime*(2.2+aE*1.6), uW.y*uTime*2. + cos(uTime*.7+aE*30.)*.9)); vec4 v = viewMatrix*vec4(q,1.); gl_Position = projectionMatrix*v; gl_PointSize = clamp((60.+aE*70.)/-v.z, 1.5, 9.); }`, fragmentShader: 'uniform float uB; void main(){ float d = length(gl_PointCoord-.5)*2.; if (d>1.) discard; gl_FragColor = vec4(.95,.97,1.,(1.-d*d)*.85*uB); }' });
    this.rm = new THREE.LineSegments(box(DROPS, true), rm); this.sm = new THREE.Points(box(FLAKES), sm); for (const m of [this.rm, this.sm]) { m.frustumCulled = false; m.renderOrder = 6; m.visible = false; view.scene.add(m); }
    this.bm = new THREE.LineBasicMaterial({ color: 0xe8f0ff, transparent: true, fog: false }); this.rg = new THREE.IcosahedronGeometry(0.9, 1); this.mm = new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false });
  }
  /** Stellt Licht und Sonne auf die Werte normaler Partien zurück */
  static reset() { U.uWind.value = U.uHell.value = U.uWolke.value = 1; SUN.copy(NOON); U.uSnow.value = U.uKahl.value = U.uDry.value = U.uFall.value = U.uWet.value = U.uNacht.value = U.uGrid.value = U.uOverK.value = 0; }
  lightning(x, z) {
    const h = this.v.sim.h(x, z), p = []; let a = [x + 6 - Math.random() * 12, h + 42, z + 6 - Math.random() * 12]; const n = 13;
    for (let i = 1; i <= n; i++) { const k = i / n, b = i === n ? [x, h, z] : [mix(a[0], x, 0.25) + (Math.random() - 0.5) * 3.4, h + 42 * (1 - k), mix(a[2], z, 0.25) + (Math.random() - 0.5) * 3.4]; for (const o of [0, 0.07, -0.07]) p.push(a[0] + o, a[1], a[2] + o, b[0] + o, b[1], b[2] + o); if (Math.random() < 0.3) p.push(...b, b[0] + (Math.random() - 0.5) * 7, b[1] - 4, b[2] + (Math.random() - 0.5) * 7); a = b; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.LineSegments(g, this.bm); m.frustumCulled = false; this.v.scene.add(m); this.bolts.push({ m, t: 0 }); this.flash = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.15 : 1;
  }
  meteor(e) { const m = new THREE.Mesh(this.rg, this.mm); m.scale.setScalar(0.6 + e.r * 0.13); this.v.scene.add(m); this.rocks.push({ m, x: e.x, z: e.z, y: this.v.sim.h(e.x, e.z), at: this.v.sim.tick + Math.round(e.t * 20), n: Math.round(e.t * 20) }); }
  update(dt, alpha) {
    const { v } = this, sb = v.sim.sb || v.sim.natur, l = v.look, day = daylight(sb.hour), w = sb.weather, k = 1 - Math.exp(-dt * 1.2), fx = v.fx;
    const goal = { rain: w === 'regen' ? 0.75 : w === 'gewitter' ? 1 : 0, snow: w === 'schnee' ? 1 : 0, haze: Math.max(sb.haze, w === 'nebel' ? 0.85 : w === 'gewitter' ? 0.35 : w === 'regen' || w === 'schnee' ? 0.25 : 0) }; for (const q in goal) this[q] += (goal[q] - this[q]) * k;
    // Sonne: Aufgang 5:30, Untergang 18:30; nachts scheint der Mond von der Gegenseite
    const t = (sb.hour - 5.5) / 13, up = t > 0 && t < 1, a = up ? t * Math.PI : ((((sb.hour - 18.5 + 24) % 24) / 11) * Math.PI), alt = 0.25 + Math.sin(a) * 0.85; SUN.set(-Math.cos(a) * 0.9, alt, 0.42).normalize();
    const low = up ? 1 - Math.min(1, Math.sin(a) * 1.8) : 0, dim = 1 - Math.max(this.rain * 0.5, this.snow * 0.3, this.haze * 0.4); this.flash *= Math.exp(-dt * 6);
    v.sun.color.set(up ? 0xffdfae : 0x8fb0e8).lerp(C.set(0xff8a48), low * 0.75); v.sun.intensity = (up ? mix(2.1, 3.5, day) : 1.6) * mix(1, dim, 0.35 + day * 0.65) + this.flash * 5; v.hemi.intensity = mix(0.42, 0.5, day) * mix(0.85, 1, dim) + this.flash * 1.5; v.scene.environmentIntensity = mix(0.38, 0.62, day) * mix(0.75, 1, dim); v.hemi.color.set(0x7f9cd0).lerp(C.set(0xaec6e0), day);
    const f = v.scene.fog, far = Math.max(0, l.dist - 62); C.set(0x1c2a40).lerp(D.set(0xa9b2ac), Math.max(day, 0.06)); if (low) C.lerp(D.set(0xc98a5c), low * 0.35 * day); f.color.copy(C); f.near = mix(62, 8, this.haze) + far * 1.4; f.far = mix(230, 74, this.haze) + far * 2; v.stimmung = [Math.max(day, 0.02), low * Math.min(1, day * 3), Math.max(this.haze, this.rain, this.snow * 0.8)]; v.scene.background.copy(C).multiplyScalar(0.55);
    const warm = Math.floor(sb.season) % 4, to = (u, g) => { u.value += (g - u.value) * k * 0.6; }; to(U.uSnow, Math.min(1, (sb.yearMin || warm === 3 ? (warm === 3 ? 0.85 : 0) : 0) + (w === 'schnee' ? 0.8 : 0))); to(U.uFall, warm === 2 ? 1 : 0); to(U.uKahl, warm === 3 ? 1 : 0); to(U.uDry, w === 'duerre' ? 1 : warm === 1 && sb.yearMin ? 0.25 : sb.trocken || 0); to(U.uWet, this.rain); U.uNacht.value = Math.max(0, 1 - day * 2.2); U.uHell.value = 0.12 + 0.88 * day * mix(0.6, 1, dim); U.uWind.value = 0.5 + sb.wind * 0.8; U.uWolke.value = up ? 1 - this.haze * 0.7 : 0;
    this.u.uC.value.set(l.x, Math.max(6, v.gy + 9), l.z).lerp(v.cam.position, Math.min(0.75, l.dist / 90)); this.u.uW.value.set(Math.sin(sb.windDir) * sb.wind, Math.cos(sb.windDir) * sb.wind); this.u.uA.value = this.rain; this.u.uB.value = this.snow; this.rm.visible = this.rain > 0.02; this.sm.visible = this.snow > 0.02;
    for (let i = this.bolts.length - 1; i >= 0; i--) { const b = this.bolts[i]; b.t += dt; this.bm.opacity = 1; b.m.visible = b.t < 0.07 || (b.t > 0.11 && b.t < 0.2); if (b.t > 0.2) { v.scene.remove(b.m); b.m.geometry.dispose(); this.bolts.splice(i, 1); } }
    for (let i = this.rocks.length - 1; i >= 0; i--) { const r = this.rocks[i], q = Math.min(1, 1 - (r.at - v.sim.tick - alpha) / r.n), h = (1 - q) * 55; if (q >= 1 || v.sim.tick >= r.at) { v.scene.remove(r.m); this.rocks.splice(i, 1); continue; } r.m.position.set(r.x + h * 0.55, r.y + h, r.z - h * 0.3); r.m.rotation.x += dt * 5; for (let j = 0; j < 3; j++) { fx.fire(r.m.position.x, r.m.position.y, r.m.position.z, 1.4); fx.smoke(r.m.position.x, r.m.position.y + 0.5, r.m.position.z, 0.9, 0.3, 0.5); } }
    for (const [id] of sb.fires) { const e = v.sim.ents.get(id); if (!e || Math.random() > dt * 14 || Math.hypot(e.x - l.x, e.z - l.z) > l.dist * 1.6 + 10) continue; const y = v.sim.h(e.x, e.z), tr = e.type === 'tree'; fx.fire(e.x + Math.random() - 0.5, y + 0.3 + Math.random() * (tr ? 2 : 0.5), e.z + Math.random() - 0.5, tr ? 1.1 : 0.7); if (Math.random() < 0.35) fx.smoke(e.x, y + (tr ? 2.6 : 1), e.z, 0.8, 0.22, 0.5); if (Math.random() < 0.06) v.world.paint(e.x, e.z, 1.6, 1, 60); }
  }
}
