// Bewegte 3D-Vorschau im Baumenü. Sie nutzt den Zeichner des Spiels: Das Modell entsteht vor dem eigentlichen Bild in einer Ecke der Leinwand und wird von dort ins Menü kopiert.
import * as THREE from 'three';
import { BUILDINGS } from '../sim/data.js';
import { U, TEAM } from './shared.js';
import { blenderModell, volksfarben, bewege } from './gebaeude.js';
import { buildingMat } from './buildings.js';

const GRUND = 0x1f140c, BAUZEIT = 1.6, TAKT = 1 / 30;
export class Vorschau {
  constructor(view) {
    this.v = view; const s = (this.s = new THREE.Scene()), l = new THREE.DirectionalLight(0xffe2b5, 3.4); l.position.set(-3, 6, 7); s.add(l, new THREE.HemisphereLight(0xcfdcea, 0x7d6a4a, 1.5)); s.background = new THREE.Color(GRUND); s.environment = view.scene.environment; s.environmentIntensity = 0.7;
    this.cam = new THREE.PerspectiveCamera(28, 1.5, 0.1, 120); this.g = new THREE.Group(); s.add(this.g); this.teller = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.96, 1.4, 56).translate(0, -0.72, 0), [new THREE.MeshLambertMaterial({ color: 0x4a3524 }), new THREE.MeshLambertMaterial({ color: 0x4b5a2e }), new THREE.MeshLambertMaterial({ color: 0x4a3524 })]); s.add(this.teller); this.ruhig = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; this.t = 0; this.dt = 0;
  }
  /** Welche Gebäude ein eigenes Modell zum Drehen haben; Mauern und Straßen behalten ihr Bild */
  kann(t) { return !!BUILDINGS[t] && !BUILDINGS[t].wall; }
  waehle(leinwand, type) {
    this.ziel = null; this.typ = null; if (!leinwand || !this.kann(type)) return; const v = this.v, p = v.sim.players[v.sim.me], d = BUILDINGS[type], b = { id: 2, look: v.sim.buildings.length + 1, ...(type === 'house' && { st: 0 }) }, alter = Math.max(p.age, d.age || 0), m = blenderModell(type, alter, b);
    this.typ = type; if (m.warte) { m.warte.then(() => { if (this.typ === type) this.waehle(leinwand, type); }, () => {}); return; }
    this.g.clear(); this.mat?.dispose(); this.u = { uBuild: { value: 99 }, uBurn: { value: 0 }, uTeam: { value: TEAM[p.id] || TEAM[8] }, uPhase: { value: 0 }, uSchad: { value: 0 }, uGr: { value: volksfarben(p.civ, m.farbe) } }; this.mat = buildingMat(this.u); const k = new THREE.Group(); k.scale.set(...m.mass); k.add(new THREE.Mesh(m.geo, this.mat)); this.teile = m.teile.map((q) => { const t = new THREE.Mesh(q.geo, this.mat); t.position.set(...q.ort); k.add(t); return { m: t, q }; }); this.g.add(k);
    m.geo.computeBoundingBox(); const B = m.geo.boundingBox, h = Math.max(1, B.max.y); this.teller.scale.set(d.size * 0.76, 1, d.size * 0.76); this.h = h; this.r = Math.max(d.size * 0.62, h * 0.66); this.t = 0; const ziel = { c: leinwand, x: leinwand.getContext('2d') };
    const los = () => { if (this.typ === type && leinwand.isConnected) { this.ziel = ziel; this.neu = true; } }; if (this.fertig) los(); else v.r.compileAsync(this.s, this.cam).then(() => { this.fertig = true; los(); }, los);
  }
  /** Vor dem Spielbild aufrufen: das übermalt die Ecke gleich wieder */
  frame(dt) {
    const z = this.ziel; if (!z) return; if (!z.c.isConnected || !z.c.clientWidth) { this.ziel = null; return; } this.t += dt; if ((this.dt += dt) < TAKT && !this.neu) return; this.dt = 0; if (this.ruhig && !this.neu && this.t > BAUZEIT + 0.2) return; const r = this.v.r, k = Math.min(2, devicePixelRatio), pr = r.getPixelRatio(), G = r.domElement, w = Math.min(G.width, Math.round(z.c.clientWidth * k)), h = Math.min(G.height, Math.round(z.c.clientHeight * k)); if (z.c.width !== w || z.c.height !== h) { z.c.width = w; z.c.height = h; }
    this.u.uPhase.value = this.t < BAUZEIT ? (this.t / BAUZEIT) * 1.02 : 2; for (const { m, q } of this.teile) { m.visible = this.t >= BAUZEIT; bewege(m, q, this.t); }
    this.g.rotation.y = 0.6 + (this.ruhig ? 0 : this.t * 0.45); const e = this.r / Math.tan((this.cam.fov * Math.PI) / 360); this.cam.aspect = w / h; this.cam.position.set(0, this.h * 0.4 + e * 0.52, e * 0.95); this.cam.lookAt(0, this.h * 0.36 - 0.1, 0); this.cam.updateProjectionMatrix();
    const nebel = U.uFow.value, ton = r.toneMapping, hell = r.toneMappingExposure, sch = r.shadowMap.needsUpdate; U.uFow.value = 0; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; r.shadowMap.needsUpdate = false; r.setRenderTarget(null); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr); r.setScissorTest(true);
    r.render(this.s, this.cam); r.setScissorTest(false); r.setViewport(0, 0, G.width / pr, G.height / pr); U.uFow.value = nebel; r.toneMapping = ton; r.toneMappingExposure = hell; r.shadowMap.needsUpdate = sch; z.x.drawImage(G, 0, G.height - h, w, h, 0, 0, w, h); if (this.neu) { this.neu = false; z.c.classList.add('an'); }
  }
}
