// Haushalt des Computergegners: Tausch bei Not und vor dem Aufstieg, Verkauf voller Lager, Reparaturen, Brandschutz.
// Alles läuft über dieselben Befehle wie beim Menschen.
import * as Mh from './mathe.js';
import { WAREN, NEU } from './bau.js';
import { baubar, hatWaren } from './wirtschaft.js';
import { zaehltEreignis } from './ereignis.js';

export const HAUSHALT = {
  siedler: [17, 30, 43, 53, 60], // angestrebte Siedler je Zeitalter, mal Können des Gegners
  kern: 0.7,        // unter diesem Teil der Siedler geht Nahrung zuerst in neue Siedler
  heer: [5, 11, 16, 20, 22], // so viele Soldaten stehen vorher bereit
  stehend: [12, 24, 38, 54, 70], // größtes stehendes Heer je Zeitalter, mal Stufe; in Not zählt die Grenze nicht
  not: 220,          // Nahrung, unter der eingekauft wird
  muenzen: 250,      // bleibt beim Einkauf in der Kasse
  holz: 350, reich: 650, // darunter kauft er Holz, wenn mindestens so viele Münzen da sind
  satt: 1400,        // darüber verkauft er Nahrung
  rest: 350,         // bleibt beim Verkauf von Nahrung und Holz übrig
  voll: 0.8, menge: 15, // ab diesem Füllstand verkauft er so viel einer Ware
  heil: 0.7,         // darunter wird ein Gebäude ausgebessert
  feuer: 12,         // ab so vielen Gebäuden lohnt eine Feuerwache
  mut: 0.9, geduld: 150, // Angriff erst ab diesem Kräfteverhältnis, nach so vielen Sekunden Warten trotzdem
  streif: { ab: 4, bis: 8, heer: 18, // nur wenn daheim so viele Soldaten bleiben
     pause: 110, heim: 0.45 }, // Streifzug der Reiterei gegen Siedler: Stärke, Pause in Sekunden, Umkehr
};

/** Zu wenige Siedler und kaum Nahrung: Das Heer wartet mit Truppen, die Nahrung kosten */
export const siedlerZuerst = (p, crew, cap, heer) => crew < cap * HAUSHALT.kern && p.food < 500 && heer >= HAUSHALT.heer[p.age];

/** Tausch am Markt. auf: Preis des nächsten Zeitalters, solange dafür gespart wird */
function tausch(ai, p, auf) {
  const H = HAUSHALT, kauf = (r) => ai.do({ c: 'trade', res: r, buy: true }), verkauf = (r) => ai.do({ c: 'trade', res: r });
  if (p.food < H.not && p.coin > H.muenzen + 130 * p.rate.food) return kauf('food');
  if (auf) {
    const f = (auf.food || 0) - p.food, c = (auf.coin || 0) - p.coin;
    if (f > 0 && -c > 130 * p.rate.food) return kauf('food');
    if (c > 0 && -f > 150 && p.rate.food > 0.5) return verkauf('food');
    if (c > 0 && p.wood > H.rest + 100 && p.rate.wood > 0.5) return verkauf('wood');
    return false;
  }
  if (p.wood < H.holz && p.coin > H.reich) return kauf('wood');
  return p.food > (p.coin < H.reich ? H.satt : H.satt * 1.6) && verkauf('food');
}

/** Volle Lager zu Geld machen, solange niemand die Ware braucht. Steine und Kriegsgerät behält er. */
function ueberschuss(ai, p, mangel) {
  let best = null, bw = 0;
  for (const g in p.w.lager) { const n = p.w.lager[g]; if (!WAREN[g] || g === 'stone' || n < p.w.kap * HAUSHALT.voll || mangel[g] > 0.05) continue; const w = n * WAREN[g].preis; if (w > bw) { bw = w; best = g; } }
  return !!best && ai.do({ c: 'ware', g: best, n: HAUSHALT.menge });
}

