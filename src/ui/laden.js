// Ladebildschirm mit Gemälde und Ratschlag. Die Windrose dreht per transform und läuft weiter, während gerechnet wird.
import { ICON, UI, BILD, bild } from './icons.js';
import { SCENARIOS } from '../sim/scenarios.js';
import { SUBMODES } from '../sim/sandbox.js';
import { MODES } from '../sim/modes.js';
import { MONO } from '../sim/data.js';
import { name as tname } from './tasten.js';
const rat = () => ['Pikeniere halten Reiterei auf, Plänkler brechen schwere Infanterie, Reiterei überrennt Geschütze.', 'Mit Strg und einer Ziffer merkt Ihr Euch eine Gruppe. Die Ziffer allein ruft sie zurück.', `Ab der Festungszeit läuten ${MONO.need} Handelsposten in Eurer Hand das Handelsmonopol ein.`, `Läutet mit ${tname('KeyN')} die Alarmglocke, dann suchen alle Siedler Schutz.`, 'Der Kundschafter birgt Schätze, sobald ihre Wächter besiegt sind.', 'Haltet beim Befehl die Umschalttaste gedrückt, um weitere Befehle anzureihen.', 'Einquartierte Infanterie verstärkt den Beschuss aus Wachtürmen.', 'Der Markt kauft und verkauft. Mit jedem Handel ändert sich der Kurs.', `Mit gedrückter Mausradtaste dreht und neigt Ihr die Kamera, ${tname('KeyF')} verfolgt die Auswahl.`];
// Alle Flächen und Gemälde einmal laden und behalten, damit später nichts nachploppt
const vorrat = []; let bereit = null;
export const bilder = () => (bereit ??= Promise.all([...[500, 700, 800].map((w) => document.fonts.load(`${w} 16px 'Alegreya Sans'`).catch(() => {})), document.fonts.load("400 20px 'IM Fell English SC'").catch(() => {}), ...['nussbaum', 'pergament', 'leder', 'prunk', 'leiste', 'fach', 'knopf_rot', 'knopf_holz', 'tafel', 'zierleiste', 'medaillon', 'siegel', 'risskante', 'medaille_gold', 'medaille_silber', 'medaille_bronze', 'symbole', 'titel', ...['albion', 'nordmark', 'sahran'].flatMap((v) => ['banner_' + v, 'wappen_' + v])].map((n) => `${UI}${n}.webp`), ...new Set([...Object.values(BILD).flatMap((o) => Object.values(o)), 'weite', 'triumph', 'untergang'].map(bild))].map((src) => { if (src?.then) return src; const i = new Image(); i.src = src; vorrat.push(i); return i.decode().catch(() => {}); })));
export function schirm(ui, was) {
  const R = rat(), sc = was?.scenario || was?.sim?.opts?.scenario, o = was?.opts || was?.sim?.opts, sub = o?.rules?.sub, b = sc ? BILD.mission[sc] : sub ? BILD.spielart[sub] : o ? BILD.modus[o.mode || 'supremacy'] : 'weite', t = sc ? SCENARIOS[sc].name.replace(/^\d\. /, '') : sub ? SUBMODES[sub]?.name : o ? MODES[o.mode || 'supremacy']?.name : '';
  ui.innerHTML = `<div id="load" class="on" role="status"><img class="hinten" src="${bild(b || 'weite')}" alt=""><div class="unten">${t ? `<h2>${t}</h2>` : `<img class="logo" src="${UI}titel.webp" alt="Age of Lands">`}<div class="lauf"><i></i></div><p id="ladetext">Die Karten werden ausgerollt …</p><p class="rat">${o || sc ? R[Math.floor(Math.random() * R.length)] : ''}</p></div><div class="rose" aria-hidden="true">${ICON.fortsetzen}</div></div>`;
  const el = ui.firstChild, img = el.querySelector('.hinten'); const da = Promise.race([img.decode?.().catch(() => {}) ?? 0, new Promise((r) => setTimeout(r, 900))]);
  /** Text und Fortschritt setzen, dann dem Browser zwei Bilder Zeit zum Zeichnen geben */
  const stand = async (k, text) => { el.style.setProperty('--k', k); if (text) el.querySelector('#ladetext').textContent = text; await da; await new Promise((r) => { const t = setTimeout(r, document.hidden ? 20 : 400); if (!document.hidden) requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 30); }); }); }; // verdeckte Fenster zeichnen nicht, sollen aber weiterladen
  return stand;
}
