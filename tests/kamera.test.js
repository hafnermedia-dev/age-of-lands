import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Kamera, NEIGUNG, GRAD, PERSPEKTIVEN } from '../src/render/kamera.js';

const N = 160, flach = () => 1, neu = (o = {}) => { const k = new Kamera({ boden: flach, N, ...o }); k.focus(80, 80, true); k.stelle({ yaw: 0, pitch: 50 * GRAD, dist: 27 }, true); k.update(0); return k; }, lauf = (k, s, dt = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += dt) k.update(dt); };
const mitte = (k) => { const d = new THREE.Vector3(0, 0, -1).applyQuaternion(k.q), t = (k.pos.y - k.y) / -d.y; return [k.pos.x + d.x * t, k.pos.z + d.z * t]; };

test('Drehpunkt steht in allen acht Richtungen und über zehn volle Umdrehungen still', () => {
  const k = neu(); for (let i = 0; i <= 80; i++) { k.look.tyaw = i * 45 * GRAD; lauf(k, 1.2); const [x, z] = mitte(k); assert.ok(Math.hypot(x - 80, z - 80) < 1e-3, `${i * 45}°: ${x} ${z}`); assert.ok(Math.abs(k.pos.distanceTo(new THREE.Vector3(80, k.y, 80)) - 27) < 1e-3); }
  assert.ok(Math.abs(k.look.yaw - 80 * 45 * GRAD) < 1e-3, 'keine Rückstellung, kein Einrasten');
});
test('WASD folgt der Blickrichtung', () => {
  for (let i = 0; i < 8; i++) { const a = i * 45 * GRAD, k = neu(); k.stelle({ yaw: a }, true); k.schub(0, -1); lauf(k, 0.5); k.schub(0, 0); lauf(k, 2); const d = new THREE.Vector3(0, 0, -1).applyQuaternion(k.q), n = Math.hypot(d.x, d.z), mx = k.look.x - 80, mz = k.look.z - 80, m = Math.hypot(mx, mz); assert.ok(m > 3); assert.ok((mx * d.x + mz * d.z) / (n * m) > 0.9999, `${i * 45}°`); }
});
test('Bewegung hängt nicht von der Bildrate ab', () => {
  const w = [15, 30, 60, 144].map((f) => { const k = neu(); k.schub(1, 0); k.dreh(0); lauf(k, 1, 1 / f); k.schub(0, 0); lauf(k, 3, 1 / f); return k.look.tx; }); for (const x of w) assert.ok(Math.abs(x - w[2]) < 0.6, String(w));
});
test('Zoom hält den Punkt unter der Maus fest, während die Kamera noch fährt', () => {
  const k = neu(), cam = new THREE.PerspectiveCamera(36, 1.6, 0.1, 400), bild = (p) => { cam.position.copy(k.pos); cam.quaternion.copy(k.q); cam.updateMatrixWorld(); return new THREE.Vector3(p.x, 1, p.z).project(cam); }, p = { x: 86, z: 76 }, a = bild(p);
  k.zoom(0.5, p); for (let i = 0; i < 60; i++) { k.update(1 / 60); const b = bild(p); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.01, `Bild ${i}: ${a.x - b.x} ${a.y - b.y}`); }
});
test('Neigung bleibt zwischen 10 und 89 Grad, der Horizont waagerecht', () => {
  const k = neu(); for (const dy of [4000, -8000]) { k.griff(true); k.zieh(300, dy); k.griff(false); lauf(k, 2); assert.ok(k.neig >= NEIGUNG[0] - 1e-6 && k.neig <= NEIGUNG[1] + 1e-6); const r = new THREE.Vector3(1, 0, 0).applyQuaternion(k.q); assert.ok(Math.abs(r.y) < 1e-9); }
});
test('Kamera bleibt über Boden, Bergen und Dächern und springt dabei nicht', () => {
  const berg = (x, z) => 1 + 9 * Math.exp(-((x - 80) ** 2 + (z - 92) ** 2) / 40), k = neu({ boden: berg, bauten: () => [{ x: 95, z: 80, y: 1, size: 4, h: 4 }] }); k.stelle({ pitch: 10 * GRAD, dist: 15 }, true); lauf(k, 1.5); let alt = k.pos.clone(), max = 0;
  for (let i = 0; i < 720; i++) { k.look.tyaw += 1 * GRAD; k.update(1 / 60); max = Math.max(max, k.pos.distanceTo(alt)); alt = k.pos.clone(); assert.ok(k.pos.y > berg(k.pos.x, k.pos.z) + 0.3, `unter dem Boden bei ${i}`); for (let t = 0.2; t < 1; t += 0.1) { const x = k.look.x + (k.pos.x - k.look.x) * t, z = k.look.z + (k.pos.z - k.look.z) * t, y = k.y + (k.pos.y - k.y) * t; assert.ok(y > berg(x, z) - 0.8, `Berg verdeckt bei ${i}, ${t}`); } } assert.ok(max < 0.9, `Sprung ${max}`);
});
test('Verfolgung führt den Drehpunkt mit; Verschieben hebt sie auf', () => {
  const k = neu(), u = { x: 80, z: 80, h: 0.9, r: 0.4, dir: 0 }; assert.ok(k.folge(() => u, 8)); for (let i = 0; i < 240; i++) { u.x += 3 / 60; k.update(1 / 60); } assert.ok(Math.abs(k.look.x - u.x) < 0.3); k.schub(1, 0); k.update(1 / 60); assert.equal(k.ziel, null); assert.ok(k.folge(() => u)); u.x = 1; assert.equal(k.folge(() => null), false);
});
test('Zwölf Perspektiven liegen im erlaubten Bereich', () => { assert.equal(Object.keys(PERSPEKTIVEN).length, 12); for (const p of Object.values(PERSPEKTIVEN)) assert.ok(p.pitch * GRAD >= NEIGUNG[0] && p.pitch * GRAD <= NEIGUNG[1]); });
