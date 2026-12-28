// Hintergrundarbeiter: berechnet die Klangbibliothek, das Wichtigste zuerst.
import { SOUNDS, LOOPS, variant, bed } from './foley.js';

const FIRST = ['ui_wood', 'ui_hover', 'ui_paper', 'ui_deny', 'ui_brass', 'chop', 'pick', 'hammer', 'rustle', 'musket', 'cannon', 'boom', 'clash', 'step_grass', 'step_dirt', 'hoof', 'bird'], voice = (n) => /^v_.*_(sel|go|work)$/.test(n), late = (n) => n.startsWith('v_') || n === 'cheer' || n === 'yell';
const send = (name, l, loop) => postMessage({ name, l, loop }, l.map((d) => d.buffer)), all = (n) => send(n, Array.from({ length: SOUNDS[n][0] }, (_, i) => variant(n, i)));
FIRST.forEach(all); for (const n of ['wind', 'leaves', 'river', 'waves', 'crowd']) send(n, [bed(n)], true);
const early = Object.keys(SOUNDS).filter(voice); early.forEach(all); const rest = Object.keys(SOUNDS).filter((n) => !FIRST.includes(n) && !early.includes(n)); rest.filter((n) => !late(n)).forEach(all); rest.filter(late).forEach(all);
for (const n in LOOPS) if (!['wind', 'leaves', 'river', 'waves', 'crowd'].includes(n)) send(n, [bed(n)], true);
postMessage({ done: true }); close();
