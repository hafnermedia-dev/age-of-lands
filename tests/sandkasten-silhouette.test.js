// Im Sandkasten gehört die Silhouette dem Bauen, solange kein Sandkasten-Werkzeug gewählt ist.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
// Die Oberfläche erwartet Werte, die sonst Vite einsetzt
registerHooks({ load(url, c, weiter) { if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }; const r = weiter(url, c); if (url.includes('/src/') && r.source) r.source = String(r.source).replaceAll('import.meta.env', '({ BASE_URL: "/" })'); return r; } });
globalThis.addEventListener ??= () => {};
const { SandboxUI } = await import('../src/ui/sandbox.js');
const { Game } = await import('../src/ui/game.js');

const bild = (tool, over = true) => {
  const ghost = { visible: true }, orte = [], view = { ghost, ground: () => ({ x: 20, z: 30 }), brush() {}, moveGhost: (x, z) => orte.push([x, z]), walls: { ghost() {} } }, stumm = () => {};
  SandboxUI.prototype.frame.call({ g: { mouse: { x: 1, y: 1, over }, map: { redraw: stumm } }, tool, view, sim: { tick: 0, sb: { loose: true }, canPlace: () => true }, camera: stumm, radius: () => 0, shots: [{ tick: 0 }], ot: 9, dt: 9 }, 0.016); return { ghost, orte };
};
test('Ohne Sandkasten-Werkzeug bleibt die Silhouette beim Bauen sichtbar', () => { assert.equal(bild(null).ghost.visible, true); assert.equal(bild(null, false).ghost.visible, true); });
test('Mit Sandkasten-Werkzeug erscheint sie nur, solange die Maus über der Karte ist', () => { assert.equal(bild({ t: 'sculpt' }).ghost.visible, true); assert.equal(bild({ t: 'sculpt' }, false).ghost.visible, false); });
test('Wer ein Gebäude zum Bauen wählt, legt das Sandkasten-Werkzeug weg', () => {
  const L = [], g = { view: { walls: { ghost() {} }, reich: { strasse() {} }, setGhost: (t) => L.push(t), canvas: { style: {} } }, sig: {}, hint() {}, bauHinweis: () => '', me: 0, sim: { get() {} } }; g.sb = { tool: { t: 'place', type: 'tower' }, setTool(t) { this.tool = t; Game.prototype.setMode.call(g, null); } };
  Game.prototype.setMode.call(g, { t: 'build', type: 'house' }); assert.equal(g.sb.tool, null); assert.equal(g.mode.type, 'house'); assert.equal(L.at(-1), 'house');
});
