// Referenzszene für die Sichtprüfung: feste Welt, feste Kameras, feste Zeit. Aufruf im Entwicklungsserver: /referenz.html
import { View, laden } from '../render/view.js';
import { Sim } from '../sim/sim.js';
import { N, DT } from '../sim/data.js';
import { sandboxOptions } from '../sim/sandbox.js';
import { maler } from './bilder.js';

const sim = new Sim(sandboxOptions({ sub: 'creative', seed: 7, age: 2 })), sb = (o) => sim.cmd(0, { c: 'sb', ...o });
// Platz am Fluss suchen: flache Wiese, Wasser in 9 bis 13 Feldern Abstand
let best = null, bs = 1e9; for (let z = 40; z < 125; z++) for (let x = 25; x < 135; x++) { let bad = 0, wet = 0; for (let a = -13; a <= 13; a += 2) for (let b = -13; b <= 13; b += 2) { const h = sim.h(x + a, z + b), d = Math.hypot(a, b); if (d < 9.5) { if (h < 0.35 || h > 2.6) bad += 3; } else if (h < -0.3) wet++; } const v = bad * 5 - Math.min(wet, 14) + Math.hypot(x - 60, z - 95) * 0.05; if (v < bs) { bs = v; best = { x, z }; } }
export const O = best;
sb({ do: 'erase', what: 'alles', x: O.x, z: O.z, r: 9 });
for (const r of [...sim.res]) if (Math.hypot(r.x - O.x, r.z - O.z) < 10.5) sb({ do: 'del', ids: [r.id] });
const at = (x, z) => ({ x: O.x + x, z: O.z + z }), id = {};
const place = (k, type, x, z, rot = 0) => { id[k] = sb({ do: 'place', type, owner: 0, ...at(x, z), rot, done: true, god: true }); };
place('haus', 'house', -5, -5); place('haus2', 'house', -1, -6.5); place('haus3', 'house', 3, -7); place('muehle', 'mill', 6.5, -2.5);
const spawn = (k, type, x, z, dir, owner = 0, n = 1) => { const l = sb({ do: 'spawn', type, n, owner, ...at(x, z), form: 'linie', dir }); id[k] = l?.[0]; for (const i of l || []) { const u = sim.get(i); u.dir = dir; } return l; };
sb({ do: 'nature', type: 'tree', ...at(-7, 3), r: 0 }); id.baum = sim.res.at(-1).id; for (const [x, z] of [[-9, 1.2], [-9.4, 4], [-8.6, 6], [-10, 7], [-7.4, 7.6], [-11, 2.6], [-11.4, 5], [-6, 9], [-8.8, 9.2], [-10.6, 9]]) sb({ do: 'nature', type: 'tree', ...at(x, z), r: 0 });
spawn('holz', 'settler', -5.7, 3, -Math.PI / 2); spawn('musk', 'musketeer', -1, 1.5, 0.35, 0, 1); spawn('reiter', 'hussar', 2, 1.2, 0.6); spawn('kanone', 'falconet', 5, 3.5, 0.5); spawn('bau', 'settler', -3, -1.5, 2.4);
spawn('linie', 'musketeer', 0.5, 6.5, 0.3, 0, 12); spawn('pike', 'pikeman', -3.4, 6, 0.4, 0, 4); spawn('dragoner', 'dragoon', 4.5, 7.4, 0.4, 0, 3);
const step = (n = 1) => { for (let i = 0; i < n; i++) sim.step1(); };
sim.cmd(0, { c: 'gather', ids: [id.holz], t: id.baum }); step(1);
const cv = document.getElementById('gl'), view = new View(cv, sim, null); view.quality(new URLSearchParams(location.search).get('q') ?? 2);
/** Kameras: Ziel relativ zum Ursprung, Abstand, Drehung */
export const CAMS = { uebersicht: [0, 0, 30, 0], strategie: [0, 2, 46, 0.3], holzfaeller: () => near(id.holz, 4, 1.1), musketier: () => near(id.musk, 4, 0.9), reiter: () => near(id.reiter, 5, 1.7), kanone: () => near(id.kanone, 5.5, 1.5), haus: [-4, -5, 9, 0.5], muehle: [6.5, -2.5, 10, -0.4], baum: [-8, 5, 11, 0.9], fluss: 'fluss', linie: [0.5, 6.5, 9, 0.7], feld: [7, -1.5, 7, -0.7] };
const near = (i, d, yaw) => { const u = sim.get(i); return u ? [u.x - O.x, u.z - O.z, d, yaw] : [0, 0, d, yaw]; };
let shore = [8, 8]; { let bd = 1e9; for (let a = -14; a <= 14; a++) for (let b = -14; b <= 14; b++) { const h = sim.h(O.x + a, O.z + b), d = Math.hypot(a, b); if (h < 0 && h > -0.5 && d < bd) { bd = d; shore = [a, b]; } } }
let time = 10, live = true;
export function cam(name) { let c = CAMS[name]; if (c === 'fluss') c = [...shore, 13, 0.6]; if (typeof c === 'function') c = c(); view.focus(O.x + c[0], O.z + c[1], true); const l = view.look; l.dist = l.tdist = c[2]; l.yaw = l.tyaw = c[3]; l.pitch = l.tpitch = c[4] ?? 0.62 + Math.min(1, Math.max(-0.35, (c[2] - 11) / 51) * 1.5) * 0.3; const h = c[5] ?? (c[2] < 7 ? 0.45 : 0), x = l.x, z = l.z; view.k.ziel = h ? () => ({ x, z, h }) : null; view.k.dy = h; view.k.y = null; view.k.heb = 0; view.shake = 0; return c; }
/** Einzelbild mit fester Größe an den Empfänger schicken */
export async function shot(name, camName = name, { w = 1280, h = 800, dt = 1 / 30, n = 3 } = {}) {
  live = false; await laden(); if (camName) cam(camName); view.r.setPixelRatio(1); view.fixed = [w, h]; view.r.setSize(w, h, false); view.cam.aspect = w / h; view.cam.updateProjectionMatrix(); view.onSize?.(w, h);
  for (let i = 0; i < n; i++) { time += dt; view.r.shadowMap.needsUpdate = true; view.frame(dt, 1, time); view.r.shadowMap.needsUpdate = true; } const b = await new Promise((r) => cv.toBlob(r, 'image/png')); await fetch('http://127.0.0.1:5199/' + name + '.png', { method: 'POST', body: b }); return b.size;
}
export const play = () => { live = true; view.fixed = null; view.resize(); };
/** Musterfeld: ein Hof mit Feldfrucht art und n Siedlern, tick Schritte später; stellt die Kameras acker, bauer und bahn ein */
export function acker(art = 'weizen', n = 6, tick = 200, type = null, zeig = 'sense') {
  const F = { weizen: 'mill', roggen: 'mill', gerste: 'mill', mais: 'mill', kartoffel: 'mill', karotte: 'mill', kohl: 'mill', kuerbis: 'mill' }, t = type || F[art] || 'plantation'; let q = acker.q; if (!q) { let bs = 1e9; for (let z = 25; z < N - 25; z += 2) for (let x = 25; x < N - 25; x += 2) { if (Math.hypot(x - O.x, z - O.z) < 30) continue; let v = 0; for (let a = -9; a <= 9; a += 2) for (let b = -6; b <= 12; b += 2) { const h = sim.h(x + a, z + b); if (h < 0.4) v += 5; v += Math.abs(h - sim.h(x, z)); } if (v < bs) { bs = v; q = { x, z }; } } acker.q = q; }
  for (const e of [...sim.units, ...sim.buildings]) if (Math.hypot(e.x - q.x, e.z - q.z) < 20) sb({ do: 'del', ids: [e.id] }); sb({ do: 'erase', what: 'alles', x: q.x, z: q.z, r: 16 }); for (const r of [...sim.res]) if (Math.hypot(r.x - q.x, r.z - q.z) < 17) sb({ do: 'del', ids: [r.id] });
  const id = sb({ do: 'place', type: t, owner: 0, x: q.x, z: q.z, rot: 0, done: true, god: true }), b = sim.get(id?.[0] ?? id) || sim.buildings.at(-1), f = b.feld; f.art = art; f.c.fill(art); const L = sb({ do: 'spawn', type: 'settler', n, owner: 0, x: q.x + 3, z: q.z + 3, form: 'linie', dir: 0 }) || []; if (n) sim.cmd(0, { c: 'gather', ids: L, t: b.id }); step(tick);
  const X = f.x + (f.ux * (f.w - 1) + f.vx * (f.d - 1)) / 2 - O.x, Z = f.z + (f.uz * (f.w - 1) + f.vz * (f.d - 1)) / 2 - O.z; CAMS.acker = [X, Z - 1, 15, 0.35]; CAMS.bahn = [X, Z, 30, 0.2]; CAMS.bauer = () => { const u = sim.units.find((q) => L.includes(q.id) && q.anim === zeig && q.order?.f) || sim.units.find((q) => L.includes(q.id)); return near(u.id, 4.2, u.dir + 0.9); }; return { b: b.id, L, anims: L.map((i) => sim.get(i)?.anim), s: f.s.join('') };
}
/** Musterhof: alle Gebäude einer Epoche und Kultur in Reihen auf freier Fläche; stellt Kameras hof1 bis hof4 ein */
export async function hof(age = 2, civ = 'albion') {
  sim.players[0].age = age; sim.players[0].civ = civ; let q = null, bs = 1e9; for (let z = 25; z < N - 25; z += 2) for (let x = 25; x < N - 25; x += 2) { if (Math.hypot(x - O.x, z - O.z) < 32) continue; let v = 0; for (let a = -13; a <= 13; a += 2) for (let b = -9; b <= 9; b += 2) { const h = sim.h(x + a, z + b); if (h < 0.4) v += 5; v += Math.abs(h - sim.h(x, z)); } if (v < bs) { bs = v; q = { x, z }; } }
  q = (hof.q ||= q); sb({ do: 'erase', what: 'alles', x: q.x, z: q.z, r: 17 }); for (const r of [...sim.res]) if (Math.hypot(r.x - q.x, r.z - q.z) < 18) sb({ do: 'del', ids: [r.id] });
  const L = [['towncenter', -9, -4], ['market', -3, -4.5], ['barracks', 2.5, -4.5], ['stable', 8, -4.5], ['foundry', -10, 3], ['tower', -6, 3], ['post', -2.5, 3], ['plantation', 2, 3], ['mill', 7.5, 3], ['house', 12, 3], ['house', 12, -1], ['gate', 0, 8]], r = L.map(([t, x, z]) => sb({ do: 'place', type: t, owner: 0, x: q.x + x, z: q.z + z, rot: 0, done: true, god: true })); sb({ do: 'walls', owner: 0, x: q.x - 8, z: q.z + 8, x1: q.x + 6, z1: q.z + 8 });
  const c = (x, z, d, w) => [q.x - O.x + x, q.z - O.z + z, d, w]; Object.assign(CAMS, { hof: c(0, 1, 32, 0), hof1: c(-6, -4, 13, 0.3), hof2: c(5.5, -4, 13, -0.3), hof3: c(-6, 3, 13, 0.4), hof4: c(5, 3, 13, -0.3), hof5: c(0, 8, 9, 0.35) }); step(2); window.ref.drain(); return r;
}
/** Leistungsmessung: n Einheiten kämpfen im Bild; liefert Mittelwerte aus `bilder` Bildern bei 1280 × 800 und wartet jedes Mal auf die Grafikkarte */
export function messen(n, stufe, { dist = 30, bilder = 12, kampf = true } = {}) {
  live = false; for (const u of [...sim.units]) sb({ do: 'del', ids: [u.id] }); const T = ['musketeer', 'pikeman', 'hussar', 'dragoon', 'grenadier', 'musketeer', 'settler', 'falconet']; let k = 0; for (const o of [0, 1]) for (const t of T) { const m = Math.round(n / 16); sb({ do: 'spawn', type: t, n: m, owner: o, ...at(((k % 8) - 3.5) * 3, o ? -6 : 6), form: 'linie', dir: o ? 0 : Math.PI }); k++; }
  view.quality(stufe); cam('uebersicht'); view.look.dist = view.look.tdist = dist; view.r.setPixelRatio([0.9, 1, 1, 1][stufe]); view.fixed = [1280, 800]; view.r.setSize(1280, 800, false); view.cam.aspect = 1.6; view.cam.updateProjectionMatrix(); const g = view.r.getContext(), px = new Uint8Array(4), I = view.r.info, w = { sim: [], js: [], bild: [] }; let calls, tris;
  for (let i = 0; i < bilder + 4; i++) { const a = performance.now(); if (i % 2 === 0) { if (kampf) sim.step1(); for (const e of sim.events) view.handle(e); sim.events.length = 0; } const b = performance.now(); I.reset(); time += 1 / 40; view.frame(1 / 40, (i % 2) / 2, time); const c = performance.now(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); const d = performance.now(); if (i > 3) { w.sim.push(b - a); w.js.push(c - b); w.bild.push(d - a); } calls = I.render.calls; tris = I.render.triangles; }
  const m = (l) => +(l.reduce((p, c) => p + c, 0) / l.length).toFixed(1); return { n: sim.units.length, stufe, bild: m(w.bild), max: +Math.max(...w.bild).toFixed(1), fps: +(1000 / m(w.bild)).toFixed(1), sim: m(w.sim), js: m(w.js), calls, tris, geo: I.memory.geometries, tex: I.memory.textures, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0 };
}
let last = 0, acc = 0; const loop = (t) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (!live) return; time += dt; acc += dt; while (acc >= DT) { acc -= DT; sim.step1(); for (const e of sim.events) view.handle(e); sim.events.length = 0; } view.frame(dt, acc / DT, time); }; requestAnimationFrame(loop);
addEventListener('resize', () => live && view.resize());
/** Berufe: drei Bäume, Silbermine, Kohlemine, Steinbruch und Schmiede mit voller Belegschaft, tick Schritte später */
export function beruf(tick = 300) {
  let q = beruf.q; if (!q) { let bs = 1e9; for (let z = 25; z < N - 25; z += 2) for (let x = 25; x < N - 25; x += 2) { if (Math.hypot(x - O.x, z - O.z) < 30) continue; let v = 0; for (let a = -12; a <= 12; a += 2) for (let b = -9; b <= 9; b += 2) { const h = sim.h(x + a, z + b); if (h < 0.5) v += 5; v += Math.abs(h - sim.h(x, z)); } if (v < bs) { bs = v; q = beruf.q = { x, z }; } }
    sb({ do: 'erase', what: 'alles', x: q.x, z: q.z, r: 17 }); for (const r of [...sim.res]) if (Math.hypot(r.x - q.x, r.z - q.z) < 16) sb({ do: 'del', ids: [r.id] }); sim.sb.infinite = false; const T = {};
    const an = (id, n, x, z) => { const L = sb({ do: 'spawn', type: 'settler', n, owner: 0, x: q.x + x, z: q.z + z, form: 'linie', dir: 0 }); sim.cmd(0, { c: 'gather', ids: L, t: id }); return id; }, haus = (type, x, z) => { sb({ do: 'place', type, owner: 0, x: q.x + x, z: q.z + z, rot: 0, done: true }); const b = sim.buildings.at(-1); b.ein = { iron: 400, planks: 400 }; return b.id; };
    T.baum = [[-9.5, -5.5], [-9.5, 0.5], [-9.5, 6.5]].map(([x, z], i) => { const r = sim.addRes('tree', q.x + x, q.z + z); if (i) r.k = i === 1 ? 6 : 34; if (i === 2) { r.w = 2; r.lk = r.max; r.amount = 120; } return an(r.id, i === 2 ? 4 : 3, x + 3, z + 2); });
    T.mine = an(sim.addRes('mine', q.x - 1, q.z - 5).id, 11, -1, -1); T.kohle = an(haus('coalmine', 7, -5), 4, 7, -1); T.bruch = an(haus('quarry', 7, 4), 4, 7, 8); T.schmiede = an(haus('toolsmith', -0.5, 4.5), 2, 0, 8); beruf.T = T; }
  step(tick); window.ref.drain(); const c = (x, z, d, w, p, h) => [q.x - O.x + x, q.z - O.z + z, d, w, p, h]; Object.assign(CAMS, { berufe: c(-1, 0, 30, 0), baum1: c(-9, -5.5, 8, 0.5), baum2: c(-9, 0.5, 8, 0.5), baum3: c(-8, 6.5, 8, 0.4), silber: c(-1, -5, 9, 0.6), silber2: c(-1, -5, 9, 3.4), kohle: c(7, -4.6, 8.5, 0.5), kohle2: c(7, -5, 8.5, 2.4), bruch: c(7, 4.4, 8.5, 0.5), bruch2: c(6.4, 4, 7, -0.9), schmiede: c(0.1, 4.7, 5.5, 0.9), schmiede2: c(0.1, 4.7, 5.5, 2.2) });
  return beruf.T;
}
for (const k in CAMS) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => cam(k); document.getElementById('nav').append(b); }
window.ref = { get bild() { return (window.ref.maler ||= maler({ sim, view, sb, cv })); }, hof, acker, beruf, messen, sim, view, sb, id, O, cam, shot, step, play, spawn, at, CAMS, stop: () => { live = false; }, drain: () => { for (const e of sim.events) view.handle(e); sim.events.length = 0; }, get time() { return time; } };
cam('uebersicht');
