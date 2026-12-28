// Gemalte Symbole aus public/ui/symbole.webp (Quelle: tools/ui/symbole.mjs). Porträts kommen aus den 3D-Modellen.
import { SPALTEN, REIHEN, NAMEN } from './symbole.js';
export const UI = import.meta.env.BASE_URL + 'ui/';
const F = 112;
export const ICON = Object.fromEntries(NAMEN.map((n, i) => [n, `<svg class="sy" viewBox="0 0 ${F} ${F}" aria-hidden="true"><image href="${UI}symbole.webp" x="${-(i % SPALTEN) * F}" y="${-Math.floor(i / SPALTEN) * F}" width="${SPALTEN * F}" height="${REIHEN * F}"/></svg>`]));
/** Illustrationen aus public/ui/bild (Quelle: src/dev/bilder.js und tools/gemaelde.mjs) */
export const bild = (n) => `${UI}bild/${n}.webp`;
export const BILD = {
  modus: { supremacy: 'siedlung', deathmatch: 'schlacht', treaty: 'wald', empire: 'wagenzug', tycoon: 'markt', hill: 'festung', regicide: 'regent', independence: 'weite', diplomacy: 'buendnis', sandbox: 'kaiserstadt' },
  mission: { k1: 'kueste', k2: 'wagenzug', k3: 'festung', k4: 'kanonen', h1: 'schlacht', h2: 'reiter', h3: 'nacht', u1: 'siedlung', u2: 'wald', u3: 'schlacht', u4: 'kanonen', u5: 'reiter' },
  spielart: { creative: 'siedlung', survival: 'winter', god: 'katastrophe', civsim: 'weite', battle: 'schlacht', creator: 'kueste', city: 'kaiserstadt', economy: 'markt', aivai: 'reiter', spectator: 'triumph', disaster: 'untergang', eternal: 'kanonen', scenario: 'buendnis' },
  zeit: ['kueste', 'markt', 'festung', 'industrie', 'kaiserstadt'],
};
/** Mauszeiger; der Name dahinter gilt, falls das Bild nicht geladen ist */
export const ZEIGER = { wahl: `url(${UI}zeiger_wahl.webp) 3 2, pointer`, angriff: `url(${UI}zeiger_angriff.webp) 2 2, crosshair`, ziel: `url(${UI}zeiger_ziel.webp) 20 20, crosshair` };
