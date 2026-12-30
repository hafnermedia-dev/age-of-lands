// Truppentransport in der Oberfläche: Passagierliste, Einschiffen, Landen und Ausschiffen.
import { UNITS } from '../sim/data.js';
import { anBord, frei, gewicht, kommen, getrennt } from '../sim/landung.js';

/** Zeile und Bildkarten zur Auswahl eines Transportschiffs. Ein Klick auf eine Karte setzt eine Einheit dieser Art ab. */
export function bordText(g, u) {
  if (!u.def.traegt || u.owner !== g.me) return ''; const n = {}, L = u.inside || [], K = kommen(g.sim, u).length; for (const q of L) (n[q.type] ||= []).push(q);
  return `<div class="stats"><span>An Bord <b class="num">${anBord(u)}/${u.def.traegt}</b></span>${K ? `<span>Unterwegs zum Schiff <b class="num">${K}</b></span>` : ''}${u.order?.t === 'landen' ? '<span><b>Landung läuft</b></span>' : u.order?.t === 'laden' ? '<span><b>Einschiffung läuft</b></span>' : ''}</div>${L.length ? `<div class="cards bord">${Object.entries(n).map(([t, a]) => `<button class="uc" data-ab="${t}" title="${UNITS[t].name}"><img src="${g.pics[t]}" alt="${UNITS[t].name}"><em>${a.length}</em><u><i style="transform:scaleX(${(a.reduce((q, v) => q + v.hp / v.maxHp, 0) / a.length).toFixed(2)})"></i></u></button>`).join('')}</div><p>Ein Klick setzt eine Einheit ab, mit Umschalt alle dieser Art.</p>` : ''}`;
}
/** Klick auf eine Karte der Passagierliste */
export function absetzen(g, t, alle) { const u = g.sim.get(g.sel[0]); if (!u?.inside) return; const L = u.inside.filter((q) => q.type === t).map((q) => q.id), nur = alle ? L : [...(u.order?.t === 'landen' && u.order.nur ? u.order.nur : []), L.find((i) => !(u.order?.nur || []).includes(i))].filter(Boolean); if (nur.length && g.cmd({ c: 'landen', ids: [u.id], nur })) g.sound.play('order'); else g.sound.play('error'); }
/** Befehle für Transportschiffe und für Leute, die übersetzen können */
export function bordBefehle(g, l, out) {
  const T = l.filter((u) => u.def.traegt);
  if (T.length) {
    const voll = T.filter((u) => u.inside?.length), why = voll.length ? '' : 'Niemand ist an Bord';
    out[0] = { icon: 'rally', name: 'An Land gehen', desc: 'Wählt eine Stelle an Land. Das Schiff fährt an den nächsten Strand, das Beiboot setzt alle ab, und sie gehen bis zum Ziel.', why, act: g.mode?.t === 'landen', fn: () => g.setMode({ t: 'landen' }) };
    out[1] = { icon: 'eject', name: 'Hier ausschiffen', desc: 'Setzt alle am nächsten Strand ab.', why, fn: () => { if (g.cmd({ c: 'landen', ids: voll.map((u) => u.id) })) g.sound.play('order'); } };
    if (T.length === l.length) out[5] = null;
  }
  const L = l.filter((u) => !u.def.see); if (!L.length) return; const S = g.sim.units.filter((u) => u.owner === g.me && u.def.traegt); if (!S.length) return;
  const ziel = S.filter((u) => frei(g.sim, u) >= Math.min(...L.map(gewicht))).sort((a, b) => Math.hypot(a.x - L[0].x, a.z - L[0].z) - Math.hypot(b.x - L[0].x, b.z - L[0].z))[0];
  out[9] = { icon: 'ship', name: 'Einschiffen', desc: 'Schickt die Auswahl zum nächsten Transportschiff mit freiem Platz. Es kommt ihr an den Strand entgegen.', why: ziel ? '' : 'Kein Transportschiff hat Platz', fn: () => { if (g.cmd({ c: 'bord', ids: L.map((u) => u.id), t: ziel.id })) { g.sound.play('order'); g.voice('go'); } else { g.sound.play('error'); g.log('Von hier führt kein Weg zu einem Strand, an dem ein Schiff ankern kann.', 1); } } };
}
/** Hinweis, wenn jemand zu Fuß übers Meer soll */
export function meerHinweis(g, x, z) { const u = g.ents().find((q) => q.kind === 'unit' && !q.def.see); if (!u || !getrennt(g.sim, u.x, u.z, x, z)) return false; g.log('Dazwischen liegt das Meer. Baut in der Werft ein Transportschiff.', 1); return true; }
