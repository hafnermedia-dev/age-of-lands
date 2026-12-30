// Skelette in Metern, Blick nach +z, rechte Hand bei -x. Von den Modellierwerkzeugen und vom Spiel gemeinsam genutzt.
const seg = (n, p, x, y, z) => [n, p, x, y, z];
const side = (s, k) => [seg('schl' + k, 'brust', s * 0.03, 1.43, 0), seg('arm' + k, 'schl' + k, s * 0.185, 1.42, -0.015), seg('unter' + k, 'arm' + k, s * 0.368, 1.202, -0.015), seg('hand' + k, 'unter' + k, s * 0.532, 1.007, -0.005), seg('finger' + k, 'hand' + k, s * 0.588, 0.94, 0.0), seg('bein' + k, 'huefte', s * 0.095, 0.93, 0), seg('schien' + k, 'bein' + k, s * 0.105, 0.5, 0.012), seg('fuss' + k, 'schien' + k, s * 0.11, 0.085, -0.012), seg('zehe' + k, 'fuss' + k, s * 0.115, 0.025, 0.105)];
/** Mensch, 1,78 m, Arme 40° abgespreizt */
export const MENSCH = [seg('wurzel', null, 0, 0, 0), seg('huefte', 'wurzel', 0, 0.95, 0), seg('ruecken', 'huefte', 0, 1.08, -0.005), seg('brust', 'ruecken', 0, 1.24, -0.01), seg('hals', 'brust', 0, 1.47, -0.02), seg('kopf', 'hals', 0, 1.56, 0), ...side(-1, 'R'), ...side(1, 'L'), seg('dingR', 'wurzel', 0, 0, 0), seg('dingL', 'wurzel', 0, 0, 0), seg('schoss', 'huefte', 0, 1.0, -0.12)];
/** Vierbeiner nach Maß: Rücken, Hals, Kopf, Kiefer, Ohren, Schweif und vier dreigliedrige Beine */
export function vierbeiner(m) {
  const b = [seg('wurzel', null, 0, 0, 0), seg('rumpf', 'wurzel', 0, m.ruecken, 0), seg('becken', 'rumpf', 0, m.ruecken, m.hinten), seg('brust', 'rumpf', 0, m.ruecken, m.vorn), seg('hals', 'brust', ...m.hals), seg('hals2', 'hals', ...m.hals2), seg('kopf', 'hals2', ...m.kopf), seg('kiefer', 'kopf', ...m.kiefer), seg('schweif', 'becken', ...m.schweif), seg('schweif2', 'schweif', ...m.schweif2)];
  for (const [k, s] of [['R', -1], ['L', 1]]) { const v = m.vbein, h = m.hbein; ['vo', 'vu', 'vf', 'vh'].forEach((n, i) => b.push(seg(n + k, i ? ['vo', 'vu', 'vf'][i - 1] + k : 'brust', s * v[i][0], v[i][1], v[i][2]))); ['ho', 'hu', 'hf', 'hh'].forEach((n, i) => b.push(seg(n + k, i ? ['ho', 'hu', 'hf'][i - 1] + k : 'becken', s * h[i][0], h[i][1], h[i][2]))); }
  return b;
}
// Gelenke: Schulter/Hüfte, Ellbogen/Knie, Vorderfußwurzel/Sprunggelenk, Fessel
export const PFERD = vierbeiner({ ruecken: 1.38, vorn: 0.42, hinten: -0.5, hals: [0, 1.42, 0.62], hals2: [0, 1.72, 0.9], kopf: [0, 1.98, 1.08], kiefer: [0, 1.84, 1.18], schweif: [0, 1.42, -0.82], schweif2: [0, 1.08, -0.98], vbein: [[0.15, 1.12, 0.5], [0.15, 0.86, 0.4], [0.14, 0.47, 0.44], [0.14, 0.13, 0.42]], hbein: [[0.16, 1.18, -0.56], [0.17, 0.88, -0.44], [0.15, 0.55, -0.74], [0.15, 0.14, -0.66]] });
export const HIRSCH = vierbeiner({ ruecken: 0.92, vorn: 0.28, hinten: -0.34, hals: [0, 1, 0.42], hals2: [0, 1.22, 0.56], kopf: [0, 1.42, 0.66], kiefer: [0, 1.36, 0.74], schweif: [0, 0.98, -0.56], schweif2: [0, 0.9, -0.63], vbein: [[0.09, 0.78, 0.34], [0.09, 0.6, 0.26], [0.08, 0.33, 0.3], [0.08, 0.09, 0.29]], hbein: [[0.1, 0.82, -0.38], [0.1, 0.62, -0.28], [0.09, 0.4, -0.52], [0.09, 0.1, -0.46]] });
export const WOLF = vierbeiner({ ruecken: 0.68, vorn: 0.26, hinten: -0.32, hals: [0, 0.72, 0.38], hals2: [0, 0.8, 0.48], kopf: [0, 0.86, 0.58], kiefer: [0, 0.81, 0.66], schweif: [0, 0.7, -0.5], schweif2: [0, 0.5, -0.66], vbein: [[0.09, 0.56, 0.32], [0.09, 0.42, 0.24], [0.08, 0.2, 0.28], [0.08, 0.05, 0.28]], hbein: [[0.09, 0.58, -0.36], [0.1, 0.42, -0.27], [0.08, 0.24, -0.47], [0.08, 0.05, -0.4]] });
/** Reiter: Mensch und Pferd in einem Skelett; Namen des Reiters beginnen mit r_ */
export const REITER = [...PFERD, ...MENSCH.map(([n, p, x, y, z]) => seg('r_' + n, p ? 'r_' + p : 'brust', x, y, z))];
export const GESCHUETZ = [seg('wurzel', null, 0, 0, 0), seg('lafette', 'wurzel', 0, 0.53, 0.14), seg('rohr', 'lafette', 0, 0.8, 0.07), seg('radR', 'lafette', -0.6, 0.53, 0.14), seg('radL', 'lafette', 0.6, 0.53, 0.14)];
export const WAGEN = [...PFERD.map(([n, p, x, y, z]) => seg(n, p, x, y, z + (p || n !== 'wurzel' ? 1.35 : 0))), seg('kasten', 'wurzel', 0, 0.6, -0.8), seg('radVR', 'kasten', -0.68, 0.44, -0.2), seg('radVL', 'kasten', 0.68, 0.44, -0.2), seg('radHR', 'kasten', -0.68, 0.53, -1.35), seg('radHL', 'kasten', 0.68, 0.53, -1.35)];
export const SKELETT = { mensch: MENSCH, reiter: REITER, pferd: PFERD, hirsch: HIRSCH, wolf: WOLF, geschuetz: GESCHUETZ, wagen: WAGEN };
export const index = (sk) => Object.fromEntries(sk.map((b, i) => [b[0], i]));
/** Meter in Spieleinheiten */
export const MASS = 0.7;
/** Siedler tragen ihr Werkzeug an eigenen Knochen; unbenutztes wird auf Größe 0 gesetzt */
export const SIEDLER = [...MENSCH, ...['axt', 'hacke', 'hammer', 'korb', 'gewehr', 'sense', 'beutel', 'kanne', 'garbe', 'saege', 'schaufel', 'zange'].map((n) => [n, 'wurzel', 0, 0, 0])];
export const SK = { settler: SIEDLER, buerger: SIEDLER, hussar: REITER, dragoon: REITER, deer: HIRSCH, wolf: WOLF, falconet: GESCHUETZ, mortar: GESCHUETZ, wagon: WAGEN }, skelett = (typ) => SK[typ] || MENSCH;
