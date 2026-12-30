// Abschnitt „Bestände je Lager“ im Blatt Lagerbestände: was wo liegt und wie viel die Karren dorthin schaffen sollen.
import { WARE } from '../sim/bau.js';
import { stufe } from '../sim/wirtschaft.js';
import { eigene, lagerVon, platzIn, liegt, kommt } from '../sim/lager.js';
import { bild, wname } from './kopf.js';
import { zahl } from './zahlen.js';

/** Lager eines Volkes mit laufender Nummer je Art, damit sich zwei Vorratsplätze unterscheiden lassen */
export function lagerListe(s, pid) {
  const n = {}, L = lagerVon(s, pid).sort((a, b) => (b.type === 'towncenter') - (a.type === 'towncenter') || a.id - b.id), viele = {}; for (const b of L) viele[b.type] = (viele[b.type] || 0) + 1;
  return L.map((b) => [b, (n[b.type] = (n[b.type] || 0) + 1), viele[b.type] > 1]);
}
const titel = (b, nr, viele) => `<span>${stufe(b).name || b.def.name}</span>${viele ? ` <b class="num">${nr}</b>` : ''}`;
/** auf: Nummer des aufgeklappten Lagers */
export function bestaende(s, p, auf) {
  if (!eigene(s)) return ''; const L = lagerListe(s, p.id); if (!L.length) return '';
  return `<h3>Bestände je Lager</h3><div class="orte">${L.map(([b, nr, viele]) => {
    const da = WARE.filter((g) => liegt(b, g) >= 1).sort((x, y) => liegt(b, y) - liegt(b, x)), offen = auf === b.id, platz = platzIn(s, b);
    const zeile = (g) => { const n = b.soll?.[g] || 0, u = kommt(s, b, g); return `<tr><td><span class="wa">${bild(g)}<span>${wname(g)}</span></span></td><td class="num">${zahl(Math.floor(liegt(b, g)))}${u ? ` <span class="plus">+${zahl(Math.floor(u))}</span>` : ''}</td><td><span class="stell"><button class="mini" data-soll="${b.id}|${g}|${Math.max(0, n - 10)}" aria-label="Vorgabe senken" ${n ? '' : 'disabled'}>−</button><b class="num">${n || '–'}</b><button class="mini" data-soll="${b.id}|${g}|${n + 10}" aria-label="Vorgabe erhöhen" ${n >= platz ? 'disabled' : ''}>+</button></span></td></tr>`; };
    return `<section class="${offen ? 'offen' : ''}"><header><button class="ware" data-lager="${b.id}" aria-expanded="${offen}">${titel(b, nr, viele)}</button><button class="mini" data-ort="${b.id}">Zeigen</button></header>${offen ? `<table><tr><th>Ware</th><th>Bestand</th><th>Soll hier liegen</th></tr>${WARE.filter((g) => liegt(b, g) >= 1 || b.soll?.[g] || (p.w.lager[g] || 0) >= 1).map(zeile).join('')}</table><p class="fein">Karren holen fehlende Waren aus dem Lager mit dem größten Überschuss auf derselben Insel.</p>` : `<div>${da.slice(0, 7).map((g) => `<span class="wa" title="${wname(g)}">${bild(g)}<b class="num">${zahl(Math.floor(liegt(b, g)))}</b></span>`).join('') || '<span class="fein">Leer</span>'}${da.length > 7 ? ` +${da.length - 7}` : ''}</div>`}</section>`;
  }).join('')}</div>`;
}
