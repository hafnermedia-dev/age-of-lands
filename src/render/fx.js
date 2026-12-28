// Partikel (Rauch, Feuer, Staub, Funken), Trümmerphysik, Lichtblitze und Kugeln.
import * as THREE from 'three';
import { Geo, BRICK, PLANK } from './geo.js';
import { U } from './shared.js';
import { plast } from './stoff.js';

const MAX = 5000, MD = 700, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;

export class FX {
  constructor(scene, heightAt) {
    this.h = heightAt; this.i = 0; this.p = Array.from({ length: MAX }, () => ({ l: 0 }));
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(MAX * 3); this.dat = new Float32Array(MAX * 2); this.col = new Float32Array(MAX * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(this.dat, 2)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 3));
    this.uH = { value: 800 };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uH: this.uH, uNoise: U.uNoise, uHell: (U.uHell ||= { value: 1 }) },
      vertexShader: 'attribute vec2 aD; attribute vec3 aC; varying vec3 vC; varying float vA; varying vec2 vS; uniform float uH; void main(){ vec4 v = modelViewMatrix*vec4(position,1.); vC=aC; vA=aD.y; vS=position.xz*.13; gl_Position=projectionMatrix*v; gl_PointSize=min(260., aD.x*uH/-v.z); }',
      fragmentShader: `varying vec3 vC; varying float vA; varying vec2 vS; uniform sampler2D uNoise; uniform float uHell; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; if(d>1.) discard; float n=texture2D(uNoise,gl_PointCoord*.35+vS).r;
        float a=smoothstep(1.,.15,d+(n-.5)*.7)*vA; gl_FragColor=vec4(vC*(.8+.4*n)*(1.05-q.y*.5)*(vC.r > 1. ? 1. : .06+.94*uHell),a); // Rauch leuchtet nachts nicht, Feuer schon
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts);
    // Trümmer als einfache Starrkörper
    const dg = new Geo().fels(0.62, 0, 0, 0, 0xffffff, 5, 1, 0.8, PLANK).build();
    this.deb = new THREE.InstancedMesh(dg, plast({ fuss: 0 }), MD); this.deb.count = MD; this.deb.castShadow = this.deb.receiveShadow = true; this.deb.frustumCulled = false; scene.add(this.deb);
    this.d = Array.from({ length: MD }, () => ({ l: 0 })); this.di = 0;
    for (let i = 0; i < MD; i++) { this.deb.setMatrixAt(i, M.makeScale(0, 0, 0)); this.deb.setColorAt(i, C.set(0xffffff)); }
    this.lights = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa84a, 0, 14, 1.6); scene.add(l); return l; }); this.li = 0;
    const bg = new Geo().kugel(0.095, 0, 0, 0, 0x151515).build(); this.balls = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), 40); this.balls.count = 0; this.balls.frustumCulled = false; this.balls.castShadow = true; scene.add(this.balls);
  }
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = 0.6) {
    const p = this.p[this.i]; this.i = (this.i + 1) % MAX; Object.assign(p, { x, y, z, vx, vy, vz, l: life, m: life, s0, s1, r, g, b, a, grav, drag });
  }
  smoke(x, y, z, size = 0.5, tone = 0.6, alpha = 0.4) { this.add(x + rnd(0.1), y, z + rnd(0.1), 0.25 + rnd(0.12), 0.7 + Math.random() * 0.3, 0.12 + rnd(0.1), 2.6 + Math.random(), size, size * 4, tone, tone * 0.97, tone * 0.92, alpha, 0, 0.25); }
  fire(x, y, z) { this.add(x + rnd(0.25), y, z + rnd(0.25), rnd(0.15), 1 + Math.random(), rnd(0.15), 0.6 + Math.random() * 0.3, 0.75, 0.15, 3.2, 1.15, 0.22, 0.85); }
  dust(x, y, z, k = 1) { this.add(x, y, z, rnd(0.6), 0.35 + Math.random() * 0.4, rnd(0.6), 0.9 + Math.random() * 0.7, 0.3 * k, 1.5 * k, 0.52, 0.43, 0.31, 0.34); }
  flash(x, y, z, k) { const l = this.lights[(this.li = (this.li + 1) % 3)]; l.position.set(x, y, z); l.intensity = k; }
  muzzle(x, y, z, dir, big) {
    const fx = Math.sin(dir), fz = Math.cos(dir), k = big ? 2.3 : 1;
    for (let i = 0; i < 3; i++) this.add(x + fx * i * 0.12 * k, y, z + fz * i * 0.12 * k, fx * 2, 0, fz * 2, 0.09, 0.42 * k, 0.12 * k, 5, 2.6, 0.7, 0.95);
    for (let i = 0; i < (big ? 18 : 5); i++) { const s = (0.6 + Math.random() * 2.6) * k; this.add(x + fx * 0.2, y + rnd(0.05), z + fz * 0.2, fx * s + rnd(0.3 * k), 0.15 + Math.random() * 0.3, fz * s + rnd(0.3 * k), 1.8 + Math.random() * 1.8, 0.2 * k, 1.05 * k, 0.8, 0.78, 0.73, 0.46, -0.05, 1.9); }
    this.flash(x + fx, y + 0.5, z + fz, big ? 60 : 9);
  }
  blood(x, y, z) { for (let i = 0; i < 3; i++) this.add(x, y, z, rnd(0.8), 0.6 + Math.random(), rnd(0.8), 0.45, 0.1, 0.05, 0.24, 0.015, 0.01, 0.8, 6); }
  heal(x, y, z) { for (let i = 0; i < 4; i++) this.add(x + rnd(0.3), y + 0.3 + Math.random() * 0.6, z + rnd(0.3), 0, 0.7, 0, 0.9, 0.09, 0.03, 0.55, 1.5, 0.6, 0.85, 0.01); }
  chips(x, y, z, r, g, b) { for (let i = 0; i < 3; i++) this.add(x, y, z, rnd(1.3), 1 + Math.random() * 1.3, rnd(1.3), 0.6, 0.09, 0.05, r, g, b, 0.95, 7); }
  boom(x, y, z, big, small) {
    const k = big ? 1.7 : small ? 0.6 : 1;
    for (let i = 0; i < 12 * k; i++) this.add(x + rnd(0.3), y, z + rnd(0.3), rnd(2 * k), 2 + Math.random() * 3 * k, rnd(2 * k), 0.7 + Math.random() * 0.5, 0.22, 0.5, 0.17, 0.12, 0.07, 0.95, 8);
    for (let i = 0; i < 10 * k; i++) { this.dust(x + rnd(0.6), y, z + rnd(0.6), 1.5 * k); this.add(x, y, z, rnd(2.5 * k), 0.4 + Math.random(), rnd(2.5 * k), 1.4 + Math.random(), 0.5 * k, 2 * k, 0.28, 0.25, 0.22, 0.42, 0, 1.6); }
    for (let i = 0; i < 7 * k; i++) this.add(x, y + 0.2, z, rnd(1.5), 0.6 + Math.random() * 1.5, rnd(1.5), 0.2 + Math.random() * 0.15, 1 * k, 0.3, 4.5, 1.9, 0.4, 0.9);
    this.flash(x, y + 1, z, 50 * k);
  }
  chunk(x, y, z, vx, vy, vz, sx, sy, sz, col, life = 14) {
    const i = this.di; this.di = (i + 1) % MD; const d = this.d[i];
    Object.assign(d, { x, y, z, vx, vy, vz, sx, sy, sz, l: life, rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, wx: rnd(6), wy: rnd(4), wz: rnd(6), rest: false }); this.deb.setColorAt(i, C.set(col)); this.deb.instanceColor.needsUpdate = true;
  }
  update(dt, wind = 0.25) {
    let n = 0; const { pos, dat, col } = this;
    for (const p of this.p) {
      if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) continue;
      const k = 1 - p.l / p.m, dr = Math.exp(-p.drag * dt); p.vx = p.vx * dr + wind * dt * (p.grav ? 0 : 1); p.vz *= dr; p.vy = p.vy * dr - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z; dat[n * 2] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); dat[n * 2 + 1] = p.a * (1 - k) * Math.min(1, k * 14 + 0.3); col[n * 3] = p.r; col[n * 3 + 1] = p.g; col[n * 3 + 2] = p.b; n++;
    }
    const g = this.pts.geometry; g.setDrawRange(0, n); for (const a of ['position', 'aD', 'aC']) g.attributes[a].needsUpdate = true;
    let dirty = false;
    for (let i = 0; i < MD; i++) {
      const d = this.d[i]; if (d.l <= 0) continue; d.l -= dt; dirty = true;
      if (!d.rest) {
        d.vy -= 12 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt;
        const f = this.h(d.x, d.z) + Math.min(d.sx, d.sy, d.sz) * 0.5;
        if (d.y < f) { d.y = f; if (Math.abs(d.vy) > 1.4) this.dust(d.x, f, d.z, 0.4); d.vy *= -0.3; d.vx *= 0.55; d.vz *= 0.55; d.wx *= 0.4; d.wy *= 0.5; d.wz *= 0.4; if (Math.abs(d.vy) < 0.5) { d.rest = true; const q = Math.PI / 2; d.rx = Math.round(d.rx / q) * q + rnd(0.15); d.rz = Math.round(d.rz / q) * q + rnd(0.15); } }
      }
      const s = d.l < 2 ? d.l / 2 : 1; M.compose(P.set(d.x, d.y - (1 - s) * 0.2, d.z), Q.setFromEuler(E.set(d.rx, d.ry, d.rz)), S.set(d.sx * (d.l > 0 ? s : 0), d.sy * s, d.sz * s)); this.deb.setMatrixAt(i, M);
    }
    if (dirty) this.deb.instanceMatrix.needsUpdate = true;
    for (const l of this.lights) l.intensity *= Math.exp(-dt * 14);
  }
  drawBalls(list, a, dt) {
    let n = 0; for (const p of list) { if (n >= 40) break; const k = Math.min(1, (p.t + a * 0.05) / p.dur), y = p.y + (p.ty - p.y) * k + Math.sin(k * Math.PI) * p.arc, x = p.x + (p.tx - p.x) * k, z = p.z + (p.tz - p.z) * k; this.balls.setMatrixAt(n++, M.makeScale(...Array(3).fill({ shell: 1.5, grenade: 0.65 }[p.kind] || 1)).setPosition(x, y, z)); if (Math.random() < dt * 40) this.add(x, y, z, 0, 0.1, 0, 0.6, 0.12, 0.3, 0.6, 0.58, 0.55, 0.3); }
    this.balls.count = n; this.balls.instanceMatrix.needsUpdate = true;
  }
}
export { BRICK };
