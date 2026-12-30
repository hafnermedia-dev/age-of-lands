// Einstellungen für Hauptmenü und Pause: Klang, Bild, Größe der Anzeige, Tastenübersicht.
import { sprache } from '../sprache/sprache.js';
import { ICON } from './icons.js';
import { auswahl } from '../sprache/sprache.js';
import { app } from '../net/netz.js';
const KEY = 'age-of-lands:anzeige';
export const anzeige = { gfx: 'auto', groesse: 'auto', modus: app() ? 'fenstervoll' : 'fenster', aufl: 'auto', fenster: 'auto', schatten: 'auto', kanten: 'auto', ao: 'auto', leuchten: 'auto', pflanzen: 'auto', fps: '0', zaehler: '0', drehen: '1', zoomen: '1', neigen: '0', rand: '1', aufstieg: '1', blickfeld: '36' };
const WERTE = { modus: ['voll', 'fenstervoll', 'fenster'], schatten: ['auto', '0', '1', '2', '3', '4'], kanten: ['auto', 'aus', 'fxaa', 'msaa'], ao: ['auto', '0', '1'], leuchten: ['auto', '0', '1'], pflanzen: ['auto', '0', '1', '2', '3'], fps: ['0', '30', '60', '90', '120', '144'], zaehler: ['0', '1'], drehen: ['0.5', '0.75', '1', '1.5', '2'], zoomen: ['0.5', '0.75', '1', '1.5', '2'], neigen: ['0', '1'], rand: ['0', '1'], aufstieg: ['0', '1'], blickfeld: ['28', '36', '45', '55'] };
const AUFL = [[1024, 576], [1280, 720], [1280, 800], [1366, 768], [1600, 900], [1920, 1080], [1920, 1200], [2560, 1440], [2560, 1600], [3440, 1440], [3840, 2160]];
try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; if (['auto', '0', '1', '2', '3'].includes(String(s.gfx))) anzeige.gfx = String(s.gfx); if (['auto', '0.85', '1', '1.15', '1.3', '1.5'].includes(String(s.groesse))) anzeige.groesse = String(s.groesse);
  for (const k in WERTE) if (WERTE[k].includes(String(s[k]))) anzeige[k] = String(s[k]); for (const k of ['aufl', 'fenster']) if (s[k] === 'auto' || /^\d{3,4}x\d{3,4}$/.test(s[k])) anzeige[k] = s[k]; } catch { /* Speicher gesperrt */ }
