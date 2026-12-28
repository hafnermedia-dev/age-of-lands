// Weltenbibliothek der Sandbox (IndexedDB), Dateien und Vorlagen.
import { restore } from '../sim/save.js';

const open = () => new Promise((ok, no) => { const r = indexedDB.open('age-of-lands', 1); r.onupgradeneeded = () => r.result.createObjectStore('welten', { keyPath: 'name' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function run(mode, f) { const db = await open(); try { return await new Promise((ok, no) => { const t = db.transaction('welten', mode), r = f(t.objectStore('welten')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } }
/** w = { name, at, sub, thumb, sim, extra } */
export const put = (w) => run('readwrite', (s) => s.put(w));
export const get = (name) => run('readonly', (s) => s.get(name));
export const drop = (name) => run('readwrite', (s) => s.delete(name));
export async function list() { const l = []; await run('readonly', (s) => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; const { name, at, sub, thumb, tick } = c.value; l.push({ name, at, sub, thumb, tick }); c.continue(); }; return null; }); return l.sort((a, b) => b.at - a.at); }

export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Fremde Dateien: alle Zeichen entfernen, die in der Oberfläche als HTML gelten könnten */
export function scrub(v) {
  if (typeof v === 'string') return v.replace(/[<>"'`&]/g, ''); if (Array.isArray(v)) return v.map(scrub);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => /^[\w?.-]+$/.test(k) && k !== '__proto__').map(([k, q]) => [k, scrub(q)])); return v;
}
export function download(name, data) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.href = u; a.download = `${name.replace(/[^\wäöüÄÖÜß -]/g, '') || 'welt'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
/** Fragt nach einer Datei. Ergebnis: { map } oder { world: { sim, extra } } */
export const pick = () => new Promise((ok, no) => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { ok(parse(await i.files[0].text())); } catch (e) { no(e); } }; i.oncancel = () => ok(null); i.click(); });
export function parse(text) {
  if (text.length > 12e6) throw new Error('Die Datei ist zu groß.'); let d; try { d = JSON.parse(text); } catch { throw new Error('Das ist keine gültige Weltdatei.'); }
  if (d?.typ === 'age-of-lands-karte') { const { chars, ...m } = d; return { map: { ...m, h: String(m.h), g: String(m.g), d: String(m.d) } }; }
  if (d?.typ !== 'age-of-lands-welt' || !d.sim?.sb) throw new Error('Das ist keine Welt aus Age of Lands.');
  const sim = scrub(d.sim), l = Array.isArray(d.extra?.cam) ? d.extra.cam.map(Number) : null; try { restore(sim); } catch { throw new Error('Die Weltdatei ist beschädigt.'); }
  return { world: { sim, extra: { cam: l?.length === 4 && l.every(Number.isFinite) ? l : undefined } } };
}
const KEY = 'age-of-lands:sandbox';
/** Eigene Vorlagen für Armeen und Regeln */
export function presets(v) { try { if (v) localStorage.setItem(KEY + '-vorlagen', JSON.stringify(v)); return { armeen: {}, regeln: {}, ...JSON.parse(localStorage.getItem(KEY + '-vorlagen')) }; } catch { return { armeen: {}, regeln: {} }; } }
