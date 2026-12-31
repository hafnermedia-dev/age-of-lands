// Optionen: freie Tastenbelegung, getrennte Seiten und Sichtweite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as THREE from 'three';
registerHooks({ load(url, c, weiter) { if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }; const r = weiter(url, c); if (url.includes('/src/') && r.source) r.source = String(r.source).replaceAll('import.meta.env', '({ BASE_URL: "/" })'); return r; } });
globalThis.addEventListener ??= () => {}; globalThis.fetch = () => new Promise(() => {}); /* die Ansicht lädt beim Einbinden Modelle, hier gibt es keinen Server */ const lager = new Map([['age-of-lands:tasten', '{"KeyW":"KeyS"}'], ['age-of-lands:anzeige', '{"sichtweite":"9"}']]); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => lager.get(k) ?? null, setItem: (k, v) => lager.set(k, v) } });
const T = await import('../src/ui/tasten.js'), ein = await import('../src/ui/einstellungen.js'), { Game } = await import('../src/ui/game.js'), { View } = await import('../src/render/view.js'), { Kamera } = await import('../src/render/kamera.js');
const { lies, uebersetzer } = await import('../src/sprache/uebersetzer.js');
const alle = [...T.AKTIONEN.flatMap(([, L]) => L.map(([c]) => c)), ...T.FELD];