const merke = () => { try { localStorage.setItem(KEY, JSON.stringify(anzeige)); } catch { /* gilt bis zum Neuladen */ } };
/** Maßstab der Oberfläche: große Bildschirme bekommen von selbst größere Tafeln */
export function massstab() { const a = anzeige.groesse, z = a === 'auto' ? Math.max(1, Math.min(2, Math.floor(Math.min(innerHeight / 1000, innerWidth / 1700) * 20) / 20)) : +a; const ui = document.getElementById('ui'); ui.style.zoom = z; return z; }
export const lupe = () => parseFloat(document.getElementById('ui').style.zoom) || 1;
const regler = (k, icon, name, v) => `<label class="regler"><span class="bild">${ICON[icon]}</span><span>${name}</span><input type="range" min="0" max="1" step="0.05" value="${v}" data-laut="${k}" style="--v:${v}" aria-label="${name}"><output class="num">${Math.round(v * 100)} %</output></label>`;
const wahl = (k, icon, name, L, v) => `<label class="regler"><span class="bild">${ICON[icon]}</span><span>${name}</span><select data-ein="${k}">${L.map(([a, b]) => `<option value="${a}" ${String(a) === String(v) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
export const TEMPO = [[0.75, 'Langsam'], [1, 'Normal'], [1.5, 'Schnell'], [2, 'Sehr schnell']];
// ---------- Bildschirm und Grafik ----------
const schirm = () => app()?.schirm?.() || { b: Math.round(screen.width * devicePixelRatio), h: Math.round(screen.height * devicePixelRatio) };
const schluessel = () => (app() && anzeige.modus === 'fenster' ? 'fenster' : 'aufl'); // im Fenster bestimmt die Auflösung die Fenstergröße, sonst die Feinheit der gerechneten Welt
function aufloesungen() {
  const s = schirm(), k = schluessel(), L = AUFL.filter(([b, h]) => b <= s.b && h <= s.h && !(b === s.b && h === s.h)).map(([b, h]) => [`${b}x${h}`, `${b} × ${h}`]); if (k === 'aufl') L.push([`${s.b}x${s.h}`, `${s.b} × ${s.h} (Bildschirm)`]);
  if (anzeige[k] !== 'auto' && !L.some(([a]) => a === anzeige[k])) L.push([anzeige[k], anzeige[k].replace('x', ' × ')]); return [['auto', 'Automatisch'], ...L.reverse()];
}
const HINWEIS = { voll: 'Füllt den ganzen Bildschirm. Alt + Eingabe wechselt jederzeit.', fenstervoll: 'Größtmögliches Fenster, die Taskleiste bleibt sichtbar.', fenster: 'Die Auflösung bestimmt die Größe des Fensters.' };
const grafik = () => { const A = [['auto', 'Nach Grafikstufe']], S = [[3, 'Ultra'], [2, 'Hoch'], [1, 'Mittel'], [0, 'Niedrig']], an = [...A, [1, 'An'], [0, 'Aus']], w = anzeige; return `<section class="paper blatt breit" id="grafik"><h3>Bildschirm und Grafik</h3><div class="doppelt"><div>
${wahl('modus', 'grafik', 'Anzeige', [['voll', 'Vollbild'], ...(app() ? [['fenstervoll', 'Fenster-Vollbild']] : []), ['fenster', 'Fenster']], w.modus)}${wahl(schluessel(), 'inspektor', 'Auflösung', aufloesungen(), w[schluessel()])}<p>${app() || w.modus === 'voll' ? HINWEIS[w.modus] : 'Die Auflösung bestimmt, wie fein die Welt gerechnet wird.'}</p>
${wahl('fps', 'tempo', 'Bildrate', [[0, 'Unbegrenzt'], ...[144, 120, 90, 60, 30].map((v) => [v, `Höchstens ${v}`])], w.fps)}${wahl('zaehler', 'inspektor', 'Bildrate anzeigen', [[1, 'An'], [0, 'Aus']], w.zaehler)}</div><div>
${wahl('gfx', 'grafik', 'Grafikstufe', [['auto', 'Automatisch'], ...S], w.gfx)}${wahl('schatten', 'natur', 'Schatten', [...A, [4, 'Ultra'], [3, 'Hoch'], [2, 'Mittel'], [1, 'Niedrig'], [0, 'Aus']], w.schatten)}${wahl('kanten', 'grafik', 'Kantenglättung', [...A, ['msaa', 'MSAA 4x'], ['fxaa', 'FXAA'], ['aus', 'Aus']], w.kanten)}${wahl('ao', 'grafik', 'Raumschatten', an, w.ao)}${wahl('leuchten', 'grafik', 'Leuchteffekte', an, w.leuchten)}${wahl('pflanzen', 'natur', 'Gras und Wald', [...A, ...S], w.pflanzen)}</div></div></section>`; };
/** Überträgt die Einstellungen auf eine Welt */
export function aufView(v) { const a = anzeige, z = schluessel() === 'aufl' && a.aufl !== 'auto' ? +a.aufl.split('x')[1] : 0; v.fein = { grenze: +a.fps, schatten: a.schatten, kanten: a.kanten, ao: a.ao, leuchten: a.leuchten, pflanzen: a.pflanzen, zeilen: z }; v.quality(a.gfx === 'auto' ? 'auto' : +a.gfx); aufKamera(v); }
const aufKamera = (v) => { if (!v?.k) return; v.k.gier = +anzeige.drehen; v.k.eifer = +anzeige.zoomen; v.k.fovNorm = v.look.tfov = +anzeige.blickfeld; };
const GANG = [['0.5', 'Sehr langsam'], ['0.75', 'Langsam'], ['1', 'Normal'], ['1.5', 'Schnell'], ['2', 'Sehr schnell']];
const kamera = () => `<section class="paper blatt"><h3>Kamera</h3>${wahl('drehen', 'tempo', 'Drehen und Neigen', GANG, anzeige.drehen)}${wahl('zoomen', 'inspektor', 'Zoomen', GANG, anzeige.zoomen)}${wahl('neigen', 'inspektor', 'Maus senkrecht', [['0', 'Normal'], ['1', 'Umgekehrt']], anzeige.neigen)}${wahl('rand', 'grafik', 'Am Bildrand schieben', [['1', 'An'], ['0', 'Aus']], anzeige.rand)}${wahl('aufstieg', 'grafik', 'Kamerafahrt beim Aufstieg', [['1', 'An'], ['0', 'Aus']], anzeige.aufstieg)}${wahl('blickfeld', 'grafik', 'Blickfeld', [['28', 'Eng'], ['36', 'Normal'], ['45', 'Weit'], ['55', 'Sehr weit']], anzeige.blickfeld)}</section>`;
/** Fenster oder Vollbild; im Browser geht Vollbild nur direkt nach einem Klick */
export function aufFenster() {
  const [b, h] = anzeige.fenster === 'auto' ? [0, 0] : anzeige.fenster.split('x').map(Number); if (app()) return app().anzeige({ modus: anzeige.modus, b, h });
  if (anzeige.modus === 'voll') document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen();
}
/** Bildrate: gibt false zurück, wenn dieses Bild wegen der Obergrenze ausfallen soll */
let soll = 0, bilder = 0, seit = 0;
export function bildDran(now) {
  const f = +anzeige.fps; if (f) { if (now < soll - 1) return false; soll = Math.max(soll + 1000 / f, now); }
  let e = document.getElementById('fps'); if (anzeige.zaehler !== '1') { e?.remove(); return true; } if (!e) { e = document.createElement('div'); e.id = 'fps'; e.translate = false; document.body.append(e); seit = now; bilder = 0; } bilder++; if (now - seit > 500) { e.textContent = `${Math.round((bilder * 1000) / (now - seit))} FPS`; seit = now; bilder = 0; } return true;
}
export const html = ({ sound, music, tempo }) => `<div class="einst"><section class="paper blatt"><h3>Klang</h3>${regler('musik', 'musik', 'Musik', music.vol)}${regler('sfx', 'gefecht', 'Geräusche', sound.vol)}${regler('amb', 'natur', 'Umgebung', sound.set.amb)}${regler('voice', 'stimmen', 'Stimmen', sound.set.voice)}</section>
<section class="paper blatt"><h3>Bild und Spiel</h3><label class="regler"><span class="bild">${ICON.stimmen}</span><span>Sprache</span>${auswahl()}</label>${wahl('groesse', 'inspektor', 'Größe der Tafeln', [['auto', 'Automatisch'], [0.85, 'Klein'], [1, 'Normal'], [1.15, 'Größer'], [1.3, 'Groß'], [1.5, 'Sehr groß']], anzeige.groesse)}${tempo != null ? wahl('tempo', 'tempo', 'Spieltempo', TEMPO.some(([v]) => v === tempo) ? TEMPO : [...TEMPO, [tempo, `${tempo.toLocaleString(sprache())}×`]], tempo) : ''}</section>${kamera()}${grafik()}</div>`;
export const TASTEN = [['Linke Maustaste', 'Auswählen; ziehen für mehrere; Doppelklick für alle gleichen'], ['Rechte Maustaste', 'Bewegen, sammeln, angreifen; mit Umschalt anreihen'], ['W, A, S, D, Pfeile, Bildrand', 'Kamera verschieben'], ['Umschalt; Strg oder Alt', 'Dabei schneller; langsamer'], ['Q, E', 'Kamera nach links oder rechts drehen'], ['Mausrad', 'Zoomen zur Maus hin'], ['Mausradtaste ziehen', 'Drehen und neigen; mit Umschalt verschieben'], ['Bild auf, Bild ab', 'Kamera neigen'], ['F', 'Auswahl in die Mitte nehmen und verfolgen'], ['Leertaste', 'Zum letzten Ereignis springen'], ['Pos1', 'Gewohnte Ansicht'], ['F1–F4, mit Strg', 'Kameraplatz aufrufen, merken'], ['F7, F8, F9', 'Bauwerkzeuge, Baumenü, Statistik'], ['F10, F11', 'Kinokamera, Oberfläche ausblenden'], ['Strg + 1–9, dann 1–9', 'Gruppe zuweisen, abrufen'], ['Punkt, Rücktaste, M', 'Untätiger Siedler, Stadtzentrum, ganze Armee'], ['Tabulator, Komma, N', 'Lieferungen, Mitspieler, Alarm'], ['R beim Bauen', 'Gebäude drehen'], ['P', 'Pause'], ['T, Umschalt + T', 'Mehrspieler: Chat mit allen, Bündnis-Chat'], ['R bis O, G bis L, Y bis B', 'Befehle im Feld rechts unten'], ['Entf, Esc', 'Entlassen oder abreißen, zurück']];
export const tasten = () => `<div class="paper blatt keys">${TASTEN.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('')}</div>`;
let beobachter = null; const gemeldet = (m) => { if (beobachter) beobachter(m); else { anzeige.modus = m; merke(); } }; app()?.beiAnzeige?.(gemeldet);
if (!app()) globalThis.document?.addEventListener('fullscreenchange', () => gemeldet(document.fullscreenElement ? 'voll' : 'fenster'));
export function binde(el, { sound, music, view, setTempo }) {
  el.addEventListener('input', (e) => { const k = e.target.dataset?.laut; if (!k) return; const v = +e.target.value; e.target.parentElement.querySelector('output').textContent = `${Math.round(v * 100)} %`; if (k === 'musik') music.setVol(v); else if (k === 'sfx') sound.setVol(v); else sound.setLevel(k, v); });
  el.addEventListener('change', (e) => { const k = e.target.dataset?.ein, v = e.target.value; if (!k) return; if (k === 'tempo') return setTempo(+v); anzeige[k] = v; merke(); if (k === 'groesse') return massstab(); if (k === 'fps' && view()?.fein) view().fein.grenze = +v; if (['fps', 'zaehler', 'neigen', 'rand', 'aufstieg'].includes(k)) return; if (['drehen', 'zoomen', 'blickfeld'].includes(k)) return aufKamera(view()); if (['modus', 'fenster'].includes(k)) aufFenster(); if (k !== 'fenster') aufView(view()); if (k === 'modus') neu('modus'); });
  // Tastatur oder Esc können den Modus auch von außen wechseln
  const neu = (k) => { const g = el.querySelector('#grafik'); if (!g) return; g.outerHTML = grafik(); if (k) el.querySelector(`[data-ein=${k}]`)?.focus({ preventScroll: true }); };
  beobachter = (m) => { const war = anzeige.modus; anzeige.modus = m; merke(); if (war !== m && el.isConnected) neu(); };
}
