// Sprachwahl. Das Spiel schreibt überall Deutsch; ein Beobachter ersetzt die Texte der Oberfläche, bevor der Browser zeichnet.
// So bleibt die Simulation in allen Sprachen gleich, und im Mehrspieler liest jeder in seiner eigenen.
import { SPRACHEN, lies, uebersetzer } from './uebersetzer.js';
const KEY = 'age-of-lands:sprache', ATTR = ['aria-label', 'placeholder', 'title', 'alt'], RUHE = '[translate=no],.liste,textarea,script,style';
let jetzt = 'de', t = (x) => x, zeilen = null, wache = null; const urtext = new WeakMap(); // Knoten → { was: { von, zu } }
export const sprache = () => jetzt;
const flagge = (k) => `/ui/flaggen/${k}.svg`;
const vorwahl = () => { try { const s = localStorage.getItem(KEY); if (SPRACHEN.some(([k]) => k === s)) return s; } catch { /* Speicher gesperrt */ } for (const l of navigator.languages || []) { const k = l.slice(0, 2).toLowerCase(); if (SPRACHEN.some(([s]) => s === k)) return k; } return 'en'; };
function stelle(k, was, wert, setze) {
  if (!wert) return; let e = urtext.get(k); if (!e) urtext.set(k, (e = {})); const a = e[was], von = a && a.zu === wert ? a.von : wert, zu = t(von); e[was] = { von, zu }; if (zu !== wert) setze(zu);
}
const text = (k) => stelle(k, '#', k.nodeValue, (v) => (k.nodeValue = v)), attribut = (e, a) => stelle(e, a, e.getAttribute(a), (v) => e.setAttribute(a, v));
function baum(k) {
  if (k.nodeType === 3) return text(k); if (k.nodeType !== 1 || k.matches(RUHE)) return; for (const a of ATTR) if (k.hasAttribute(a)) attribut(k, a); for (const c of k.childNodes) baum(c);
}
const frei = (k) => !(k.nodeType === 1 ? k : k.parentElement)?.closest(RUHE);
function gesehen(L) {
  for (const m of L) if (m.type === 'childList') { for (const k of m.addedNodes) if (k.isConnected && frei(k)) baum(k); } else if (frei(m.target)) m.type === 'characterData' ? text(m.target) : attribut(m.target, m.attributeName);
  wache.takeRecords(); // eigene Änderungen
}
export async function setze(k, merken = true) {
  if (!SPRACHEN.some(([s]) => s === k)) return; if (merken) try { localStorage.setItem(KEY, k); } catch { /* gilt bis zum Neuladen */ }
  if (k !== 'de') zeilen ||= lies((await import('./texte.txt?raw')).default).slice(1); jetzt = k; t = uebersetzer(zeilen || [], k); document.documentElement.lang = k; const ui = document.getElementById('ui'); wache ||= new MutationObserver(gesehen); wache.disconnect(); baum(ui);
  if (k !== 'de') wache.observe(ui, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  for (const s of document.querySelectorAll('select[data-sprache]')) { s.value = k; s.previousElementSibling.src = flagge(k); }
}
/** Ein einzelner Text in der gewählten Sprache, etwa für die Suche */
export const uebersetze = (x) => t(x);
export const fehlt = () => [...(t.fehlt || [])];
/** Auswahlliste mit Flaggen; reagiert überall von selbst */
export const auswahl = () => `<span class="sprachwahl" translate="no"><img src="${flagge(jetzt)}" alt=""><select data-sprache aria-label="Sprache / Language">${SPRACHEN.map(([k, n]) => `<option value="${k}" data-bild="${flagge(k)}" lang="${k}" ${k === jetzt ? 'selected' : ''}>${n}</option>`).join('')}</select></span>`;
addEventListener('change', (e) => { if (e.target.matches?.('select[data-sprache]')) setze(e.target.value); });
export const starte = () => setze(vorwahl(), false).catch(() => {});
