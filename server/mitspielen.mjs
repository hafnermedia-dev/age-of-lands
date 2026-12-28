// Mitspiel-Server: liefert das gebaute Spiel aus, verbindet die Spieler und öffnet auf Wunsch einen Cloudflare-Link.
// Aufruf: node server/mitspielen.mjs [--port 5300] [--ohne-link] [--ohne-browser] [--ordner dist]
import { spawn } from 'node:child_process';
import { finde, warte } from './link.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dienst } from './dienst.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, hat = (n) => process.argv.includes('--' + n);
const WURZEL = path.resolve(fileURLToPath(new URL('..', import.meta.url)), arg('ordner', 'dist')), PORT = +arg('port', 5300);
let link = '';
if (!existsSync(path.join(WURZEL, 'index.html'))) { console.error('\n  Das gebaute Spiel fehlt. Bitte zuerst „npm run build“ ausführen.\n'); process.exit(1); }

const server = dienst({ wurzel: WURZEL, auskunft: () => ({ link }) });
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `\n  Anschluss ${PORT} ist belegt. Läuft der Mitspiel-Server schon in einem anderen Fenster?\n` : `\n  ${e.message}\n`); process.exit(1); });

const still = { stdio: 'ignore', windowsHide: true }, auf = (u) => { if (!hat('ohne-browser') && process.platform === 'win32') spawn('cmd', ['/c', 'start', '', u], still).on('error', () => {}); };
let tunnel, ende = false, versuch = 0;
function starteLink() {
  const orte = ['ProgramFiles(x86)', 'ProgramFiles'].map((k) => process.env[k] && path.join(process.env[k], 'cloudflared', 'cloudflared.exe')).filter((f) => f && existsSync(f)), prog = process.env.CLOUDFLARED || orte[0] || 'cloudflared';
  console.log('  Cloudflare-Link wird geöffnet …'); let letzte = '', adresse = ''; const dieser = tunnel = spawn(prog, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const lies = (d) => { letzte = (letzte + d).slice(-4000); if (adresse || !(adresse = finde(letzte))) return; versuch = 0;
    console.log('  Tunnel steht. Cloudflare schaltet die Adresse noch frei, das dauert derzeit oft einige Minuten.\n  Der Link erscheint hier, sobald er funktioniert. Einen Raum könnt Ihr schon eröffnen.');
    warte(adresse, { gilt: () => tunnel === dieser, melde: (m) => console.log(`  … noch nicht freigeschaltet (${m} Min.)`) }).then((da) => { if (tunnel !== dieser) return; if (da) { link = adresse; zeige(); } else { console.log('  Diese Adresse wurde nicht freigeschaltet. Eine neue wird geholt.'); dieser.kill(); } });
  };
  tunnel.stdout.on('data', lies); tunnel.stderr.on('data', lies);
  tunnel.on('error', () => { tunnel = null; console.log('\n  cloudflared fehlt. So holt Ihr es nach, danach diese Datei neu starten:\n\n    winget install --id Cloudflare.cloudflared\n\n  Auf diesem Rechner könnt Ihr trotzdem spielen.\n'); });
  tunnel.on('exit', () => { if (ende || !tunnel) return; tunnel = null; const war = link; link = ''; if (++versuch > 5) return console.log(`\n  Der Link ließ sich nicht öffnen. Letzte Meldung:\n${letzte.trim().split('\n').slice(-4).join('\n')}\n`); console.log(war ? '\n  Der Link ist abgerissen. Ein neuer wird geöffnet, der alte gilt nicht mehr.' : `  Noch kein Link, neuer Versuch (${versuch}) …`); setTimeout(starteLink, 3000 * versuch); });
}
function zeige() {
  const z = '═'.repeat(66); console.log(`\n  ${z}\n\n    Link für Eure Freunde:\n\n    ${link}\n\n  ${z}\n\n  Geprüft und erreichbar. Er liegt schon in der Zwischenablage.\n  Eröffnet im Spiel unter „Mehrspieler“ einen Raum und schickt den Link von dort.\n  Dieses Fenster offen lassen. Schließen beendet den Server und den Link.\n`);
  if (process.platform === 'win32' && !hat('ohne-browser')) { const c = spawn('clip', [], { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true }); c.on('error', () => {}); c.stdin.on('error', () => {}); c.stdin.end(link); }
}
const schluss = () => { ende = true; tunnel?.kill(); process.exit(0); }; for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, schluss); process.on('exit', () => tunnel?.kill());
server.listen(PORT, '127.0.0.1', () => { console.log(`\n  Age of Lands läuft auf  http://localhost:${PORT}\n`); auf(`http://localhost:${PORT}/?mehrspieler`); if (!hat('ohne-link')) starteLink(); });
