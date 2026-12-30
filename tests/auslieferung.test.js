import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { suche } from '../server/dienst.mjs';

// Das Windows-Programm und der Mitspiel-Server liefern nur bekannte Dateiarten aus. Fehlt eine, bleibt das Spiel beim Laden stehen, obwohl es im Browser läuft.
const WURZEL = fileURLToPath(new URL('..', import.meta.url));
for (const ordner of ['public', 'dist']) test(`Jede Spieldatei aus ${ordner} wird ausgeliefert`, { skip: !existsSync(path.join(WURZEL, ordner)) && 'nicht gebaut' }, () => {
  const w = path.join(WURZEL, ordner), alle = readdirSync(w, { recursive: true }).filter((f) => statSync(path.join(w, f)).isFile()); assert.ok(alle.length > 50);
  assert.deepEqual(alle.filter((f) => !suche(w, '/' + f.replaceAll('\\', '/'))), []);
});
test('Veröffentlicht wird erst nach der Startprobe des Programms', () => {
  const y = readFileSync(path.join(WURZEL, '.github/workflows/' + readdirSync(path.join(WURZEL, '.github/workflows'))[0]), 'utf8'), probe = y.indexOf('tools/startprobe.mjs');
  assert.ok(probe > y.indexOf('electron-builder') && probe < y.indexOf('gh release create'));
});
