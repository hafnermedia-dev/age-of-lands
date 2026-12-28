// Selbst gehosteter Raum wie im Windows-Programm: Schlüssel, Fassung, Startpunkte, Bündnis-Chat, Ende mit dem Gastgeber
import test from 'node:test';
import assert from 'node:assert/strict';
import { dienst } from '../server/dienst.mjs';
import { einstellen } from '../server/raeume.mjs';
const warte = (ms) => new Promise((r) => setTimeout(r, ms)), bis = async (f, was) => { const e = Date.now() + 6000; while (!f()) { if (Date.now() > e) assert.fail('Zeit abgelaufen: ' + was); await warte(10); } };
const offen = []; let s, u; test.before(async () => { einstellen({ fassung: '1.2.3', heim: true }); s = dienst({ schluessel: 'geheim' }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); u = `ws://127.0.0.1:${s.address().port}/netz`; }); test.after(() => { for (const w of offen) w.close(); s.close(); });
function wer(q, hallo) { const w = new WebSocket(u + q); offen.push(w); const o = { w, m: [], sende: (x) => w.send(JSON.stringify(x)), get raum() { return o.m.findLast((x) => x.t === 'raum'); }, fehler: () => o.m.filter((x) => x.t === 'fehler').map((x) => x.text) }; w.onopen = () => o.sende({ t: 'hallo', fassung: '1.2.3', ...hallo }); w.onmessage = (e) => o.m.push(JSON.parse(e.data)); w.onclose = () => (o.zu = true); w.onerror = () => {}; return o; }
test('Gastgeber und Freunde in einem Raum mit fünfstelligem Code', async () => {
  const fremd = wer('?k=falsch', { neu: true }); await bis(() => fremd.zu, 'falscher Schlüssel'); assert.equal(fremd.m.length, 0);
  const a = wer('?k=geheim', { neu: true, name: 'Anna' }); await bis(() => a.raum, 'Raum'); const c = a.raum.code; assert.match(c, /^[A-HJ-NP-Z2-9]{5}$/);
  const alt = wer('?k=geheim&gast', { raum: c, fassung: '1.0.0' }); await bis(() => alt.fehler().length, 'alte Fassung'); assert.match(alt.fehler()[0], /1\.0\.0.*1\.2\.3/); const frech = wer('?k=geheim&gast', { neu: true }); await bis(() => frech.zu, 'Gast eröffnet nichts');
  const b = wer('?k=geheim&gast', { raum: c.toLowerCase(), name: 'Ben' }), d = wer('?k=geheim&gast', { raum: c, name: 'Cem' }); await bis(() => a.raum.plaetze.filter((p) => p.art === 'mensch').length === 3 && b.raum && d.raum, 'alle da');
  const P = () => a.raum.plaetze; assert.equal(new Set(P().slice(0, 3).map((p) => p.farbe)).size, 3); assert.equal(P()[3].farbe, null);
  a.sende({ t: 'ich', ort: 2 }); await bis(() => b.raum.plaetze[0].ort === 2, 'Startpunkt sichtbar'); b.sende({ t: 'ich', ort: 2 }); await bis(() => b.fehler().length, 'doppelt gewählt'); assert.equal(P()[1].ort, null); b.sende({ t: 'ich', ort: 0 }); await bis(() => P()[1].ort === 0, 'anderer Punkt');
  b.sende({ t: 'regeln', r: { land: 'wald' } }); a.sende({ t: 'regeln', r: { land: 'steppe', unwetter: true, siedler: 10 } }); await bis(() => d.raum.r.land === 'steppe', 'Regeln'); assert.ok(d.raum.r.unwetter);
  a.sende({ t: 'platz', i: 3, art: 'ki', ort: 2 }); await bis(() => a.fehler().length, 'KI auf belegtem Punkt'); a.sende({ t: 'los' }); await bis(() => [a, b, d].every((x) => x.m.some((y) => y.t === 'start')), 'Start'); const o = a.m.find((x) => x.t === 'start').opts; assert.deepEqual(o, d.m.find((x) => x.t === 'start').opts); assert.deepEqual(o.rules.orte.slice(0, 2), [2, 0]); assert.equal(o.rules.siedler, 10); assert.ok(o.rules.diplo);
  a.sende({ t: 'chat', text: 'nur Ben', bund: [1] }); a.sende({ t: 'chat', text: 'alle' }); await bis(() => d.m.some((x) => x.text === 'alle'), 'Chat'); assert.ok(b.m.some((x) => x.text === 'nur Ben' && x.bund) && a.m.some((x) => x.text === 'nur Ben')); assert.ok(!d.m.some((x) => x.text === 'nur Ben'), 'Dritte lesen nicht mit');
  a.sende({ t: 'gehen' }); await bis(() => b.zu && d.zu, 'Ende'); assert.match(b.fehler().at(-1), /Gastgeber hat den Raum geschlossen/);
});
