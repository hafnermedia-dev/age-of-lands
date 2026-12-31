// Szene, Kamera, Licht; übersetzt Simulationszustand und Ereignisse in Bilder.
import * as THREE from 'three';
import { Felder } from './felder.js';
import { FRUCHT } from '../sim/feld.js';
import { GRIFF } from '../sim/beruf.js';
import { N, NEUTRAL, UNITS, BUILDINGS } from '../sim/data.js';
import { World } from './world.js';
import { BuildingView } from './buildings.js';
import { Figuren, ladeFiguren, bereit } from './figuren.js';
import { ladeStoffe } from './stoff.js';
import { ladeBaeume } from './baum.js';
import { ladeLandschaft } from './asset.js';
import { Fuhren } from './fuhren.js';
import { Passanten } from './passanten.js';
import { Ladung } from './ladung.js';
import { Schiffe, schiffBild } from './schiffe.js';
import { blenderModell, ladeGrund } from './gebaeude.js';
import { Post, Himmel } from './post.js';
import { FX } from './fx.js';
import { Gefallene } from './gefallene.js';
import { Walls } from './walls.js';
import { hoehe } from '../sim/burg.js';
import { U, SUN, TEAM, setTeams, TEXTUR } from './shared.js';
import { Sky } from './sky.js';
import { Leben } from './leben.js';
import { Kuppel } from './kuppel.js';
import { Reichweite } from './reichweite.js';
import { Plaene } from './plaene.js';
import { Vorschau } from './vorschau.js';
import { ANLAGE, pflanze } from './anlagen.js';
import { Kamera, NORMAL } from './kamera.js';

const M = new THREE.Matrix4(), V = new THREE.Vector3();
const TREE_CHIP = [0.5, 0.33, 0.16], ORE_CHIP = [0.6, 0.6, 0.56];