test('Ein beschädigter Eintrag mit doppelter Taste gilt nicht', () => { assert.equal(T.geaendert(), false); assert.equal(ein.anzeige.sichtweite, '1'); assert.equal(new Set(alle).size, alle.length); });
test('Neue Taste löst die Aktion aus, die alte ist frei', () => {
  T.standard(); assert.deepEqual(T.belege('KeyF', 'Numpad5'), { tausch: null }); assert.equal(T.taste('Numpad5'), 'KeyF'); assert.equal(T.taste('KeyF'), ''); assert.equal(T.name('KeyF'), 'Num 5'); assert.deepEqual(JSON.parse(lager.get('age-of-lands:tasten')), { KeyF: 'Numpad5' });
});
test('Vergebene Tasten tauschen, jede Aktion behält genau eine Taste', () => {
  T.standard(); assert.deepEqual(T.belege('KeyP', 'KeyW'), { tausch: 'KeyW' }); assert.equal(T.taste('KeyW'), 'KeyP'); assert.equal(T.taste('KeyP'), 'KeyW');
  const wahl = [...alle, 'Numpad1', 'NumpadAdd', 'Insert', 'End', 'IntlBackslash']; for (let i = 0; i < 400; i++) T.belege(alle[(i * 7) % alle.length], wahl[(i * 13 + 5) % wahl.length]);
  const erreicht = wahl.map(T.taste).filter((c) => alle.includes(c)); assert.equal(erreicht.length, alle.length); assert.equal(new Set(erreicht).size, alle.length); T.standard(); assert.ok(alle.every((c) => T.taste(c) === c));
});
test('Feste Tasten bleiben fest', () => { for (const c of ['Escape', 'Enter', 'Digit3', 'F1', 'F5', 'F12', 'ArrowUp', 'ShiftLeft', 'MetaLeft', '']) assert.equal(T.belege('KeyF', c), null, c); assert.equal(T.geaendert(), false); });
test('Das Spiel folgt der Belegung', () => {
  T.standard(); T.belege('KeyF', 'KeyB'); T.belege('KeyW', 'Numpad8'); const L = [], g = { keys: new Set(), el: {}, kino: {}, folge: () => L.push('folge'), runCmd: (i) => L.push(i) }, druck = (code) => Game.prototype.key.call(g, { code, target: { matches: () => false }, preventDefault() {} });
  druck('KeyB'); druck('KeyF'); druck('Numpad8'); druck('KeyW'); assert.deepEqual(L, ['folge', 14]); assert.ok(g.keys.has('KeyW')); assert.equal(g.keys.has(''), false); T.standard();
});
test('Vier getrennte Seiten; Sichtweite steht bei der Grafik', () => {
  assert.deepEqual(Object.values(ein.OPTIONEN).map(([n]) => n), ['Grafik', 'Sound', 'Tastenbelegung', 'Spiel und Kamera']); const sound = { vol: 0.5, set: { amb: 0.5, voice: 0.5 } }, s = ein.OPTIONEN.sound[1]({ sound, music: { vol: 1 } }), t = ein.OPTIONEN.tasten[1]({});
  assert.equal(s.match(/data-laut/g).length, 4); assert.ok(!/data-ein|data-taste/.test(s)); assert.equal(t.match(/data-taste=/g).length, alle.length); assert.ok(!/data-ein|data-laut/.test(t));
});
test('Sichtweite ändert Abstand, Dunst und Fernebene; Nebelwetter bleibt dicht', () => {
  const N = 160, neu = (s, weite = [2.6, 90]) => { const k = new Kamera({ boden: () => 1, N, weite }), v = Object.create(View.prototype); Object.assign(v, { k, look: k.look, weit: weite[1], fern: 1, scene: { fog: {} } }); v.sichtweite(s); k.zoom(1000); v.dunst(); return v; };
  const [a, b, c, d] = [0.7, 1, 1.4, 1.9].map((s) => neu(s)); assert.deepEqual([a, b, c, d].map((v) => Math.round(v.look.tdist)), [63, 90, 126, 171]); for (const v of [a, b, c, d]) { v.look.dist = 27; v.dunst(); }
  assert.deepEqual([b.scene.fog.near, b.scene.fog.far, b.fernebene], [62, 230, 400]); assert.ok(a.scene.fog.far < 170 && a.fernebene < 180 && a.fernebene > a.scene.fog.far); assert.ok(d.scene.fog.near > 110 && d.fernebene > d.scene.fog.far); d.dunst(1); b.dunst(1); assert.ok(Math.abs(d.scene.fog.far - b.scene.fog.far) < 1e-9);
  assert.equal(neu(1.9, [2.2, 170]).k.weite[1], 230); d.look.tdist = 171; d.sichtweite(0.7); assert.equal(Math.round(d.look.tdist), 63);
});
test('Die Himmelskuppel liegt auch bei geringer Sichtweite vor der Fernebene', async () => {
  const { Kuppel } = await import('../src/render/kuppel.js'), k = new Kuppel(new THREE.Scene()); assert.ok(k.m.geometry.parameters.radius < 74, 'dichtester Nebel endet bei 74');
});
test('Alle Texte der Optionen sind übersetzt', () => {
  const Z = lies(readFileSync(new URL('../src/sprache/texte.txt', import.meta.url), 'utf8')).slice(1), sound = { vol: 0.5, set: { amb: 0.5, voice: 0.5 } }; globalThis.screen ??= { width: 1920, height: 1080 }; globalThis.devicePixelRatio ??= 1;
  const L = new Set(['Drückt die neue Taste. Esc bricht ab.', 'Nichts geändert.', 'Diese Taste ist fest vergeben. Drückt eine andere.', 'Getauscht mit: Befehl 3', 'Gespeichert.', 'Alle Tasten stehen wieder wie am Anfang.', 'Optionen', 'Grafik, Sound, Tastenbelegung', 'Speichern, Optionen, Partie verlassen.', 'Statistik (Bild auf)', 'Haus platzieren. Leertaste: drehen. Umschalt: mehrere. Rechtsklick: abbrechen.']);
  for (const [n, f] of Object.values(ein.OPTIONEN)) { L.add(n); const h = f({ sound, music: { vol: 1 }, tempo: () => 1 }).replace(/<span class="sprachwahl".*?<\/select><\/span>/s, ''); for (const m of h.matchAll(/>([^<>]+)</g)) if (/\p{L}{2}/u.test(m[1])) L.add(m[1].trim()); for (const m of h.matchAll(/aria-label="([^"]+)"/g)) L.add(m[1]); }
  assert.ok(L.size > 100, String(L.size)); for (const k of ['en', 'es', 'it', 'ru']) { const t = uebersetzer(Z, k); for (const x of L) t(x); assert.deepEqual([...t.fehlt].filter((x) => !/^(FXAA|MSAA 4x|Esc|F\d+|\d+ × \d+.*)$/.test(x)), [], k); }
  assert.equal(uebersetzer(Z, 'en')('Haus platzieren. Leertaste: drehen. Umschalt: mehrere. Rechtsklick: abbrechen.').includes('Space bar: rotate'), true);
});
