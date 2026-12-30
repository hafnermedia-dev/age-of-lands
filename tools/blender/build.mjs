// Baut alle Modelle und Texturen mit Blender. Nur was sich geändert hat, höchstens zwei Aufträge gleichzeitig.
// Aufruf: node tools/blender/build.mjs [materials|vegetation|fields|landscape|props|buildings|characters|icons|lager|betriebe|waffen|handwerk|burg|burghaus|zier|amt|schiffe|validate …] [--alles]   Blender: Umgebungsvariable BLENDER oder Standardordner
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { zstdCompressSync, constants as Z } from 'node:zlib';
import { join, resolve, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { NAMEN, posen } from './figur_posen.mjs';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), T = 'tools/blender/', MANIFEST = join(WURZEL, 'ASSET_MANIFEST.json'), voll = (p) => join(WURZEL, p);
const veg = ['fichte', 'kiefer', 'tanne', 'eiche', 'birke', 'buche', 'ahorn', 'tot'], land = ['felsen', 'holz', 'mine', 'dinge'];
const { ANLAGE } = await import('../../src/render/anlagen.js'), { FRUCHT } = await import('../../src/sim/feld.js'), { NEU, WAREN, ALTE, BURG } = await import('../../src/sim/bau.js'), lager = ['stapelplatz', 'granary'], burg = ['burgmauer', 'treppe', 'burgturm', 'burgtor', 'hochmauer', 'hochtor', 'niedermauer'], wehr = ['aussichtsturm', 'ballistenturm'], grabenteil = ['graben', 'zugbruecke'], burghaus = Object.keys(NEU).filter((n) => NEU[n].kat === 'burg' || wehr.includes(n)), betriebe = ['claypit', 'charcoal', 'brickworks', 'sandpit', 'glassworks', 'dairy', 'cheesery', 'vineyard', 'winery', 'goldsmith'], waffen = ['stud', 'bowyer', 'uniformer', 'weaponsmith', 'armorer', 'gunsmith', 'powdermill', 'gunfoundry'], zier = [...Object.keys(NEU).filter((n) => NEU[n].kat === 'zier'), 'badehaus', 'wache'], handwerk = ['hopfarm', 'cattle', 'butcher', 'smokehouse', 'tannery', 'saddler', 'hempfarm', 'ropery', 'cooper', 'papermill', 'printer'], amt = ['feuerwache'], see = Object.keys(NEU).filter((n) => NEU[n].kat === 'marine'), haus = Object.keys(NEU).filter((n) => !lager.includes(n) && !betriebe.includes(n) && !waffen.includes(n) && !handwerk.includes(n) && !burghaus.includes(n) && !zier.includes(n) && !amt.includes(n) && !see.includes(n)), alt = Object.keys(ALTE).filter((n) => !BURG[n]), grund = alt.flatMap((n) => (n === 'house' ? [0, 1, 2, 3, 4].map((e) => n + e) : n)), icon = (o, L) => L.map((n) => `public/assets/icons/${o}/${n}.webp`); // Gebäude stehen im Register des Spiels
/** gruppe, skript, argumente, braucht (Dateien, die das Ergebnis beeinflussen), ergibt */
const AUFTRAEGE = [
  { id: 'laub', gruppe: 'materials', skript: 'bake_textures.py', args: [], ergibt: ['public/assets/textures/laub.webp'] },
  { id: 'fels', gruppe: 'materials', skript: 'fels_textur.py', args: [], ergibt: ['public/assets/textures/fels_a.webp', 'public/assets/textures/fels_n.webp'] },
  ...veg.map((n) => ({ id: n, gruppe: 'vegetation', skript: 'generate_vegetation.py', args: [n], quelle: `blender/vegetation/${n}.blend`, ergibt: [`public/assets/models/vegetation/${n}.glb`] })),
  { id: 'felder', gruppe: 'fields', skript: 'generate_felder.py', args: [], quelle: 'blender/vegetation/felder.blend', ergibt: ['public/assets/models/felder/pflanzen.glb'] },
  { id: 'arbeit', gruppe: 'landscape', skript: 'generate_arbeit.py', args: [], dazu: ['generate_landscape.py'], quelle: 'blender/props/arbeit.blend', ergibt: ['public/assets/models/landschaft/arbeit.glb'] },
  ...land.map((n) => ({ id: n, gruppe: 'landscape', skript: 'generate_landscape.py', args: [n], quelle: `blender/props/${n}.blend`, ergibt: [`public/assets/models/landschaft/${n}.glb`] })),
  ...haus.map((n) => ({ id: `haus_${n}`, gruppe: 'buildings', skript: 'generate_buildings.py', args: [n], dazu: ['haus.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  { id: 'truhe', gruppe: 'props', skript: 'generate_truhe.py', args: [], quelle: 'blender/props/truhe.blend', ergibt: ['public/assets/models/landschaft/truhe.glb'] },
  { id: 'gebeine', gruppe: 'props', skript: 'generate_gebeine.py', args: [], posen: 'gebeine', quelle: 'blender/props/gebeine.blend', ergibt: ['public/assets/models/landschaft/gebeine.glb'] },
  { id: 'stapel', gruppe: 'lager', skript: 'generate_lager.py', args: ['stapel'], dazu: ['haus.py', 'waffen.py', 'vorrat.py'], quelle: 'blender/props/stapel.blend', ergibt: ['public/assets/models/landschaft/stapel.glb'] },
  ...lager.map((n) => ({ id: `lager_${n}`, gruppe: 'lager', skript: 'generate_lager.py', args: [n], dazu: ['haus.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...burg.map((n) => ({ id: `burg_${n}`, gruppe: 'burg', skript: 'generate_burg.py', args: [n], dazu: ['haus.py', 'generate_grund.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...[...burghaus, ...grabenteil].map((n) => ({ id: `burghaus_${n}`, gruppe: 'burghaus', skript: 'generate_burghaus.py', args: [n], dazu: ['haus.py', 'generate_grund.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...betriebe.map((n) => ({ id: `betrieb_${n}`, gruppe: 'betriebe', skript: 'generate_betriebe.py', args: [n], dazu: ['haus.py', 'generate_buildings.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...waffen.map((n) => ({ id: `waffen_${n}`, gruppe: 'waffen', skript: 'generate_waffen.py', args: [n], dazu: ['haus.py', 'waffen.py', 'generate_buildings.py', 'generate_betriebe.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...handwerk.map((n) => ({ id: `handwerk_${n}`, gruppe: 'handwerk', skript: 'generate_handwerk.py', args: [n], dazu: ['haus.py', 'waffen.py', 'vorrat.py', 'generate_buildings.py', 'generate_betriebe.py', 'generate_waffen.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  { id: 'stadtteile', gruppe: 'amt', skript: 'generate_amt.py', args: ['stadtteile'], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py'], quelle: 'blender/props/stadtteile.blend', ergibt: ['public/assets/models/landschaft/stadtteile.glb'] },
  ...['flotte', ...see].map((n) => ({ id: `schiffe_${n}`, gruppe: 'schiffe', skript: 'generate_schiffe.py', args: [n], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py'], quelle: n === 'flotte' ? 'blender/props/schiffe.blend' : `blender/buildings/${n}.blend`, ergibt: [n === 'flotte' ? 'public/assets/models/landschaft/schiffe.glb' : `public/assets/models/gebaeude/${n}.glb`] })),
  ...amt.map((n) => ({ id: `amt_${n}`, gruppe: 'amt', skript: 'generate_amt.py', args: [n], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...zier.map((n) => ({ id: `zier_${n}`, gruppe: 'zier', skript: 'generate_zier.py', args: [n], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...grund.map((n) => ({ id: `grund_${n}`, gruppe: 'buildings', skript: 'generate_grund.py', args: [n], dazu: ['haus.py'], quelle: `blender/buildings/${n}.blend`, ergibt: [`public/assets/models/gebaeude/${n}.glb`] })),
  ...Object.keys(NAMEN).map((n) => ({ id: `figur_${n}`, gruppe: 'characters', skript: 'generate_characters.py', args: [n], dazu: n === 'buerger' ? ['figur.py', 'einwohner.py'] : ['figur.py'], posen: n, quelle: `blender/characters/${n}.blend`, ergibt: [`public/assets/models/figuren/${n}.glb`] })),
  { id: 'bild_fruechte', gruppe: 'icons', skript: 'render_fruechte.py', args: [], dazu: ['generate_felder.py'], ergibt: icon('fruechte', Object.keys(FRUCHT)) },
  { id: 'bild_waren', gruppe: 'icons', skript: 'render_icons.py', args: ['waren'], dazu: ['haus.py', 'waffen.py', 'vorrat.py'], ergibt: icon('waren', Object.keys(WAREN)) },
  ...[0, 1, 2, 3].map((i) => haus.filter((_, k) => k % 4 === i)).map((L, i) => ({ id: `bild_haus${i + 1}`, gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...L], dazu: ['haus.py', 'generate_buildings.py'], ergibt: icon('gebaeude', L) })),
  { id: 'bild_lager', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...lager.map((n) => `${n}=${n}:1`)], dazu: ['haus.py', 'generate_lager.py'], ergibt: icon('gebaeude', lager) },
  { id: 'bild_betriebe', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...betriebe.map((n) => `${n}=${n}:1`)], dazu: ['haus.py', 'generate_buildings.py', 'generate_betriebe.py'], ergibt: icon('gebaeude', betriebe) },
  { id: 'bild_waffen', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...waffen.map((n) => `${n}=${n}:1`)], dazu: ['haus.py', 'waffen.py', 'generate_buildings.py', 'generate_betriebe.py', 'generate_waffen.py'], ergibt: icon('gebaeude', waffen) },
  { id: 'bild_handwerk', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...handwerk.map((n) => `${n}=${n}:1`)], dazu: ['haus.py', 'waffen.py', 'vorrat.py', 'generate_buildings.py', 'generate_betriebe.py', 'generate_waffen.py', 'generate_handwerk.py'], ergibt: icon('gebaeude', handwerk) },
  { id: 'bild_burg', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', 'burgmauer', 'hochmauer', 'niedermauer', 'treppe', 'burgtor', 'mauerturm=burgturm:eck', 'rundturm=burgturm:rund', 'kanonenturm=burgturm:kanone'], dazu: ['haus.py', 'generate_grund.py', 'generate_burg.py'], ergibt: icon('gebaeude', ['burgmauer', 'hochmauer', 'niedermauer', 'treppe', 'burgtor', 'mauerturm', 'rundturm', 'kanonenturm']) },
  { id: 'bild_burghaus', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...burghaus.map((n) => `${n}=${n}:${n === 'aussichtsturm' ? 1 : 2}`), ...grabenteil], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py'], ergibt: icon('gebaeude', [...burghaus, ...grabenteil]) },
  { id: 'bild_anlagen', gruppe: 'icons', skript: 'render_anlagen.py', args: Object.entries(ANLAGE).map(([n, L]) => `${n}=${L.map((q) => q.join(':')).join(',')}`), dazu: ['haus.py', 'render_icons.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py', 'generate_vegetation.py'], ergibt: icon('gebaeude', Object.keys(ANLAGE)) },
  { id: 'bild_schiffe', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...see.map((n) => `${n}=${n}:${NEU[n].age}`)], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py', 'generate_schiffe.py'], ergibt: icon('gebaeude', see) },
  { id: 'bild_amt', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...amt.map((n) => `${n}=${n}:${NEU[n].age}`)], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py', 'generate_amt.py'], ergibt: icon('gebaeude', amt) },
  { id: 'bild_zier', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...zier.filter((n) => !ANLAGE[n]).map((n) => `${n}=${n}:${NEU[n].age}`)], dazu: ['haus.py', 'generate_grund.py', 'generate_burghaus.py', 'generate_zier.py'], ergibt: icon('gebaeude', zier.filter((n) => !ANLAGE[n])) },
  { id: 'bild_wege', gruppe: 'icons', skript: 'render_wege.py', args: [], dazu: ['haus.py', 'render_icons.py'], ergibt: icon('gebaeude', ['weg0', 'weg1', 'weg2']) },
  { id: 'bild_grund', gruppe: 'icons', skript: 'render_icons.py', args: ['gebaeude', ...alt.map((n) => (n === 'house' ? 'house=house1:1v0' : n === 'towncenter' || n === 'market' ? `${n}=${n}:1` : n))], dazu: ['haus.py', 'generate_grund.py'], ergibt: icon('gebaeude', alt) },
];
const blender = () => { const ordner = 'C:/Program Files/Blender Foundation', L = [process.env.BLENDER, ...(existsSync(ordner) ? readdirSync(ordner).sort().reverse().map((d) => `${ordner}/${d}/blender.exe`) : []), '/usr/bin/blender', '/Applications/Blender.app/Contents/MacOS/Blender'].filter(Boolean), f = L.find((p) => existsSync(p)); if (!f) throw new Error('Blender nicht gefunden. Pfad in der Umgebungsvariable BLENDER angeben.'); return f; };
const lies = () => { try { return JSON.parse(readFileSync(MANIFEST, 'utf8')); } catch { return { auftraege: {} }; } };
const gemerkt = {}, bewegt = (n) => (gemerkt[n] ||= JSON.stringify({ [n]: posen(n) }));
const marke = (a) => { const h = createHash('sha256'); for (const f of ['lib.py', a.skript, ...(a.dazu || [])]) h.update(readFileSync(voll(T + f), 'utf8').replace(/\r/g, '')); if (a.posen) h.update(bewegt(a.posen)); return h.update(a.args.join(' ')).digest('hex').slice(0, 16); };

function starte(skript, args) {
  return new Promise((ok, fehler) => {
    const p = spawn(blender(), ['--background', '--factory-startup', '--python-exit-code', '1', '--python', voll(T + skript), '--', ...args], { cwd: WURZEL, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); let aus = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (aus += d));
    p.on('error', fehler); p.on('close', (c) => (c === 0 ? ok(aus) : fehler(new Error(`${skript} ${args.join(' ')} endete mit ${c}\n${aus.split('\n').slice(-25).join('\n')}`))));
  });
}
/** Blender schreibt den eigenen Pfad in die Datei. Er wird gleich lang überschrieben, danach wird gepackt. */
function saeubere(pfad) {
  let b = readFileSync(pfad); if (b.subarray(0, 7).toString('latin1') !== 'BLENDER') throw new Error(`${pfad} ist nicht ungepackt gespeichert`); let n = 0; const heim = process.env.USERPROFILE || process.env.HOME || '';
  for (const s of new Set([WURZEL, WURZEL.replaceAll('\\', '/'), heim, heim.replaceAll('\\', '/')].filter((q) => q.length > 3))) { const q = Buffer.from(s, 'utf8'), neu = Buffer.from('/' + 'x'.repeat(q.length - 1)); for (let i = b.indexOf(q); i >= 0; i = b.indexOf(q, i + q.length)) { neu.copy(b, i); n++; } }
  const name = heim.split(/[\\/]/).at(-1); if (name && name.length > 3 && b.indexOf(name) >= 0) throw new Error(`${pfad} enthält noch den Benutzernamen`);
  b = zstdCompressSync(b, { params: { [Z.ZSTD_c_compressionLevel]: 12 } }); writeFileSync(pfad, b); return n;
}
async function baue(a, m) {
  const t = Date.now(), datei = a.posen && join(tmpdir(), `aol-posen-${a.posen}-${process.pid}.json`); if (datei) writeFileSync(datei, bewegt(a.posen));
  const aus = await starte(a.skript, datei ? [...a.args, datei] : a.args).finally(() => datei && rmSync(datei, { force: true })), eintraege = aus.split(/\r?\n/).filter((z) => z.startsWith('ASSET ')).map((z) => JSON.parse(z.slice(6))); if (!eintraege.length) throw new Error(`${a.id}: Blender hat nichts gemeldet`);
  if (a.quelle) saeubere(voll(a.quelle)); for (const p of a.ergibt) if (!existsSync(voll(p))) throw new Error(`${a.id}: ${p} fehlt`);
  m.auftraege[a.id] = { gruppe: a.gruppe, skript: T + a.skript, marke: marke(a), quelle: a.quelle, dateien: a.ergibt.map((p) => ({ pfad: p, bytes: statSync(voll(p)).size })), eintraege }; schreibe(m); console.log(`  ${a.id}: fertig in ${((Date.now() - t) / 1000).toFixed(0)} s`);
}
const schreibe = (m) => writeFileSync(MANIFEST, JSON.stringify({ hinweis: 'Von tools/blender/build.mjs geschrieben, nicht von Hand ändern.', auftraege: Object.fromEntries(AUFTRAEGE.filter((a) => m.auftraege[a.id]).map((a) => [a.id, m.auftraege[a.id]])) }, null, 1) + '\n');

const arg = process.argv.slice(2), alles = arg.includes('--alles'), wahl = arg.filter((x) => !x.startsWith('--')), gruppen = new Set(AUFTRAEGE.map((a) => a.gruppe)); for (const w of wahl) if (w !== 'validate' && !gruppen.has(w)) { console.error(`Unbekannt: ${w}. Möglich: ${[...gruppen].join(', ')}, validate`); process.exit(1); }
const m = lies(); m.auftraege ||= {}; let fehler = 0;
if (!(wahl.length === 1 && wahl[0] === 'validate')) {
  const offen = AUFTRAEGE.filter((a) => (!wahl.length || wahl.includes(a.gruppe)) && (alles || m.auftraege[a.id]?.marke !== marke(a) || [...a.ergibt, a.quelle].some((p) => p && !existsSync(voll(p))))); console.log(offen.length ? `${offen.length} Aufträge: ${offen.map((a) => a.id).join(', ')}` : 'Alles auf dem neuesten Stand.');
  // Erst Materialien, weil Vorschaubilder sie zeigen; Symbole zuletzt, weil sie die Quelldateien der Gebäude öffnen; je zwei nebeneinander
  for (const L of [offen.filter((a) => a.gruppe === 'materials'), offen.filter((a) => !['materials', 'icons'].includes(a.gruppe)), offen.filter((a) => a.gruppe === 'icons')]) await Promise.all([0, 1].map(async () => { for (let a; (a = L.shift()); ) try { await baue(a, m); } catch (e) { fehler++; console.error(`  ${a.id}: FEHLER ${e.message}`); } }));
}
if (!fehler && (!wahl.length || wahl.includes('validate'))) { try { const aus = await starte('validate_assets.py', []); console.log(aus.split(/\r?\n/).filter((z) => /^(PRUEF|FEHLER)/.test(z)).join('\n')); } catch (e) { fehler++; console.error(e.message); } }
rmSync(voll(T + '__pycache__'), { recursive: true, force: true }); process.exit(fehler ? 1 : 0);
