import test from 'node:test';
import assert from 'node:assert/strict';
import { finde, warte } from '../server/link.mjs';
test('Linkadresse: alte und neue Form, nicht die von Cloudflare selbst', () => {
  assert.equal(finde('INF |  https://a-b-c.trycloudflare.com   |'), 'https://a-b-c.trycloudflare.com'); assert.equal(finde('| https://a-b.z1.trycloudflare.com |'), 'https://a-b.z1.trycloudflare.com');
  assert.equal(finde('Post "https://api.trycloudflare.com/tunnel": timeout'), ''); assert.equal(finde('https://a-b.trycloudflare.com.boese.de'), '');
});
test('Der Link gilt erst, wenn DNS und Abruf klappen', async () => {
  let n = 0, p = 0; assert.equal(await warte('https://x.trycloudflare.com', { takt: 1, dns: async () => (++n > 3 ? '1.2.3.4' : ''), probe: async () => ++p > 1 }), true); assert.equal(n, 5); assert.equal(p, 2);
  assert.equal(await warte('https://x.trycloudflare.com', { takt: 1, frist: 20, dns: async () => '', probe: async () => true }), false); assert.equal(await warte('https://x.trycloudflare.com', { gilt: () => false }), false);
});
