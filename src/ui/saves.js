// Spielstände im Speicher des Browsers: drei Plätze und eine automatische Sicherung.
import { sprache } from '../sprache/sprache.js';
import { snapshot, VERSION } from '../sim/save.js';
import { AGES, CIVS } from '../sim/data.js';
import { MODES } from '../sim/modes.js';
import { SCENARIOS } from '../sim/scenarios.js';
import { SUBMODES } from '../sim/sandbox.js';
import { BILD, bild } from './icons.js';

const KEY = (k) => 'age-of-lands:' + k;
export const SLOTS = ['1', '2', '3'];
export function write(slot, sim, extra) {
  try { localStorage.setItem(KEY(slot), JSON.stringify({ at: Date.now(), extra, sim: snapshot(sim) })); return true; } catch (e) { console.warn('Speichern fehlgeschlagen', e); return false; }
}
export function read(slot) { try { const d = JSON.parse(localStorage.getItem(KEY(slot))); return d?.sim?.v >= 1 && d.sim.v <= VERSION ? d : null; } catch { return null; } }
/** Erfolge in Missionen und Übungen: { id: { medal, value } } */
export function progress() { try { return JSON.parse(localStorage.getItem(KEY('erfolge'))) || {}; } catch { return {}; } }
export function record(id, over, high) {
  const p = progress(), o = p[id], v = over.value, best = o?.value != null && v != null ? (high ? Math.max(o.value, v) : Math.min(o.value, v)) : v ?? o?.value, rank = ['none', 'bronze', 'silver', 'gold'], medal = rank[Math.max(rank.indexOf(o?.medal), rank.indexOf(over.medal))];
  const fresh = v != null && o?.value !== best; p[id] = { value: best, medal }; try { localStorage.setItem(KEY('erfolge'), JSON.stringify(p)); } catch { /* Speicher gesperrt */ } return { best, fresh };
}
export function settings(v) { try { if (v) localStorage.setItem(KEY('optionen'), JSON.stringify(v)); return JSON.parse(localStorage.getItem(KEY('optionen'))) || {}; } catch { return {}; } }
export function drop(slot) { try { localStorage.removeItem(KEY(slot)); } catch { /* Speicher gesperrt */ } }
export function info(slot) {
  const d = read(slot); if (!d) return null; const s = d.sim, t = Math.floor(s.tick / 20);
  return { slot, at: d.at, bild: s.sb ? BILD.spielart[s.sb.sub] || 'weite' : s.opts.scenario ? BILD.mission[s.opts.scenario] : BILD.zeit[s.players[0].age], title: s.sb ? `Sandbox: ${SUBMODES[s.sb.sub]?.name}` : s.opts.scenario ? SCENARIOS[s.opts.scenario].name : `${CIVS[s.opts.civs[0]].name}, ${MODES[s.opts.mode || 'supremacy'].name}, ${AGES[s.players[0].age].name}`, sub: `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')} gespielt, Karte ${s.opts.seed}, ${new Date(d.at).toLocaleString(sprache(), { dateStyle: 'short', timeStyle: 'short' })}` };
}
/** Liste der Plätze als HTML. save: leere Plätze sind wählbar */
export function list(save) {
  return `<div class="slots">${(save ? SLOTS : ['auto', 'sandbox', ...SLOTS]).map((k) => { const i = info(k), n = k === 'auto' ? 'Automatische Sicherung' : k === 'sandbox' ? 'Sandbox, letzte Sicherung' : `Platz ${k}`; return `<button class="slot paper ${i ? '' : 'leer'}" data-slot="${k}" ${!i && !save ? 'disabled' : ''}><img src="${bild(i?.bild || 'weite')}" alt=""><b>${n}</b>${i ? `<span>${i.title}</span><small>${i.sub}</small>` : '<span>Leer</span>'}</button>`; }).join('')}</div>`;
}
