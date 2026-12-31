// Optionen für Hauptmenü und Pause, auf getrennten Seiten: Grafik, Sound, Tastenbelegung, Spiel und Kamera.
import { sprache } from '../sprache/sprache.js';
import { ICON } from './icons.js';
import { auswahl } from '../sprache/sprache.js';
import { app } from '../net/netz.js';
import * as T from './tasten.js';
const KEY = 'age-of-lands:anzeige';
export const anzeige = { gfx: 'auto', groesse: 'auto', modus: app() ? 'fenstervoll' : 'fenster', aufl: 'auto', fenster: 'auto', schatten: 'auto', kanten: 'auto', ao: 'auto', leuchten: 'auto', pflanzen: 'auto', leute: 'auto', fps: '0', zaehler: '0', drehen: '1', zoomen: '1', neigen: '0', rand: '1', aufstieg: '1', blickfeld: '36', sichtweite: '1' };
const WERTE = { modus: ['voll', 'fenstervoll', 'fenster'], schatten: ['auto', '0', '1', '2', '3', '4'], kanten: ['auto', 'aus', 'fxaa', 'msaa'], ao: ['auto', '0', '1'], leuchten: ['auto', '0', '1'], pflanzen: ['auto', '0', '1', '2', '3'], leute: ['auto', '0', '1', '2'], fps: ['0', '30', '60', '90', '120', '144'], zaehler: ['0', '1'], drehen: ['0.5', '0.75', '1', '1.5', '2'], zoomen: ['0.5', '0.75', '1', '1.5', '2'], neigen: ['0', '1'], rand: ['0', '1'], aufstieg: ['0', '1'], blickfeld: ['28', '36', '45', '55'], sichtweite: ['0.7', '1', '1.4', '1.9'] };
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
${wahl('sichtweite', 'inspektor', 'Sichtweite', [['1.9', 'Sehr weit'], ['1.4', 'Weit'], ['1', 'Normal'], ['0.7', 'Gering']], w.sichtweite)}<p>Wie weit Ihr herauszoomen könnt und wo der Dunst beginnt. Weniger Sicht entlastet die Grafikkarte.</p>
${wahl('fps', 'tempo', 'Bildrate', [[0, 'Unbegrenzt'], ...[144, 120, 90, 60, 30].map((v) => [v, `Höchstens ${v}`])], w.fps)}${wahl('zaehler', 'inspektor', 'Bildrate anzeigen', [[1, 'An'], [0, 'Aus']], w.zaehler)}</div><div>
${wahl('gfx', 'grafik', 'Grafikstufe', [['auto', 'Automatisch'], ...S], w.gfx)}${wahl('schatten', 'natur', 'Schatten', [...A, [4, 'Ultra'], [3, 'Hoch'], [2, 'Mittel'], [1, 'Niedrig'], [0, 'Aus']], w.schatten)}${wahl('kanten', 'grafik', 'Kantenglättung', [...A, ['msaa', 'MSAA 4x'], ['fxaa', 'FXAA'], ['aus', 'Aus']], w.kanten)}${wahl('ao', 'grafik', 'Raumschatten', an, w.ao)}${wahl('leuchten', 'grafik', 'Leuchteffekte', an, w.leuchten)}${wahl('pflanzen', 'natur', 'Gras und Wald', [...A, ...S], w.pflanzen)}${wahl('leute', 'pop', 'Einwohner auf den Straßen', [...A, [2, 'Viele'], [1, 'Wenige'], [0, 'Keine']], w.leute)}</div></div></section>`; };
/** Überträgt die Einstellungen auf eine Welt */
export function aufView(v) { const a = anzeige, z = schluessel() === 'aufl' && a.aufl !== 'auto' ? +a.aufl.split('x')[1] : 0; v.fein = { grenze: +a.fps, schatten: a.schatten, kanten: a.kanten, ao: a.ao, leuchten: a.leuchten, pflanzen: a.pflanzen, leute: a.leute, zeilen: z }; v.quality(a.gfx === 'auto' ? 'auto' : +a.gfx); aufKamera(v); }
const aufKamera = (v) => { if (!v?.k) return; v.k.gier = +anzeige.drehen; v.k.eifer = +anzeige.zoomen; v.k.fovNorm = v.look.tfov = +anzeige.blickfeld; v.sichtweite(+anzeige.sichtweite); };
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
const klang = ({ sound, music }) => `<section class="paper blatt breit"><h3>Lautstärke</h3>${regler('musik', 'musik', 'Musik', music.vol)}${regler('sfx', 'gefecht', 'Geräusche', sound.vol)}${regler('amb', 'natur', 'Umgebung', sound.set.amb)}${regler('voice', 'stimmen', 'Stimmen', sound.set.voice)}</section>`;
const spiel = ({ tempo }) => { const t = tempo?.(); return `<section class="paper blatt"><h3>Spiel</h3><label class="regler"><span class="bild">${ICON.stimmen}</span><span>Sprache</span>${auswahl()}</label>${wahl('groesse', 'inspektor', 'Größe der Tafeln', [['auto', 'Automatisch'], [0.85, 'Klein'], [1, 'Normal'], [1.15, 'Größer'], [1.3, 'Groß'], [1.5, 'Sehr groß']], anzeige.groesse)}${t != null ? wahl('tempo', 'tempo', 'Spieltempo', TEMPO.some(([v]) => v === t) ? TEMPO : [...TEMPO, [t, `${t.toLocaleString(sprache())}×`]], t) : ''}</section>${kamera()}`; };
/** Was fest bleibt */
export const TASTEN = [['Linke Maustaste', 'Auswählen; ziehen für mehrere; Doppelklick für alle gleichen'], ['Rechte Maustaste', 'Bewegen, sammeln, angreifen; mit Umschalt anreihen'], ['Mausrad', 'Zoomen zur Maus hin'], ['Mausradtaste ziehen', 'Drehen und neigen; mit Umschalt verschieben'], ['Pfeile, Bildrand', 'Kamera verschieben'], ['Umschalt; Strg oder Alt', 'Dabei schneller; langsamer'], ['F1–F4, mit Strg', 'Kameraplatz aufrufen, merken'], ['Strg + 1–9, dann 1–9', 'Gruppe zuweisen, abrufen'], ['Esc', 'Zurück und Menü']];
const knopf = (c, n) => `<button class="taste" data-taste="${c}" aria-label="${n}">${T.name(c)}</button>`;
const tasten = () => `<section class="paper blatt breit belegung"><header><h3>Tastenbelegung</h3><button class="mini" id="tstandard" ${T.geaendert() ? '' : 'disabled'}>Standard wiederherstellen</button></header><p id="tmeldung" aria-live="polite">Klickt auf eine Taste und drückt dann die neue. Ist sie schon vergeben, tauschen beide den Platz.</p>
<div class="doppelt">${T.AKTIONEN.map(([titel, L], i) => `<div><h4>${titel}</h4>${L.map(([c, n]) => `<div class="tz"><span>${n}</span>${knopf(c, n)}</div>`).join('')}${i ? `<h4>Befehlsfeld rechts unten</h4><div class="tfeld">${T.FELD.map((c) => knopf(c, T.aktionsname(c))).join('')}</div><p>Die erste Taste dreht beim Bauen das Gebäude.</p>` : ''}</div>`).join('')}</div></section><section class="paper blatt breit"><h3>Maus und feste Tasten</h3><div class="keys">${TASTEN.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('')}</div></section>`;
export const OPTIONEN = { grafik: ['Grafik', grafik], sound: ['Sound', klang], tasten: ['Tastenbelegung', tasten], spiel: ['Spiel und Kamera', spiel] };
let offen = 'grafik';
/** Alle Seiten mit Reitern; umwelt: { sound, music, tempo?: () => Zahl } */
export const html = (umwelt) => `<div class="optionen"><nav class="oreiter" role="tablist" aria-label="Optionen">${Object.entries(OPTIONEN).map(([k, [n]]) => `<button role="tab" data-opt="${k}" aria-selected="${k === offen}" tabindex="${k === offen ? 0 : -1}">${n}</button>`).join('')}</nav><div class="einst" role="tabpanel">${OPTIONEN[offen][1](umwelt)}</div></div>`;
let wartet = null; // bricht das Warten auf eine neue Taste ab
let beobachter = null; const gemeldet = (m) => { if (beobachter) beobachter(m); else { anzeige.modus = m; merke(); } }; app()?.beiAnzeige?.(gemeldet);
if (!app()) globalThis.document?.addEventListener('fullscreenchange', () => gemeldet(document.fullscreenElement ? 'voll' : 'fenster'));
export function binde(el, umwelt) {
  const { sound, music, view, setTempo } = umwelt, blatt = () => { wartet?.(); el.querySelector('.einst').innerHTML = OPTIONEN[offen][1](umwelt); };
  const zeige = (k) => { offen = k; for (const b of el.querySelectorAll('[data-opt]')) { const an = b.dataset.opt === k; b.setAttribute('aria-selected', an); b.tabIndex = an ? 0 : -1; if (an) b.focus({ preventScroll: true }); } blatt(); el.scrollTop = 0; const w = el.querySelector('.win'); if (w) w.scrollTop = 0; sound.play('click'); };
  const melde = (t) => { el.querySelector('#tmeldung').textContent = t; };
  /** Der nächste Tastendruck belegt die Aktion neu, Esc oder ein Klick bricht ab */
  const warte = (b) => {
    wartet?.(); const c = b.dataset.taste, ab = new AbortController(); b.classList.add('wartet'); b.textContent = '…'; melde('Drückt die neue Taste. Esc bricht ab.');
    wartet = () => { wartet = null; ab.abort(); b.classList.remove('wartet'); b.textContent = T.name(c); };
    addEventListener('keydown', (e) => {
      if (!b.isConnected) return wartet?.(); e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') { wartet(); return melde('Nichts geändert.'); } if (T.fest(e.code)) return melde('Diese Taste ist fest vergeben. Drückt eine andere.');
      const q = T.belege(c, e.code); blatt(); melde(q.tausch ? `Getauscht mit: ${T.aktionsname(q.tausch)}` : 'Gespeichert.'); el.querySelector(`[data-taste=${c}]`).focus({ preventScroll: true }); sound.play('click');
    }, { capture: true, signal: ab.signal }); addEventListener('pointerdown', (e) => { if (!b.contains(e.target)) wartet?.(); }, { capture: true, signal: ab.signal }); addEventListener('blur', () => wartet?.(), { signal: ab.signal });
  };
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-opt],[data-taste],#tstandard'); if (!b) return; if (b.dataset.opt) return zeige(b.dataset.opt); if (b.dataset.taste) return warte(b); T.standard(); blatt(); melde('Alle Tasten stehen wieder wie am Anfang.'); el.querySelector('[data-taste]').focus({ preventScroll: true }); });
  el.addEventListener('keydown', (e) => { if (!e.target.dataset?.opt || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); const L = Object.keys(OPTIONEN); zeige(L[(L.indexOf(offen) + (e.key === 'ArrowRight' ? 1 : -1) + L.length) % L.length]); });
  el.addEventListener('input', (e) => { const k = e.target.dataset?.laut; if (!k) return; const v = +e.target.value; e.target.parentElement.querySelector('output').textContent = `${Math.round(v * 100)} %`; if (k === 'musik') music.setVol(v); else if (k === 'sfx') sound.setVol(v); else sound.setLevel(k, v); });
  el.addEventListener('change', (e) => { const k = e.target.dataset?.ein, v = e.target.value; if (!k) return; if (k === 'tempo') return setTempo(+v); anzeige[k] = v; merke(); if (k === 'groesse') return massstab(); if (k === 'fps' && view()?.fein) view().fein.grenze = +v; if (['fps', 'zaehler', 'neigen', 'rand', 'aufstieg'].includes(k)) return; if (['drehen', 'zoomen', 'blickfeld', 'sichtweite'].includes(k)) return aufKamera(view()); if (['modus', 'fenster'].includes(k)) aufFenster(); if (k !== 'fenster') aufView(view()); if (k === 'modus') neu('modus'); });
  // Tastatur oder Esc können den Modus auch von außen wechseln
  const neu = (k) => { const g = el.querySelector('#grafik'); if (!g) return; g.outerHTML = grafik(); if (k) el.querySelector(`[data-ein=${k}]`)?.focus({ preventScroll: true }); };
  beobachter = (m) => { const war = anzeige.modus; anzeige.modus = m; merke(); if (war !== m && el.isConnected) neu(); };
}
