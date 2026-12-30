// Skelett und Bewegungen der Figuren für Blender; build.mjs reicht sie als Datei an generate_characters.py weiter.
// Quelle bleibt src/render/bewegung.js; in der .blend-Datei liegen dieselben Bewegungen als benannte Aktionen.
import { CLIPS, pose, bildzeit } from '../../src/render/bewegung.js';
import { skelett } from '../../src/render/skelett.js';

/** Name in Blender: [Clip im Spiel, von Sekunde, bis Sekunde] */
const TOD = { Death_01: ['tod'], Death_02: ['tod2'], Death_03: ['tod3'] }, SCHUSS = { Aim: ['aim'], Shoot: ['fire', 0, 0.62], Reload: ['fire', 0.62, 2.95] };
export const NAMEN = {
  buerger: { Idle_01: ['idle'], Idle_02: ['idle2'], Idle_03: ['idle3'], Walk: ['geh'], CarryBasket: ['tragk'], Victory: ['jubel'] },
  settler: { Idle_01: ['idle'], Idle_02: ['idle2'], Idle_03: ['idle3'], Walk: ['geh'], Run: ['lauf'], PullCart: ['zieh'], SitDrive: ['sitz'], ChopWood: ['chop'], LimbLog: ['asten'], SawLog: ['saegen'], Mining: ['mine'], MineWall: ['brechen'], Shovel: ['schaufeln'], Forge: ['schmieden'], HeatIron: ['gluehen'], QuenchIron: ['loeschen'], Hammering: ['build'], Gather: ['gather'], Digging: ['farm'], Planting: ['saeen'], Harvest_Scythe: ['sense'], Harvest_Pick: ['pflueck'], Watering: ['giessen'], Lift: ['heben'], LiftBasket: ['hebenk'], PutDown: ['absetzen'], CarrySheaf: ['trag'], CarryBasket: ['tragk'], ...SCHUSS, AxeAttack: ['melee'], Victory: ['jubel'], ...TOD },
  musketeer: { Idle_01: ['idle'], Idle_02: ['idle2'], March: ['geh'], Run: ['lauf'], ...SCHUSS, BayonetAttack: ['melee'], Victory: ['jubel'], ...TOD },
};
const r = (v) => Math.round(v * 1e5) / 1e5;
/** Endhaltungen der Stürze für die Skelette: [Figur, Clip] */
const GEBEINE = { mensch_tod: ['musketeer', 'tod'], mensch_tod2: ['musketeer', 'tod2'], mensch_tod3: ['musketeer', 'tod3'], hirsch: ['deer', 'tod'], wolf: ['wolf', 'tod'], reiter: ['hussar', 'tod'], zugpferd: ['wagon', 'tod'] };
export function posen(typ) {
  if (typ === 'gebeine') return Object.fromEntries(Object.entries(GEBEINE).map(([n, [t, c]]) => { const C = CLIPS[t][c], W = pose(t, c, bildzeit(C, C.n - 1)); return [n, Object.fromEntries(skelett(t).filter((b) => W[b[0]]).map(([b, , x, y, z]) => [b, { ruhe: [x, y, z], R: [...W[b].R].map(r), p: [...W[b].p].map(r) }]))]; }));
  const clips = {}, B = new Set(skelett(typ).map((b) => b[0])); for (const [n, [c, von, bis]] of Object.entries(NAMEN[typ])) {
    const C = CLIPS[typ][c], teil = von != null, d = teil ? bis - von : C.weg ? C.f.schritt / 1.4 : C.d, k = Math.max(2, teil ? Math.round(d * 20) : C.n), offen = teil || !!C.offen;
    const bilder = Array.from({ length: offen ? k : k + 1 }, (_, i) => { const W = pose(typ, c, teil ? von + (i / (k - 1)) * d : C.offen ? bildzeit(C, i) : (i % k) / k), o = {}; for (const b in W) if (B.has(b)) o[b] = [...W[b].R, ...W[b].p].map(r); return o; });
    clips[n] = { bps: (30 * d) / (bilder.length - 1), schleife: !offen, bilder };
  }
  return { skelett: skelett(typ), clips };
}
