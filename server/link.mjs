// Cloudflare-Link: Adresse aus den Meldungen von cloudflared lesen und abwarten, bis sie wirklich erreichbar ist.
// Neue Links stehen bei Cloudflare teils erst nach Minuten im DNS (github.com/cloudflare/cloudflared/issues/1835).
import { Resolver, resolve4 } from 'node:dns/promises';
import https from 'node:https';
/** Auch die Form name.z1.trycloudflare.com; api. gehört Cloudflare selbst */
export const finde = (t) => t.match(/https:\/\/(?!api\.)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.trycloudflare\.com(?![a-z0-9.-])/)?.[0] || '';
const holeJson = (url) => new Promise((ok, nein) => { https.get(url, { headers: { accept: 'application/dns-json' }, timeout: 5000 }, (r) => { let s = ''; r.on('data', (d) => (s += d)); r.on('end', () => { try { ok(JSON.parse(s)); } catch (e) { nein(e); } }); }).on('error', nein).on('timeout', function () { this.destroy(new Error('Zeit')); }); });
/** Fragt Cloudflares zuständigen DNS-Server. Ein normaler würde sich „gibt es nicht“ merken und den Link für alle weiter verzögern. */
export async function nachschlagen(name) {
  try { const zone = /\.z\d+\.trycloudflare\.com$/.test(name) ? 'dell' : 'kevin', r = new Resolver({ timeout: 3000, tries: 1 }); r.setServers(await resolve4(`${zone}.ns.cloudflare.com`)); return (await r.resolve4(name))[0] || ''; }
  catch (e) { if (e.code === 'ENOTFOUND' || e.code === 'ENODATA') return ''; } // sonst: direkter Weg gesperrt, dann über HTTPS
  try { return (await holeJson(`https://dns.google/resolve?name=${name}&type=A`)).Answer?.find((a) => a.type === 1)?.data || ''; } catch { return ''; }
}
/** Ruft das Spiel über den Link ab, ohne den DNS-Speicher dieses Rechners zu berühren */
export const antwortet = (name, ip) => new Promise((ok) => { https.get({ host: ip, servername: name, path: '/', headers: { host: name }, timeout: 8000 }, (r) => { r.resume(); ok(r.statusCode === 200); }).on('error', () => ok(false)).on('timeout', function () { this.destroy(); ok(false); }); });
/** true, sobald der Link geht; false nach Ablauf der Frist oder wenn gilt() nicht mehr zutrifft */
export async function warte(link, { gilt = () => true, melde = () => {}, frist = 20 * 60e3, takt = 5000, dns = nachschlagen, probe = antwortet } = {}) {
  const name = new URL(link).hostname, t0 = Date.now(); let minute = 0;
  while (gilt() && Date.now() - t0 < frist) {
    const ip = await dns(name); if (ip && (await probe(name, ip))) return gilt(); const m = Math.floor((Date.now() - t0) / 60e3); if (m > minute) melde((minute = m)); await new Promise((r) => setTimeout(r, takt));
  }
  return false;
}