export function haushalt(ai, p, tc, settlers, B, saving, mangel) {
  const s = ai.s, H = HAUSHALT, markt = B.some((b) => b.done && b.def.trade);
  if (markt && ai.n % 3 === 0) tausch(ai, p, saving ? s.nextAge(p)?.cost : null);
  if (markt && ai.n % 12 === 7) ueberschuss(ai, p, mangel());
  if (ai.threat) return;
  if (ai.n % 8 === 6 && !settlers.some((u) => u.order?.t === 'build' && s.get(u.order.id)?.done)) {
    const b = B.filter((q) => q.done && !q.brand && !q.umbau && q.hp < q.maxHp * H.heil && Mh.hypot(q.x - tc.x, q.z - tc.z) < 40).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp || a.id - c.id)[0];
    if (b) ai.send(settlers, b, 2);
  }
  if (ai.n % 16 === 9 && !saving && zaehltEreignis(s) && s.aged(p, 1) && !B.some((b) => b.type === 'feuerwache') && baubar(s, p, 'feuerwache')) {
    const G = B.filter((b) => b.done && b.type !== 'towncenter'); if (G.length < H.feuer || !s.can(p, s.cost(p, 'feuerwache')) || !hatWaren(p, s.waren(NEU.feuerwache.waren))) return;
    const at = ai.nahe('feuerwache', G.reduce((n, b) => n + b.x, 0) / G.length, G.reduce((n, b) => n + b.z, 0) / G.length); if (!at) return;
    const w = ai.pick(settlers, at[0], at[1], 2); if (w.length) ai.do({ c: 'build', ids: w, type: 'feuerwache', x: at[0], z: at[1] });
  }
}

/** Reicht das Heer gegen den schwächsten Feind? Gezählt werden Truppen nach Platzbedarf und Gesundheit. */
export function ueberlegen(ai, heer, foe) {
  const wert = (L) => L.reduce((n, u) => n + (u.hp / u.maxHp) * (u.def.pop || 1), 0), je = new Map(); for (const u of foe) (je.get(u.owner) || je.set(u.owner, []).get(u.owner)).push(u);
  let min = Infinity; for (const q of ai.s.players) if (!q.out && ai.s.foe(ai.id, q.id)) min = Math.min(min, wert(je.get(q.id) || [])); return min === Infinity || wert(heer) >= min * HAUSHALT.mut;
}

/** Streifzug: Reiter fallen zwischen den Angriffswellen über Siedler außerhalb der feindlichen Stadt her und kehren um, wenn es zu heiß wird */
export function streifzug(ai, army, time, sammel) {
  const s = ai.s, S = HAUSHALT.streif; for (const id of ai.streif) if (!s.get(id)) ai.streif.delete(id);
  const L = [...ai.streif].map((i) => s.get(i));
  if (L.length) {
    const o = L[0], nah = ai.blick.truppen().filter((u) => Mh.hypot(u.x - o.x, u.z - o.z) < 14).length;
    if (L.length < 3 || nah > L.length * 1.2 || L.reduce((n, u) => n + u.hp / u.maxHp, 0) < L.length * S.heim || time > ai.streifEnde) { ai.do({ c: 'move', ids: L.map((u) => u.id), x: sammel.x, z: sammel.z }); ai.streif.clear(); return; }
    const ruht = L.filter((u) => !u.order && !u.eng); if (ruht.length) { const z = beute(ai, ruht[0]); if (z) ai.do({ c: 'amove', ids: ruht.map((u) => u.id), x: z.x, z: z.z }); else ai.streif.clear(); }
    return;
  }
  if (ai.waves < 1 || ai.L.streif === false || time < ai.streifEnde + S.pause || ai.attack.size) return;
  const R = army.filter((u) => u.def.tags.includes('cav') && !u.eng && u.hp > u.maxHp * 0.7).slice(0, S.bis); if (R.length < S.ab || army.length - R.length < S.heer) return;
  const z = beute(ai, R[0]); ai.streifEnde = time + (z ? 90 : 0); if (!z) return;
  for (const u of R) ai.streif.add(u.id); ai.do({ c: 'amove', ids: R.map((u) => u.id), x: z.x, z: z.z });
}
/** Siedler, die er sieht, möglichst weit weg von Türmen und Stadtzentrum; sonst ein bekannter Betrieb, bei dem welche sein könnten */
function beute(ai, von) {
  const s = ai.s, K = ai.blick.bauten(), F = K.filter((b) => b.type === 'towncenter' || b.type === 'tower' || b.def.gang), weg = (o) => F.reduce((d, b) => Math.min(d, Mh.hypot(b.x - o.x, b.z - o.z)), 99); let best = null, bw = 1e9;
  for (const u of s.units) { if (u.type !== 'settler' || !s.foe(ai.id, u.owner) || !ai.blick.sieht(u.x, u.z) || s.closed(ai.id, u.x, u.z)) continue; const d = weg(u); if (d < 9) continue; const w = Mh.hypot(u.x - von.x, u.z - von.z) - Math.min(d, 30) * 2; if (w < bw || (w === bw && u.id < best.id)) { bw = w; best = u; } }
  if (best) return best; const L = K.filter((b) => (b.def.jobs || b.def.gather) && weg(b) > 9 && !s.closed(ai.id, b.x, b.z)); return L.sort((a, b) => Mh.hypot(a.x - von.x, a.z - von.z) - Mh.hypot(b.x - von.x, b.z - von.z) || a.id - b.id)[0] || null;
}
