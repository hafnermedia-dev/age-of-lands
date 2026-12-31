// Tastenbelegung. Das Spiel fragt überall die gewohnten Tasten ab; taste() übersetzt die gedrückte in die gewohnte.
// Eine schon vergebene Taste tauscht den Platz mit der alten. So bleibt jede Aktion erreichbar und keine Taste ist doppelt belegt.
const KEY = 'age-of-lands:tasten';
/** Überschrift, dann gewohnte Taste und Aktion */
export const AKTIONEN = [
  ['Kamera', [['KeyW', 'Nach vorn schieben'], ['KeyS', 'Nach hinten schieben'], ['KeyA', 'Nach links schieben'], ['KeyD', 'Nach rechts schieben'], ['KeyQ', 'Nach links drehen'], ['KeyE', 'Nach rechts drehen'], ['PageUp', 'Steiler blicken'], ['PageDown', 'Flacher blicken'], ['KeyF', 'Auswahl verfolgen'], ['Space', 'Zum letzten Ereignis springen'], ['Home', 'Gewohnte Ansicht'], ['F10', 'Kinokamera'], ['F11', 'Oberfläche ausblenden']]],
  ['Siedlung', [['F8', 'Baumenü'], ['F7', 'Bauwerkzeuge'], ['F9', 'Statistik'], ['Tab', 'Lieferungen'], ['Period', 'Untätiger Siedler'], ['Backspace', 'Stadtzentrum'], ['KeyM', 'Ganze Armee'], ['KeyN', 'Alarm'], ['Delete', 'Entlassen oder abreißen'], ['Comma', 'Mitspieler'], ['KeyT', 'Chat im Mehrspieler'], ['KeyP', 'Pause']]],
];
/** Die 15 Felder rechts unten, zeilenweise */
export const FELD = ['KeyR', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'];
const ALLE = [...AKTIONEN.flatMap(([, L]) => L.map(([c]) => c)), ...FELD], KENNT = new Set(ALLE);
/** Pfeile, Zahlen, F1 bis F6, F12, Umschalt und Ähnliches haben eine feste Aufgabe im Spiel oder im Betriebssystem */
export const fest = (c) => !c || /^(Escape|Enter|NumpadEnter|Arrow.*|Digit\d|F[1-6]|F12|Shift.*|Control.*|Alt.*|Meta.*|ContextMenu|PrintScreen|CapsLock|NumLock|ScrollLock|Unidentified|Audio.*|Media.*|Launch.*|Browser.*)$/.test(c);
let platz = new Map(), zurueck = new Map(); // gewohnte → gewählte Taste und umgekehrt
function ordne(o = {}) {
  platz = new Map(ALLE.map((c) => [c, typeof o?.[c] === 'string' && !fest(o[c]) ? o[c] : c])); zurueck = new Map([...platz].map(([a, b]) => [b, a]));
  if (zurueck.size < ALLE.length) ordne(); // zwei Aktionen auf einer Taste: beschädigter Eintrag
}
try { ordne(JSON.parse(localStorage.getItem(KEY)) || {}); } catch { ordne(); }
const merke = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...platz].filter(([a, b]) => a !== b)))); } catch { /* gilt bis zum Neuladen */ } };
/** Gedrückte Taste → gewohnte Taste der Aktion; leer, wenn die Taste nichts mehr auslöst */
export const taste = (c) => zurueck.get(c) ?? (KENNT.has(c) ? '' : c);
/** Hat eine Aktion diese Taste, obwohl sie sonst anders oder gar nicht belegt wäre? */
export const verlegt = (c) => zurueck.has(c) && zurueck.get(c) !== c;
/** Legt eine Aktion auf eine Taste. Ergebnis: null, wenn die Taste fest vergeben ist, sonst { tausch: Aktion, die dafür die alte Taste bekam } */
export function belege(aktion, neu) {
  if (fest(neu) || !KENNT.has(aktion)) return null; const alt = platz.get(aktion), wer = zurueck.get(neu); if (wer === aktion) return { tausch: null };
  platz.set(aktion, neu); zurueck.delete(alt); zurueck.set(neu, aktion); if (wer) { platz.set(wer, alt); zurueck.set(alt, wer); } merke(); return { tausch: wer || null };
}
export const standard = () => { ordne(); merke(); };
export const geaendert = () => [...platz].some(([a, b]) => a !== b);
export const aktionsname = (c) => AKTIONEN.flatMap(([, L]) => L).find(([k]) => k === c)?.[1] ?? `Befehl ${FELD.indexOf(c) + 1}`;

// ---------- Beschriftung ----------
const NAMEN = { Space: 'Leertaste', Backspace: 'Rücktaste', Tab: 'Tabulator', Period: 'Punkt', Comma: 'Komma', Delete: 'Entf', Insert: 'Einfg', Home: 'Pos1', End: 'Ende', PageUp: 'Bild auf', PageDown: 'Bild ab', NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadDecimal: 'Num ,', Pause: 'Untbr', KeyY: 'Z', KeyZ: 'Y', Minus: 'ß', Equal: '´', BracketLeft: 'Ü', BracketRight: '+', Semicolon: 'Ö', Quote: 'Ä', Backquote: '^', Backslash: '#', IntlBackslash: '<', Slash: '-' };
const FESTNAME = new Set(['Space', 'Period', 'Comma']); let brett = null;
globalThis.navigator?.keyboard?.getLayoutMap?.().then((m) => (brett = m)).catch(() => {}); // Beschriftung der angeschlossenen Tastatur
/** Aufdruck einer Taste */
export function aufdruck(c) { const z = !FESTNAME.has(c) && brett?.get(c); if (z && z.trim()) return z === 'ß' ? z : z.toUpperCase(); return NAMEN[c] ?? c.replace(/^Key/, '').replace(/^Numpad/, 'Num '); }
/** Aufdruck der Taste, die eine Aktion auslöst */
export const name = (aktion) => aufdruck(platz.get(aktion) ?? aktion);