export class View {
  constructor(canvas, sim, sound) {
    this.sim = sim; this.sound = sound; this.canvas = canvas; Sky.reset(); setTeams(sim.players); if (sim.rules.land === 'winter') U.uSnow.value = 0.85; if (sim.rules.land === 'steppe') U.uDry.value = 0.35;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })); laden();
    r.setPixelRatio(Math.min(1.75, devicePixelRatio)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; this.post = new Post(r); this.himmel = new Himmel(r);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0b1013); this.scene.fog = new THREE.Fog(0xa9b2ac, 62, 230);
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.5, 400);
    this.k = new Kamera({ boden: (x, z) => sim.h(x, z), bauten: () => this.steht || [], N, weite: sim.sb ? [2.2, 170] : [2.6, 90] }); this.weit = this.k.weite[1]; this.fern = 1; this.look = this.k.look; this.shake = 0; this.loecher = []; // k: Steuerung, look: ihr Zustand
    const sun = (this.sun = new THREE.DirectionalLight(0xffdfae, 3.5)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.intensity = 0.88; this.scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xaec6e0, 0x6b5a3c, 0.5); this.scene.add(this.hemi); this.scene.environment = this.himmel.tex(SUN); this.scene.environmentIntensity = 0.62;
    this.world = new World(this.scene, sim, r); this.felder = new Felder(this); this.schiffe = new Schiffe(this); this.reich = new Reichweite(this); this.fx = new FX(this.scene, (x, z) => sim.h(x, z)); this.units = new Figuren(this.scene); this.units.civ = sim.players.map((p) => p.civ);
    this.walls = new Walls(this); this.b = new Map(); this.gefallene = new Gefallene(this); this.collapsing = []; this.seenB = new Set();
    this.leben = new Leben(this); if (sim.sb || sim.natur) this.sky = new Sky(this); if (sim.sb) { this.bl = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(72 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xffe7a0, depthTest: false, transparent: true, fog: false })); this.bl.frustumCulled = false; this.bl.renderOrder = 7; this.bl.visible = false; this.scene.add(this.bl); }
    this.kuppel = new Kuppel(this.scene); this.stimmung = [1, 0, 0]; this.makeRings(); this.sel = new Set(); this.hover = 0; this.markers = [];
    for (const b of sim.buildings) this.addB(b);
    this.plaene = new Plaene(this); this.vorschau = new Vorschau(this); this.frustum = new THREE.Frustum(); this.r.shadowMap.autoUpdate = false; this.quality('auto');
  }
  /** Grafikstufe 0 (niedrig) bis 3 (ultra); 'auto' senkt erst die Auflösung, dann die Stufe, bis die Bildrate stimmt. */
  quality(q) { this.auto = q === 'auto'; this.qSet = q; const s = this.auto ? startStufe(this.r) : +q; this.skala = this.auto && s < 2 ? 0.85 : 1; this.applyQ(s); /* eingebaute Grafik beginnt etwas gröber und steigt, wenn Luft ist */ this.ft = this.fn = this.warm = 0; this.zuvor = null; }
  applyQ(q) {
    const F = this.fein || {}, w = (v) => (v == null || v === 'auto' ? null : +v), kanten = { aus: { msaa: 0, fxaa: 0 }, fxaa: { msaa: 0, fxaa: 1 }, msaa: { msaa: 4, fxaa: 0 } }[F.kanten], ao = w(F.ao), bl = w(F.leuchten), sch = w(F.schatten);
    this.q = q; if (TEXTUR.fein !== q > 1) { TEXTUR.fein = q > 1; this.scene.traverse((o) => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; }); } this.post.stufe(q, { ...kanten, ...(ao != null && { ao: ao && [6, 6, 9, 16][q] }), ...(bl != null && { bloom: bl }) }); this.units.setStufe(q); this.world.stufe?.(q, w(F.pflanzen) ?? q);
    this.sun.castShadow = sch !== 0; const s = this.sun.shadow, z = [1024, 1536, 2048, 3072][sch ? sch - 1 : q]; if (s.mapSize.x !== z) { s.mapSize.set(z, z); s.map?.dispose(); s.map = null; }
    this.pixel();
  }
  /** Feinere Wünsche aus den Einstellungen; fein.zeilen: Bildhöhe in Pixeln, mit der die Welt gerechnet wird */
  feiner(f) { this.fein = f; this.applyQ(this.q); }
  pixel() { const z = this.fein?.zeilen, k = z ? Math.min(devicePixelRatio, Math.max(0.35, z / innerHeight)) : Math.min([0.9, 1, 1.25, 1.75][this.q], devicePixelRatio); this.post.skala = this.skala; this.r.setPixelRatio(k); this.resize(); }
  /** Dynamische Auflösung zwischen 70 und 100 Prozent, Ziel sind 40 Bilder je Sekunde oder die eingestellte Obergrenze; bleibt es unter 27, eine Stufe tiefer. Bringt ein Schritt nichts, begrenzt etwas anderes: dann zurück zum besseren Bild und später noch einmal versuchen. */
  measure(dt) {
    if (!this.auto || document.hidden || dt > 0.6) { this.ft = this.fn = 0; return; } if ((this.warm = (this.warm || 0) + dt) < 5) return; this.ft += dt; if (++this.fn < 30 || this.ft < 2) return;
    const fps = this.fn / this.ft, z = this.zuvor; this.ft = this.fn = 0; this.zuvor = null;
    if (z && fps < z.fps * 1.08) { this.skala = z.skala; this.applyQ(z.q); this.warm = -20; if ((this.fehl = (this.fehl || 0) + 1) > 2) this.auto = false; return; }
    if (fps < Math.min(40, (this.fein?.grenze || 999) * 0.88)) { const v = { fps, q: this.q, skala: this.skala }; if (this.skala > 0.71) { this.skala = Math.max(0.7, this.skala - (fps < 27 ? 0.15 : 0.1)); this.pixel(); } else if (this.q && fps < 27) { this.skala = 1; this.applyQ(this.q - 1); } else return; this.zuvor = v; }
    else if (fps > 56 && this.skala < 1) { this.skala = Math.min(1, this.skala + 0.05); this.pixel(); }
  }
  addB(b) { if (b.cells) { if (!this.b.has(b.id)) this.b.set(b.id, this.walls.add(b)); return; } if (!this.b.has(b.id)) { const v = new BuildingView(this, b); v.g.visible = this.sim.friend(this.sim.me, b.owner); this.b.set(b.id, v); } }
  makeRings() {
    const g = new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 260); this.rings.frustumCulled = false; this.rings.renderOrder = 3; this.rings.count = 0; this.scene.add(this.rings);
    this.rings.setColorAt(0, new THREE.Color(1, 1, 1));
    this.big = new THREE.InstancedMesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2), this.rings.material, 40); this.big.frustumCulled = false; this.big.renderOrder = 3; this.big.count = 0; this.big.setColorAt(0, new THREE.Color(1, 1, 1)); this.scene.add(this.big);
  }
  /** Höhe eines Punktes; steht dort jemand auf dem Wehrgang, dessen Fußhöhe */
  fuss(id, x, z) { const u = this.sim.get(id); return u?.o ? hoehe(this.sim, u) : u ? hoehe(this.sim, u, x, z) : this.sim.h(x, z); }
  ring(x, z, r, c, y) { const m = r > 1.3 ? this.big : this.rings, n = m.count; if (n >= (r > 1.3 ? 40 : 260)) return; m.setMatrixAt(n, M.makeScale(r, 1, r).setPosition(x, (y ?? this.sim.h(x, z)) + 0.09, z)); m.setColorAt(n, c); m.count++; }
  resize() { if (this.fixed) return; if (this.fein?.zeilen && this.hoehe !== innerHeight) { this.hoehe = innerHeight; return this.pixel(); } const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fx.uH.value = (h * this.r.getPixelRatio() * this.post.skala) / (2 * Math.tan((this.cam.fov * Math.PI) / 360)); }

  // ---------- Kamera ----------
  focus(x, z, hard) { this.k.focus(x, z, hard); }
  /** Kameralage zum Speichern: Ziel, Abstand, Drehung, Neigung */
  lage() { const l = this.look; return [l.tx, l.tz, l.tdist, l.tyaw, l.tpitch]; }
  stelleLage([x, z, dist, yaw, pitch], hart) { this.k.focus(x, z, hart); this.k.stelle({ dist, yaw, pitch: pitch ?? NORMAL.pitch }, hart); }
  get gy() { return this.k.y ?? 1; }
  pan(dx, dz) { this.k.pan(dx, dz); }
  zoom(k, punkt) { this.k.zoom(k, punkt); }
  /** Drehpunkt auf einer Einheit, einem Gebäude oder der Mitte einer Gruppe; null, wenn nichts davon mehr lebt */
  ziel(ids) {
    const L = ids.map((i) => this.sim.get(i)).filter((e) => e && !(e.hp <= 0)); if (!L.length) return null; let x = 0, z = 0, r = 0; for (const e of L) { x += e.rx ?? e.x; z += e.rz ?? e.z; } x /= L.length; z /= L.length; for (const e of L) r = Math.max(r, Math.hypot((e.rx ?? e.x) - x, (e.rz ?? e.z) - z) + (e.kind === 'building' ? (e.size || 2) * 0.6 : e.r || 0.4));
    const e = L[0], h = L.length > 1 ? 0.6 : e.kind === 'building' ? (e.def.h || 2) * 0.42 : e.kind === 'unit' ? (e.def.mounted ? 1.3 : 0.95) : 0.5; return { x, z, h, r: Math.min(r, 14), dir: L.length === 1 && e.kind === 'unit' ? e.rd ?? e.dir : null };
  }
  folge(ids, dist) { const l = [...ids]; return this.k.folge(() => this.ziel(l), dist); }
  /** Verdeckte Einheiten der Auswahl finden und die Löcher davor weich öffnen und schließen */
  sicht(dt) {
    const L = this.loecher, cam = this.cam; if ((this.st = (this.st || 0) - dt) <= 0) {
      this.st = 0.12; for (const l of L) l.an = 0; const gr = new Map(); if (!this.ride) for (const id of this.sel) { const u = this.sim.get(id); if (u?.kind !== 'unit' || u.rx == null) continue; const k = this.sel.size > 8 ? `${(u.rx / 5) | 0},${(u.rz / 5) | 0}` : id; let g = gr.get(k); if (!g) { if (gr.size > 7) continue; gr.set(k, (g = { k, u: [] })); } g.u.push(u); }
      for (const g of gr.values()) { const zu = g.u.some((u) => this.verdeckt(u.rx, (u.fuss ?? this.sim.h(u.rx, u.rz)) + 0.9, u.rz)); let l = L.find((q) => q.k === g.k); if (!l && zu) L.push((l = { k: g.k, r: 0 })); if (l) { l.u = g.u; l.an = zu ? 1 : 0; } }
    }
    const S = U.uSicht.value, el = this.r.domElement, H = el.height * this.post.skala, B = el.width * this.post.skala, f = H / (2 * Math.tan((cam.fov * Math.PI) / 360)); let n = 0; for (let i = L.length - 1; i >= 0; i--) if ((L[i].r += ((L[i].an ? 1 : 0) - L[i].r) * (1 - Math.exp(-dt * (L[i].an ? 7 : 4)))) < 0.02 && !L[i].an) L.splice(i, 1);
    for (const l of L) { if (n > 7) break; let x = 0, z = 0; for (const u of l.u) { x += u.rx; z += u.rz; } x /= l.u.length; z /= l.u.length; let w = 1.5; for (const u of l.u) w = Math.max(w, 1.5 + Math.hypot(u.rx - x, u.rz - z)); V.set(x, this.sim.h(x, z) + 0.8, z).applyMatrix4(cam.matrixWorldInverse); const t = -V.z; if (t < 0.5) continue; V.applyMatrix4(cam.projectionMatrix); S[n++].set((V.x * 0.5 + 0.5) * B, (V.y * 0.5 + 0.5) * H, t - 0.7, ((w * f) / t) * l.r); } U.uSichtN.value = n; U.uNahweg.value = this.ride ? 1.4 : Math.min(5, Math.max(1.2, this.look.dist * 0.24)); // Laub dicht vor der Linse verschwindet
  }
  /** Steht ein Gebäude oder Baum zwischen Kamera und Punkt? */
  verdeckt(x, y, z) {
    const o = this.cam.position, dx = x - o.x, dy = y - o.y, dz = z - o.z, L = Math.hypot(dx, dy, dz), ray = (this.vr ||= new THREE.Ray()), box = (this.vb ||= new THREE.Box3()); ray.origin.copy(o); ray.direction.set(dx / L, dy / L, dz / L);
    for (const b of this.steht || []) { const k = b.size / 2; box.min.set(b.x - k, b.y - 1, b.z - k); box.max.set(b.x + k, b.y + b.h, b.z + k); if (ray.intersectBox(box, V) && V.distanceTo(o) < L - 0.6) return true; }
    const q = dx * dx + dz * dz || 1; for (const d of this.world.wald.d.values()) { if (d.klein) continue; const t = ((d.x - o.x) * dx + (d.z - o.z) * dz) / q; if (t < 0 || t > 1.02 || Math.hypot(o.x + dx * t - d.x, o.z + dz * t - d.z) > 1.7 * d.s) continue; const h = o.y + dy * t - d.y; if (h > 0.4 && h < 5.2 * d.sy && L * (1 - t) > 0.5) return true; } return false;
  }
  /** Sichtweite aus den Optionen, 1 ist normal: größter Abstand der Kamera, Beginn des Dunstes, Fernebene und Reichweite der Schatten */
  sichtweite(s) { const w = this.weit; this.fern = s; this.k.weite[1] = Math.min(w * s, Math.max(w, 230)); this.look.tdist = Math.min(this.look.tdist, this.k.weite[1]); U.uWeite.value = s; }
  /** Dunst der Ferne; trueb 0 bis 1: Nebelwetter bleibt auch bei großer Sichtweite dicht */
  dunst(trueb = 0) { const f = this.scene.fog, s = this.fern + (1 - this.fern) * trueb, weg = Math.max(0, this.look.dist - 62 * s); f.near = (62 - 54 * trueb) * s + weg * 1.4; f.far = (230 - 156 * trueb) * s + weg * 2; }
  /** Hinter dem dichten Dunst muss bei kleiner Sichtweite nichts mehr gezeichnet werden */
  get fernebene() { return this.fern < 1 && !this.menu ? Math.min(400, this.scene.fog.far + 10) : 400 * this.fern; }
  /** Goldene Abendsonne für das Hauptmenü */
  abend() { U.uFow.value = 0; SUN.set(-0.62, 0.30, -0.42).normalize(); this.sun.color.set(0xffb36b); this.sun.intensity = 3.6; this.hemi.color.set(0x9fb0d8); this.hemi.intensity = 0.55; this.scene.fog.color.set(0xd0a27c); this.scene.fog.near = 40; this.scene.fog.far = 210; this.stimmung = [0.9, 0.75, 0]; }
  updateCam(dt) {
    const l = this.look, K = this.k, c0 = this.cam; if ((this.bt = (this.bt || 0) - dt) <= 0) { this.bt = 0.5; this.steht = []; for (const v of this.b.values()) { const b = v.b; if (v.g.visible && b.size && !b.cells) this.steht.push({ x: b.x, z: b.z, y: b.y, size: b.type === 'gate' ? 2 : b.size, h: b.def.h * (b.done ? 1 : 0.6) }); } }
    K.update(dt); if (!this.sky && !this.menu) this.dunst(); if (!this.ride) this.linse(l.fov, K.nah);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-dt * 7);
    c0.position.copy(K.pos); c0.quaternion.copy(K.q); if (this.shake > 0.002) { V.set(sx, sy, 0).applyQuaternion(K.q); c0.position.add(V); } c0.updateMatrixWorld();
    this.ride?.(dt); const e = c0.matrixWorld.elements, st0 = Math.asin(Math.min(1, Math.max(-1, e[9]))), rand = (c0.fov * Math.PI) / 360 + 0.05, flach = Math.min(1, Math.max(0, (rand + 0.24 - st0) / 0.2)); this.kuppel.update(flach, c0, this.scene.fog.color, ...this.stimmung); this.sicht(dt); // je flacher der Blick, desto weiter reichen Dunst und Schatten
    const R = Math.min(75 * Math.max(1, this.fern), l.dist * (0.95 + flach * 0.5) + 10 + flach * 10), c = this.sun.shadow.camera, ab = Math.max(100, R * 1.34), vor = 0.15 * l.dist + flach * R * 0.45, fx = l.x - Math.sin(l.yaw) * vor, fz = l.z - Math.cos(l.yaw) * vor, st = (R * 2) / 2048;
    if (Math.abs((this.sr || 0) - R) > 2) { this.sr = R; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = ab * 2.2; c.updateProjectionMatrix(); }
    const q = st * 8; this.sun.target.position.set(Math.round(fx / q) * q, 0, Math.round(fz / q) * q); this.sun.position.copy(this.sun.target.position).addScaledVector(SUN, ab);
    this.frustum.setFromProjectionMatrix(M.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
  }
  /** Brennweite und nahe Schnittebene */
  linse(fov, nah) { const c = this.cam, fern = this.fernebene; if (Math.abs(c.fov - fov) < 0.01 && Math.abs(c.near - nah) < c.near * 0.04 && Math.abs(c.far - fern) < 3) return; c.fov = fov; c.near = nah; c.far = fern; c.updateProjectionMatrix(); this.fx.uH.value = (this.r.domElement.height * this.post.skala) / (2 * Math.tan((fov * Math.PI) / 360)); }
  project(x, y, z) { V.set(x, y, z).project(this.cam); return [(V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * innerHeight, V.z]; }
  ray(mx, my) { const r = (this.rc ||= new THREE.Raycaster()); r.setFromCamera(new THREE.Vector2((mx / innerWidth) * 2 - 1, -(my / innerHeight) * 2 + 1), this.cam); return r; }
  ground(mx, my) {
    const { origin: o, direction: d } = this.ray(mx, my).ray; if (d.y > -0.02) return null;
    let t = Math.max(0, (o.y - 9) / -d.y); const at = (q) => Math.max(0, this.sim.h(o.x + d.x * q, o.z + d.z * q));
    let w = 0.25; for (let i = 0; i < 500; i++) { if (o.y + d.y * t <= at(t)) { let a = t - w, b = t; for (let k = 0; k < 8; k++) { const m = (a + b) / 2; o.y + d.y * m <= at(m) ? (b = m) : (a = m); } const x = o.x + d.x * b, z = o.z + d.z * b; return x > 1 && z > 1 && x < N - 1 && z < N - 1 ? { x, z } : null; } t += w = Math.max(0.25, t * 0.006); }
    return null;
  }
  shown(e) { return !e.fern && (this.sim.friend(this.sim.me, e.owner) || this.sim.visible(e.x, e.z)); }
  pick(mx, my) {
    const s = this.sim; let best = null, bs = 1;
    const test = (e, h, w) => { const y = hoehe(s, e), a = this.project(e.x, y, e.z), b = this.project(e.x, y + h, e.z); if (a[2] > 1) return; const H = Math.max(16, a[1] - b[1]), W = Math.max(11, (H * w) / h), q = Math.max(Math.abs(mx - a[0]) / W, Math.abs(my - (a[1] - H / 2)) / (H * 0.6)); if (q < bs) { bs = q; best = e; } };
    for (const u of s.units) if (this.shown(u)) u.def.see ? test(u, 2.4, 1.7) : test(u, u.def.mounted ? 1.7 : 1.2, 0.45 + (u.def.tags.includes('artillery') ? 0.4 : 0));
    if (best) return best;
    for (const t of s.treasures) if (s.seen(t.x, t.z)) test(t, 0.8, 0.5); if (best) return best;
    const ray = this.ray(mx, my).ray, box = new THREE.Box3(); let bd = 1e9;
    for (const v of this.b.values()) if (v.g.visible) { const b = v.b, k = b.type === 'gate' || b.type === 'burgtor' ? 1.2 : b.type === 'treppe' ? 0.8 : b.size / 2; box.min.set(b.x - k, b.y - 1, b.z - k); box.max.set(b.x + k, b.y + (b.def.h + (b.hoch ? 0.8 : 0)) * 0.75, b.z + k); const p = ray.intersectBox(box, V); if (p) { const d = p.distanceTo(this.cam.position); if (d < bd) { bd = d; best = b; } } } if (best) return best;
    const g = this.ground(mx, my); if (!g) return null;
    for (const r of s.res) if (Math.abs(r.x - g.x) < 7 && Math.abs(r.z - g.z) < 7 && s.seen(r.x, r.z)) test(r, r.type === 'tree' ? 2.6 : r.type === 'mine' ? 1 : 0.7, r.type === 'mine' ? 1 : r.type === 'tree' ? 0.7 : 0.5);
    return best;
  }

  // ---------- Bauvorschau ----------
  /** Pinselkreis, der dem Gelände folgt */
  brush(x, z, r, c = 0xffe7a0) { const b = this.bl; if (!b) return; b.visible = x != null; if (x == null) return; const p = b.geometry.attributes.position; for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832, q = x + Math.cos(a) * r, w = z + Math.sin(a) * r; p.setXYZ(i, q, Math.max(0, this.sim.h(q, w)) + 0.12, w); } p.needsUpdate = true; b.material.color.set(c); }
  setGhost(type, owner = 0, rot = 0, wie = null) {
    if (this.ghost) { for (const id of this.ghost.gruen || []) this.world.wald.del(id); this.scene.remove(this.ghost); this.ghost = null; this.ghostType = null; } this.felder.plan(null); if (!type) return;
    const p = this.sim.players[owner], b = { look: 1 + this.sim.buildings.reduce((n, b) => (b.owner === owner && b.look > n ? b.look : n), 0), id: this.sim.nextId, ...(type === 'house' && { st: 0 }), ...(wie && { look: wie.look, id: wie.id, st: wie.st }) }, m = blenderModell(type, p.age, b), s = BUILDINGS[type].size, g = new THREE.Group();
    g.mat = new THREE.MeshBasicMaterial({ color: 0x8cff9a, transparent: true, opacity: 0.42, depthWrite: false }); g.add(new THREE.Mesh(m.geo, g.mat)); g.children[0].scale.set(...m.mass);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8cff9a, transparent: true, opacity: 0.35, depthTest: false })); f.position.y = 0.12; g.f = f; g.add(f);
    if (m.warte) m.warte.then(() => { if (this.ghost === g) { const c = g.children[0], n = blenderModell(type, p.age, b); c.geometry = n.geo; c.scale.set(...n.mass); } }, () => {});
    g.rotation.y = (rot * Math.PI) / 2; this.ghost = g; this.ghostType = type; this.scene.add(g);
  }
  moveGhost(x, z, ok, free) { const g = this.ghost, p = free ? [Math.round(x), Math.round(z)] : this.sim.snap(this.ghostType, x, z); g.position.set(p[0], this.sim.h(p[0], p[1]) + 0.05, p[1]); if (ANLAGE[this.ghostType]) g.gruen = pflanze(this.world.wald, 'plan', this.ghostType, this.sim.nextId, p[0], g.position.y, p[1], g.rotation.y); const c = ok === 'plan' ? 0x8fc8ff : ok ? 0x9dffa8 : 0xff5a45; g.mat.color.set(c); g.f.material.color.set(c); this.felder.plan(this.ghostType, p[0], p[1], Math.round(g.rotation.y / (Math.PI / 2)), ok); }
  mark(x, z, atk) { this.markers.push({ x, z, t: 0, atk }); }

  // ---------- Ereignisse ----------
  handle(ev) {
    const s = this.sim, fx = this.fx, vis = ev.x == null || s.visible(ev.x, ev.z), snd = (n, v = 1) => { if (vis) this.sound?.at(n, ev.x, ev.z, v); };
    switch (ev.e) {
      case 'rekrut': case 'entlassen': this.fuhren?.rekrut(ev.p, ev.b, ev.e === 'entlassen'); break;
      case 'shot': if (vis) { const y = ev.b ? (this.b.get(ev.b)?.b.y || 0) + (s.get(ev.b)?.cells ? 1.4 : 3) : this.fuss(ev.id, ev.x, ev.z) + (UNITS[s.get(ev.id)?.type]?.mounted ? 1.5 : 0.95), k = ev.b ? 1.2 : 0.95; fx.muzzle(ev.x + Math.sin(ev.dir) * k, y, ev.z + Math.cos(ev.dir) * k, ev.dir, false); fx.dust(ev.tx, s.h(ev.tx, ev.tz) + 0.4, ev.tz, 0.35); snd(UNITS[s.get(ev.id)?.type]?.mounted ? 'pistol' : 'musket'); this.scape?.impact(ev.tx, ev.tz); } break;
      case 'bolt': if (vis) { fx.dust(ev.tx, s.h(ev.tx, ev.tz) + 0.4, ev.tz, 0.3); for (let i = 1; i < 6; i++) { const k = i / 6, x = ev.x + (ev.tx - ev.x) * k, z = ev.z + (ev.tz - ev.z) * k; fx.add(x, s.h(x, z) + 0.95 - k * 0.3, z, 0, 0, 0, 0.14, 0.1, 0.03, 0.85, 0.8, 0.65, 0.7); } snd('bow'); this.scape?.impact(ev.tx, ev.tz); } break;
      case 'heal': if (vis) fx.heal(ev.x, s.h(ev.x, ev.z), ev.z); break;
      case 'stapellauf': this.schiffe.lauf(ev.id, ev.b); { const b = s.get(ev.b); if (b && this.shown(b)) this.sound?.at('cheer', b.x, b.z, 0.6); } break;
      case 'cannon': if (vis && s.get(ev.id)?.def?.see) { const u = s.get(ev.id), dx = Math.sin(u.dir), dz = Math.cos(u.dir); for (let i = 0; i < 6; i++) setTimeout(() => { const k = (i - 2.5) * 0.42; fx.muzzle(u.x + dx * k + Math.sin(ev.dir) * 0.7, 0.42, u.z + dz * k + Math.cos(ev.dir) * 0.7, ev.dir, i === 2); if (i % 3 === 0) snd('cannon', 0.8); }, i * 70); this.kick(ev, 0.1); } else if (vis) { fx.muzzle(ev.x + Math.sin(ev.dir) * 1.1, s.h(ev.x, ev.z) + 0.65, ev.z + Math.cos(ev.dir) * 1.1, ev.dir, true); snd(s.get(ev.id)?.type === 'mortar' ? 'mortar' : 'cannon'); snd('whistle'); this.kick(ev, 0.12); } break;
      case 'clash': if (vis) { fx.blood(ev.x, s.h(ev.x, ev.z) + 0.7, ev.z); snd(s.occ[(ev.z | 0) * N + (ev.x | 0)] > 0 ? 'hit_wood' : 'clash'); if (Math.random() < 0.4) snd('stab'); } break;
      case 'boom': if (vis) { fx.boom(ev.x, ev.y, ev.z, ev.big, ev.small); snd(ev.small ? 'nade' : 'boom', ev.big ? 1.15 : 0.85); snd(ev.y - s.h(ev.x, ev.z) > 0.7 ? 'debris' : 'hit_dirt', 1); this.kick(ev, ev.small ? 0.06 : 0.25); for (let i = 0; i < 6; i++) fx.chunk(ev.x, ev.y + 0.2, ev.z, (Math.random() - 0.5) * 5, 3 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.1, 0.08, 0.12, 0x5a452f, 6); } this.world.paint(ev.x, ev.z, 1.2, 1, 90); break;
      case 'die': { const u = ev.u; if (u.def.see) { this.schiffe.sinkt(u); if (vis) { snd('crack', 1.2); snd('boom', 0.7); } break; } if (u.tief) break; if (this.shown(u) && s.visible(u.x, u.z)) { const a = ev.blast ? Math.atan2(u.x - (ev.bx ?? u.x), u.z - (ev.bz ?? u.z)) : 0; this.gefallene.stirbt(u, ev.blast, a); fx.blood(u.x, s.h(u.x, u.z) + 0.6, u.z); const S = this.sound; if (u.type === 'wolf') S?.at('growl', u.x, u.z); else if (u.def.tags.includes('artillery') || u.type === 'wagon') S?.at('crack', u.x, u.z); else { S?.at(u.id % 3 ? 'death' : 'pain', u.x, u.z); if (u.def.mounted) S?.at('neigh', u.x, u.z, 1.2); } S?.at('body', u.x, u.z, u.def.mounted ? 1.6 : 1); } break; }
      case 'versetzt': { const b = s.get(ev.id), v = this.b.get(ev.id); if (!b || !v) break; const da = v.g.visible; v.dispose(); this.b.delete(ev.id); this.addB(b); this.b.get(ev.id).g.visible = da; this.world.bautenAlt = true; if (da) { for (let i = 0; i < 16; i++) fx.dust(ev.vx + (Math.random() - 0.5) * b.size, s.h(ev.vx, ev.vz) + Math.random(), ev.vz + (Math.random() - 0.5) * b.size, 1.2); this.sound?.at('logs', b.x, b.z, 1); } break; }
      case 'collapse': this.collapse(ev.b); this.world.bautenAlt = true; break;
      case 'building+': { const b = s.get(ev.id); if (b) { this.addB(b); this.world.bautenAlt = true; if (this.shown(b)) this.sound?.at(b.done ? 'place' : 'logs', b.x, b.z, b.cells ? 0.5 : 1); } break; }
      case 'swap': { const w = this.b.get(ev.id); if (w) { this.b.delete(ev.id); w.dispose(); this.world.bautenAlt = true; } break; }
      case 'res+': this.world.addRes(s.get(ev.id)); this.sound?.every('wuchs', 0.35, () => { const r = s.get(ev.id); if (r) this.sound.at(r.type === 'mine' ? 'debris' : r.type === 'crate' ? 'crate' : 'grow', r.x, r.z); }); break;
      case 'enter': { const u = s.get(ev.id) || ev; if (u.x != null) this.sound?.at('door', u.x, u.z); break; }
      case 'erwacht': this.gefallene.erwacht(ev.x, ev.z); break;
      case 'resx': if (ev.chest) this.world.truhen.weg(ev.id); else this.world.removeRes(ev, true); break;
      case 'chest+': this.world.truhen.neu(s.get(ev.id)); break;
      case 'land': { const x = (ev.x0 + ev.x1) / 2, z = (ev.z0 + ev.z1) / 2; this.sound?.every('erde', 0.4, () => this.sound.at(s.h(x, z) < 0 ? 'pour' : 'earth', x, z)); } this.world.land(ev); for (const v of this.b.values()) if (v.b.x > ev.x0 - 5 && v.b.x < ev.x1 + 5 && v.b.z > ev.z0 - 5 && v.b.z < ev.z1 + 5) { v.g.position?.setY(v.b.y); if (v.b.cells) { this.walls.dirty = true; v.grp?.position.setY(v.b.y); } } break;
      case 'weg': this.world.wege(); if (ev.n && vis) { this.sound?.every('weg', 0.4, () => this.sound.at('hoe', ev.x, ev.z, 1.2)); fx.dust(ev.x, s.h(ev.x, ev.z) + 0.3, ev.z, 0.5); } break;
      case 'ground': this.world.ground(); this.sound?.every('pinsel', 0.35, () => this.sound.at('hoe', this.look.x, this.look.z, 1.4)); break;
      case 'recolor': setTeams(s.players); this.walls.bm = null; for (const [id, v] of [...this.b]) if (id > 0) { const seen = v.g.visible; v.dispose(); this.b.delete(id); this.addB(v.b); this.b.get(id).g.visible = seen; } break;
      case 'lightning': this.sky?.lightning(ev.x, ev.z); if (vis) { fx.boom(ev.x, s.h(ev.x, ev.z), ev.z, false, true); } this.sound?.at('bolt', ev.x, ev.z); this.sound?.at('thunder', ev.x, ev.z); this.world.paint(ev.x, ev.z, 1.5, 1, 160); break;
      case 'quake': this.kick(ev, ev.k); snd('quake', 0.6 + ev.k); break;
      case 'meteor': this.sky?.meteor(ev); snd('meteor'); break;
      case 'flames': for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * ev.r, x = ev.x + Math.cos(a) * d, z = ev.z + Math.sin(a) * d; fx.fire(x, s.h(x, z) + 0.2, z, 1.4); } this.world.paint(ev.x, ev.z, ev.r, 1, 120); snd('ignite', 1.3); break;
      case 'faellt': { const t = s.get(ev.id); if (t) { this.world.faellt(t); snd('tree'); } break; }
      case 'res-': { const lag = this.world.staemme.L.has(ev.id); this.world.removeRes(ev); if (ev.type === 'tree') snd(lag ? 'logs' : 'tree'); if (ev.type === 'deer' && ev.dir != null) this.gefallene.gerippe('deer', ev.id, ev.x, ev.z, ev.dir); break; }
      case 'treasure': { const da = s.visible(ev.x, ev.z); this.world.truhen.oeffne(ev.id, da); if (da) { snd('creak', 0.9); snd('door', 0.6); for (let i = 0; i < 16; i++) fx.add(ev.x, s.h(ev.x, ev.z) + 0.55, ev.z, (Math.random() - 0.5) * 1.6, 1.6 + Math.random() * 1.8, (Math.random() - 0.5) * 1.6, 1, 0.07, 0.03, 3, 2.1, 0.5, 1, 4); } break; }
    }
  }
  kick(ev, k) { const d = Math.hypot(ev.x - this.look.x, ev.z - this.look.z); if (d < 30) this.shake = Math.min(0.5, this.shake + k * (1 - d / 30)); }
  collapse(b) {
    const v = this.b.get(b.id); if (!v) return; this.b.delete(b.id);
    const vis = v.g.visible && (this.sim.friend(this.sim.me, b.owner) || this.sim.visible(b.x, b.z)); this.world.paint(b.x, b.z, b.size * 0.8, 1, 190); if (!vis) return v.dispose();
    if (b.def.grab) { v.dispose(); this.sound?.at('earth', b.x, b.z); return; } // zugeschüttet
    if (b.cells) { // Mauerstück zerfällt sofort in Trümmer
      v.dispose(); const st = this.walls.stone(b); this.sound?.at(st ? 'debris' : 'crack', b.x, b.z, 1.2);
      for (const [x, z] of b.cells) { for (let i = 0; i < 9; i++) st || i % 3 === 0 ? this.fx.chunk(x + (Math.random() - 0.5) * 0.7, b.y + Math.random() * 1.2, z + (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.2 + Math.random() * 0.15, 0.18, 0.2 + Math.random() * 0.15, st ? 0xa79a84 : 0x6b4a2c, 25) : this.fx.chunk(x, b.y + 0.7, z, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.15, 1.1, 0.15, 0x6b4a2c, 25); for (let i = 0; i < 6; i++) this.fx.dust(x, b.y + 0.5, z, 1.4); } return;
    }
    this.collapsing.push({ v, t: 0, tilt: [Math.random() - 0.5, Math.random() - 0.5] }); this.sound?.at(this.scape?.stone(b) ? 'fall_stone' : 'fall_wood', b.x, b.z, 0.7 + b.size * 0.09); this.sound?.at('glass', b.x, b.z); this.kick(b, 0.5);
    const p = this.sim.players[b.owner], col = [0x8d8478, 0x5a3f28, 0x6d4a2d, 0xc9bb98, p.age > 0 ? 0x8a4a32 : 0x7a6440], n = b.done ? b.size * 22 : 10;
    for (let i = 0; i < n; i++) { const k = b.size * 0.42, x = b.x + (Math.random() - 0.5) * 2 * k, z = b.z + (Math.random() - 0.5) * 2 * k, w = Math.random() < 0.4; this.fx.chunk(x, b.y + Math.random() * b.def.h * 0.7, z, (x - b.x) * 1.3, Math.random() * 3.5, (z - b.z) * 1.3, w ? 0.12 : 0.2 + Math.random() * 0.25, w ? 0.7 + Math.random() * 0.8 : 0.16 + Math.random() * 0.2, w ? 0.12 : 0.2 + Math.random() * 0.25, col[(Math.random() * 5) | 0], 40 + Math.random() * 25); }
  }

  // ---------- Bild ----------
  frame(dt, alpha, time) {
    const s = this.sim, fx = this.fx; U.uTime.value = time; this.updateCam(dt);
    for (const v of this.b.values()) { // feindliche Gebäude bleiben sichtbar, sobald sie entdeckt wurden
      const b = v.b, vis = s.friend(s.me, b.owner) || s.visible(b.x, b.z) || s.visible(b.x + b.size / 2, b.z) || s.visible(b.x, b.z + b.size / 2) || s.visible(b.x - b.size / 2, b.z) || s.visible(b.x, b.z - b.size / 2); if (vis) v.g.visible = true; v.update(dt, fx, vis);
    }
    const hl = s.hill; if (hl) { // Festung auf dem Hügel: Fahne in der Farbe des Halters
      let v = this.b.get(-1); const o = hl.p ?? NEUTRAL; if (!v) { const y = s.h(hl.x, hl.z); v = new BuildingView(this, { id: -1, kind: 'hill', type: 'tower', owner: o, x: hl.x, z: hl.z, y, size: 3, def: { ...BUILDINGS.tower, name: 'Festung auf dem Hügel' }, done: true, hp: 1, maxHp: 1, inside: [], queue: [] }); v.g.scale.setScalar(1.5); this.b.set(-1, v); v.g.visible = true; }
      v.b.owner = o; v.flag.material.color.copy(TEAM[o]);
    }
    this.walls.update(dt); for (const { q, m } of this.world.sites) m.visible = !s.occ[(q.z | 0) * N + (q.x | 0)];
    for (let i = this.collapsing.length - 1; i >= 0; i--) { const c = this.collapsing[i], g = c.v.g, b = c.v.b; c.t += dt; const k = c.t * c.t; g.position.y = b.y - k * b.def.h * 0.42; g.rotation.x = c.tilt[0] * k * 0.35; g.rotation.z = c.tilt[1] * k * 0.35; for (let j = 0; j < 5; j++) fx.dust(b.x + (Math.random() - 0.5) * b.size * 1.2, b.y + Math.random(), b.z + (Math.random() - 0.5) * b.size * 1.2, 2.1); if (c.t > 1.6) { c.v.dispose(); this.collapsing.splice(i, 1); } }

    const R = this.units, sph = new THREE.Sphere(new THREE.Vector3(), 3.5); s.players.forEach((p, i) => { R.alter[i] = p.age; }); R.begin(this.cam, this.r.domElement.height, dt, time); this.rings.count = this.big.count = 0;
    for (const u of s.units) {
      if (u.def.see || !this.shown(u)) continue; // Schiffe zeichnet schiffe.js
      let x = u.px + (u.x - u.px) * alpha, z = u.pz + (u.z - u.pz) * alpha, b = u.innen && s.get(u.innen.id), hof = b && Math.max(Math.abs(x - b.x), Math.abs(z - b.z)) < b.size / 2 ? b.y + 0.06 : !u.o && s.path.gate[(z | 0) * N + (x | 0)] ? hoehe(s, u, x, z) : null, auf = u.o ? hoehe(s, u, x, z) : null, y = auf != null ? (u.oy = u.oy == null ? auf : u.oy + (auf - u.oy) * Math.min(1, dt * 14)) : (u.ry = hof == null && u.ry == null ? null : (u.ry ?? s.h(x, z)) + ((hof ?? s.h(x, z)) - (u.ry ?? s.h(x, z))) * Math.min(1, dt * 9)) ?? Math.max(-0.4, s.h(x, z)); if (hof == null && u.ry != null && Math.abs(u.ry - s.h(x, z)) < 0.02) u.ry = null; if (auf == null && u.oy != null) u.oy = null; { const a = this.schiffe.leute.versatz(u, x, y, z, time); if (a) [x, y, z] = a; } u.rx = x; u.rz = z; u.fuss = y; sph.center.set(x, y, z); if (!this.frustum.intersectsSphere(sph)) continue;
      u.rd ??= u.dir; let d = u.dir - u.rd; d = Math.atan2(Math.sin(d), Math.cos(d)); u.rd += d * Math.min(1, dt * 12);
      M.makeRotationY(u.rd); if (u.mod?.scale) M.scale(V.setScalar(u.mod.scale)); M.setPosition(x, y, z); const t = (s.tick - u.at + alpha) / 20; { const a = s.over?.winners.includes(u.owner) && u.anim === 'idle' && R.hat(u.type, 'jubel') ? 'jubel' : u.anim, korb = this.korb(u), st = R.zeige(u.id, u.type, korb && a !== 'walk' && R.hat(u.type, a + 'k') ? a + 'k' : a, t, (u.id * 1.7) % 6.28, M, u.owner, 0, u.wund ? 'humpel' : u.trag ? (korb ? 'tragk' : 'trag') : null); if (st) { u.ph = st.ph; u.gang = st.clip; } }
      this.workFx(u, t, dt, x, y, z);
      if (this.sel.has(u.id)) this.ring(x, z, u.r + 0.22, WHITE, y); else if (this.hover === u.id) this.ring(x, z, u.r + 0.22, s.hostile(s.me, u.owner) ? RED : WHITE, y); else if (u.owner !== s.me) this.ring(x, z, u.r + 0.1, TEAM[u.owner], y);
    }
    for (const d of s.res) if (d.type === 'deer' && !d.dead && s.seen(d.x, d.z)) { const x = d.px + (d.x - d.px) * alpha, z = d.pz + (d.z - d.pz) * alpha, y = s.h(x, z); d.rd ??= d.dir; let q = d.dir - d.rd; q = Math.atan2(Math.sin(q), Math.cos(q)); d.rd += q * Math.min(1, dt * 7); M.makeRotationY(d.rd).setPosition(x, y, z); R.zeige(d.id, 'deer', d.go && d.go.t > 0 ? 'walk' : 'idle', 0, d.id % 6, M, NEUTRAL); if (this.sel.has(d.id) || this.hover === d.id) this.ring(x, z, 0.7, GOLD); }
    this.gefallene.update(dt, alpha, R); this.world.truhen.update(dt, time, this.fx); for (const id of new Set([...this.sel, this.hover])) { const d = s.get(id); if (d?.type === 'deer' && d.dead) this.ring(d.x, d.z, 0.7, GOLD); }
    this.ladung ||= new Ladung(this.scene); this.ladung.beginn(); (this.fuhren ||= new Fuhren(this)).update(alpha, R); (this.passanten ||= new Passanten(this)).update(alpha, R); this.schiffe.update(alpha, dt, time); this.ladung.ende(); R.end(); this.felder.update(dt, time); this.reich.update(time);
    for (const id of new Set([...this.sel, this.hover])) { const e = s.get(id); if (!e || e.kind === 'unit' || e.type === 'deer') continue; this.ring(e.x, e.z, e.kind === 'building' ? (e.type === 'gate' || e.type === 'burgtor' ? 1.9 : e.type === 'treppe' ? 1.3 : e.size * 0.68) : (e.r || 0.5) + 0.35, e.kind !== 'building' ? GOLD : s.friend(s.me, e.owner) ? WHITE : RED); if (e.rally && this.sel.has(id)) this.ring(e.rally.x, e.rally.z, 0.5 + Math.sin(time * 5) * 0.08, TEAM[0]); }
    if (hl) this.ring(hl.x, hl.z, hl.r, TEAM[hl.by ?? hl.p ?? NEUTRAL]); if (s.sc) for (const [x, z] of s.sc.marks) this.ring(x, z, 3 + Math.sin(time * 3) * 0.25, GOLD);
    for (let i = this.markers.length - 1; i >= 0; i--) { const m = this.markers[i]; m.t += dt; if (m.t > 0.55) { this.markers.splice(i, 1); continue; } this.ring(m.x, m.z, 0.9 * (1 - m.t / 0.6), m.atk ? RED : GREEN); this.ring(m.x, m.z, 0.5 * (1 - m.t / 0.6), m.atk ? RED : GREEN); }
    for (const m of [this.rings, this.big]) if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    fx.drawBalls(s.projectiles, alpha, dt); fx.update(dt); this.world.update(dt, fx, this); this.sky?.update(dt, alpha); this.leben.update(dt, time);
    this.fr = (this.fr || 0) + 1; if (this.q >= 2 || this.fr % (3 - this.q) === 0) this.r.shadowMap.needsUpdate = true; // Schatten auf schwachen Geräten seltener
    this.late?.();
    this.plaene.update(dt); this.r.info.reset(); this.vorschau.frame(dt); this.post.render(this.scene, this.cam); this.measure(dt);
  }
  /** Trägt oder hebt der Siedler Früchte im Korb statt einer Garbe? */
  korb(u) { const c = u.trag?.c || (u.anim === 'heben' && this.sim.ents.get(u.order?.id)?.feld?.c[u.order.f?.i]); return !!c && FRUCHT[c]?.ernte !== 'sense'; }
  /** Feldarbeit: Teilchen und Klang genau dann, wenn Blatt, Hacke oder Hand treffen */
  feldFx(u, t, dt, x, y, z, f, g) {
    const fx = this.fx, d = { sense: 1.3, farm: 2.1, pflueck: 2.1, saeen: 1.05, giessen: 2.4 }[u.anim], ph = (t / d) % 1, k = Math.floor(t / d), auf = (p) => ph >= p && u.fxk !== u.at + k && (u.fxk = u.at + k, true), art = this.sim.ents.get(u.order?.id)?.feld?.c[u.order.f?.i];
    if (u.anim === 'sense') { if (auf(0.16)) this.sound?.at('sichel', x, z); if (ph > 0.17 && ph < 0.46 && Math.random() < dt * 34) { const w = 0.95 - ((ph - 0.14) / 0.32) * 1.85, a = u.dir - w, q = 0.75 + Math.random() * 0.25, gr = art === 'zucker'; fx.add(x + Math.sin(a) * q, y + 0.1 + Math.random() * 0.35, z + Math.cos(a) * q, g * 0.7 + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.7, -f * 0.7 + (Math.random() - 0.5) * 0.6, 0.7, 0.05, 0.03, gr ? 0.36 : 0.62, gr ? 0.5 : 0.47, 0.18, 0.95, 4); if (Math.random() < 0.18) fx.dust(x + Math.sin(a) * q, y + 0.15, z + Math.cos(a) * q, 0.3); } }
    else if (u.anim === 'farm') { if (auf(0.33)) { this.sound?.at('hoe', x, z); for (let i = 0; i < 7; i++) fx.add(x + f * 0.45 + (Math.random() - 0.5) * 0.25, y + 0.06, z + g * 0.45 + (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.9 - f * 0.3, 0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.9 - g * 0.3, 0.55, 0.06, 0.05, 0.2, 0.13, 0.08, 1, 6); fx.dust(x + f * 0.45, y + 0.1, z + g * 0.45, 0.35); } }
    else if (u.anim === 'pflueck') { if (auf(0.3)) this.sound?.at('rustle', x, z); }
    else if (u.anim === 'saeen') { if (auf(0.5)) { this.sound?.at('rustle', x, z, 0.6); for (let i = 0; i < 9; i++) { const w = u.dir + 0.5 - i * 0.16; fx.add(x + f * 0.32, y + 0.76, z + g * 0.32, Math.sin(w) * (0.8 + Math.random()), 0.3, Math.cos(w) * (0.8 + Math.random()), 0.5, 0.032, 0.028, 0.62, 0.48, 0.22, 1, 5); } } }
    else if (ph > 0.24 && ph < 0.84) { if (auf(0.24)) this.sound?.at('pour_can', x, z); if (Math.random() < dt * 40) { const s = Math.sin(ph * 12.566) * 0.2; fx.add(x + f * 0.5 + g * (s - 0.12), y + 0.42, z + g * 0.5 - f * (s - 0.12), f * 0.55 + (Math.random() - 0.5) * 0.25, 0.05, g * 0.55 + (Math.random() - 0.5) * 0.25, 0.36, 0.035, 0.03, 0.62, 0.74, 0.85, 0.75, 7); } }
  }
  /** Berufe: Späne, Splitter, Funken und Klang genau im Treffer. Zeitpunkte aus GRIFF in sim/beruf.js */
  berufFx(u, t, dt, x, y, z, f, g) {
    const fx = this.fx, a = u.anim, G = GRIFF[a], tt = t * 20; let k = 0; for (const h of G.treffer) k += Math.max(0, Math.floor((tt - h) / G.t) + 1); const r = () => Math.random() - 0.5;
    if (a === 'loeschen' && t < 1.6 && t > 0.4 && Math.random() < dt * 22) fx.smoke(x + f * 0.5, y + 0.36, z + g * 0.5, 0.12, 0.92, 0.5);
    if (a === 'gluehen' && Math.random() < dt * 5) fx.add(x + f * 0.62, y + 0.7, z + g * 0.62, r() * 0.3, 0.6 + Math.random() * 0.5, r() * 0.3, 0.8, 0.02, 0.008, 1, 0.55, 0.14, 1, -0.3);
    const key = u.at * 512 + k; if (!k || u.fxk === key) return; u.fxk = key; const ziel = this.sim.ents.get(u.order?.id), typ = ziel?.type, farbe = typ === 'coalmine' ? KOHLE : typ === 'ironmine' ? ERZ : ORE_CHIP, klang = (n, v = 1) => this.sound?.at(n, x, z, v);
    const splitter = (w, h, n, c) => { for (let i = 0; i < n; i++) fx.chips(x + f * w, y + h, z + g * w, ...c); }, funken = (w, h, n) => { for (let i = 0; i < n; i++) fx.add(x + f * w, y + h, z + g * w, r() * 2.6 - f * 0.4, 0.5 + Math.random() * 1.7, r() * 2.6 - g * 0.4, 0.28 + Math.random() * 0.3, 0.028, 0.008, 1, 0.72, 0.28, 1, 6); };
    if (a === 'chop') { splitter(0.6, 0.63, 2, TREE_CHIP); klang('chop'); this.world.hieb(ziel?.id); if (k % 5 === 4) klang('creak'); }
    else if (a === 'asten') { splitter(0.5, 0.22, 1, TREE_CHIP); for (let i = 0; i < 3; i++) fx.add(x + f * 0.5, y + 0.3, z + g * 0.5, r() * 1.4, 1 + Math.random(), r() * 1.4, 0.8, 0.07, 0.05, 0.22, 0.32, 0.11, 0.95, 4); klang('chop', 0.8); }
    else if (a === 'saegen') { for (let i = 0; i < 6; i++) fx.add(x + f * 0.42 + r() * 0.06, y + 0.16, z + g * 0.42 + r() * 0.06, r() * 0.35 - f * 0.25, 0.25 + Math.random() * 0.3, r() * 0.35 - g * 0.25, 0.5, 0.03, 0.022, 0.84, 0.68, 0.42, 0.95, 4); if (k & 1) klang('saw'); }
    else if (a === 'brechen') { splitter(0.56, 0.66, 2, farbe); fx.dust(x + f * 0.55, y + 0.55, z + g * 0.55, 0.3); if (typ !== 'coalmine') funken(0.56, 0.66, 4); klang('pick'); if (k % 6 === 3) klang('debris', 0.35); }
    else if (a === 'mine') { splitter(0.55, 0.12, 1, farbe); fx.dust(x + f * 0.5, y + 0.1, z + g * 0.5, 0.3); klang('pick', 0.8); }
    else if (a === 'schaufeln') { const lx = g, lz = -f; for (let i = 0; i < 9; i++) fx.add(x + f * 0.42 + lx * 0.38, y + 0.68, z + g * 0.42 + lz * 0.38, f * 0.25 + lx * 0.55 + r() * 0.35, 0.35 + Math.random() * 0.3, g * 0.25 + lz * 0.55 + r() * 0.35, 0.55, 0.055, 0.05, ...farbe, 1, 5); klang('hoe'); }
    else if (a === 'schmieden') { funken(0.6, 0.56, 9); klang('anvil', 0.75); }
    else if (a === 'loeschen') { for (let i = 0; i < 6; i++) fx.smoke(x + f * 0.5, y + 0.36, z + g * 0.5, 0.16, 0.95, 0.6); klang('zisch'); }
  }
  workFx(u, t, dt, x, y, z) {
    this.scape?.unit(u, t, x, z); const fx = this.fx; if (u.krank && Math.random() < dt * 2.2) fx.add(x + (Math.random() - 0.5) * 0.4, y + 1.1, z + (Math.random() - 0.5) * 0.4, 0, 0.45, 0, 1.1, 0.07, 0.16, 0.5, 0.68, 0.16, 0.55, 0); const f = Math.sin(u.dir), g = Math.cos(u.dir);
    if (u.anim === 'walk') { if (Math.random() < dt * (u.def.mounted ? 5 : u.def.pop > 2 ? 3 : 0.8)) y < -0.02 ? fx.add(x, 0.05, z, (Math.random() - 0.5) * 0.8, 1.1, (Math.random() - 0.5) * 0.8, 0.5, 0.12, 0.3, 0.7, 0.78, 0.78, 0.6, 5) : fx.dust(x, y + 0.08, z, 0.45); if (Math.random() < dt * 0.5) this.world.paint(x, z, 0.8, 0, 9); }
    else if (u.order?.f && FELDARBEIT.has(u.anim)) this.feldFx(u, t, dt, x, y, z, f, g);
    else if (TREFFER.has(u.anim)) this.berufFx(u, t, dt, x, y, z, f, g);
    else if (u.anim === 'build') { const sp = 1.7, k = Math.floor(t * sp + ((u.id * 1.7) % 6.28) + 0.22); if (u.fxk !== k) { u.fxk = k; const stein = this.sim.ents.get(u.order?.id)?.type === 'quarry'; fx.chips(x + f * 0.65, y + 0.75, z + g * 0.65, ...(stein ? ORE_CHIP : TREE_CHIP)); fx.dust(x + f * 0.6, y + 0.3, z + g * 0.6, 0.5); this.sound?.at(stein ? 'pick' : k % 9 === 4 ? 'saw' : 'hammer', x, z, stein ? 0.6 : 1); } }
  }
}
const TREFFER = new Set(Object.keys(GRIFF).filter((k) => k !== 'build')), KOHLE = [0.07, 0.07, 0.08], ERZ = [0.42, 0.24, 0.15];
const FELDARBEIT = new Set(['sense', 'farm', 'pflueck', 'saeen', 'giessen']);
const WHITE = new THREE.Color(0xf6efd8), RED = new THREE.Color(0xff4a35), GREEN = new THREE.Color(0x9dff8a), GOLD = new THREE.Color(0xffcf5a);

/** Automatik beginnt auf eingebauter Grafik mit Mittel, sonst mit Hoch */
const startStufe = (r) => { const g = r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; return /intel|swiftshader|llvmpipe|mali|adreno [1-6]|basic render/i.test(n) ? 1 : 2; };

/** Modelle und Oberflächen laden; vor der ersten Partie abwarten */
export const laden = () => Promise.all([ladeFiguren(), ladeStoffe(), ladeBaeume(), ladeGrund()]).then(ladeLandschaft);
/** Porträts: Einheiten aus den Spielmodellen gerendert (braucht geladene Modelle), Gebäude als fertige Bilder aus Blender */
export function portraits(civ, alter = 0) {
  const out = {}, c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(144, 144, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60), l = new THREE.DirectionalLight(0xffe2b5, 3.6); l.position.set(-2, 3, 4); sc.add(l, new THREE.HemisphereLight(0xb8cbe0, 0x6b5a3c, 0.8)); sc.environment = new Himmel(r).tex(l.position.clone().normalize()); sc.environmentIntensity = 0.7; U.uFow.value = 0;
  const ur = new Figuren(sc), shot = (k) => { r.render(sc, cam); out[k] = c.toDataURL(); }; ur.civ = [civ]; ur.alter = [alter]; ur.lod = 0; ur.setStufe(2);
  if (bereit()) for (const t in UNITS) { if (UNITS[t].see) continue; const big = ['falconet', 'mortar', 'wagon'].includes(t), h = ['hussar', 'dragoon'].includes(t), y = big ? 0.55 : h ? 1.15 : t === 'wolf' ? 0.42 : 0.9, d = big ? 5.4 : h ? 4.8 : t === 'wolf' ? 3 : 2.55; cam.position.set(0, y + d * 0.16, d); cam.lookAt(h ? 0.12 : 0, y, 0); cam.updateMatrixWorld(); ur.begin(cam, 144, 0.016, 1); M.makeRotationY(0.55); ur.zeige(t, t, 'idle', 1.2, 0.4, M, t === 'wolf' || t === 'outlaw' ? NEUTRAL : 0); ur.end(); shot(t); }
  for (const t in UNITS) if (UNITS[t].see) { const q = schiffBild(t, 0); q.gerefft.visible = false; q.g.rotation.y = 0.85; sc.add(q.g); const d = t === 'fregatte' ? 12.6 : 10; cam.position.set(0, 2.6, d); cam.lookAt(0, 1.3, 0); cam.updateMatrixWorld(); shot(t); sc.remove(q.g); q.m.dispose(); }
  for (const t of [...Object.keys(BUILDINGS), 'weg0', 'weg1', 'weg2']) out[t] = `${import.meta.env.BASE_URL}assets/icons/gebaeude/${t}.webp`;
  U.uFow.value = 1; r.dispose(); r.forceContextLoss(); return out;
}
