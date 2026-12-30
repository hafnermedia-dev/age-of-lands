// Übersetzt fertige deutsche Texte anhand der Tabelle texte.txt (Spalten: Deutsch|Englisch|Spanisch|Italienisch|Russisch).
// {} steht für einen beliebigen Einschub, {#} für eine Zahl, {2} im Ziel für den zweiten Einschub. Einschübe werden ihrerseits übersetzt: „Erforscht: Stahläxte“ braucht keinen eigenen Eintrag.
export const SPRACHEN = [['de', 'Deutsch'], ['en', 'English'], ['es', 'Español'], ['it', 'Italiano'], ['ru', 'Русский']];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), BUCHST = /\p{L}{2}/u;
/** Zielsatz zerlegt in Text und Nummern der Einschübe; {2} erlaubt eine andere Reihenfolge */
const ziel = (s) => { let i = 0; return s.split(/(\{\d*\})/).map((x) => (/^\{\d*\}$/.test(x) ? +x.slice(1, -1) || ++i : x)); };
export const lies = (text) => text.split(/\r?\n/).filter(Boolean).map((z) => z.split('|'));
export function uebersetzer(zeilen, sprache) {
  const n = SPRACHEN.findIndex(([k]) => k === sprache); if (n < 1) return (t) => t;
  const fest = new Map(), muster = [], merk = new Map(), fehlt = new Set();
  for (const z of zeilen) {
    if (!z[0].includes('{')) { fest.set(z[0], z[n]); continue; }
    const teile = z[0].split(/\{#?\}/), art = z[0].match(/\{#?\}/g), kern = teile.reduce((a, b) => (b.length > a.length ? b : a), ''); let r = '^' + esc(teile[0]); art.forEach((a, i) => { r += (a === '{#}' ? '([\\d.,/-]+)' : i === art.length - 1 && !teile[i + 1] ? '(.*)' : '(.*?)') + esc(teile[i + 1]); });
    muster.push({ r: new RegExp(r + '$', 's'), kern, ziel: ziel(z[n]), l: teile.join('').length });
  }
  muster.sort((a, b) => b.l - a.l);
  /** null: nichts gefunden */
  function suche(t, tief) {
    const f = fest.get(t); if (f !== undefined) return f; if (!BUCHST.test(t)) return zahl(t);
    for (const m of muster) { if (!t.includes(m.kern)) continue; const g = m.r.exec(t); if (g) return m.ziel.map((s) => (typeof s === 'number' ? innen(g[s], tief + 1) : s)).join(''); }
    if (tief < 6) { // Aufzählungen und zusammengesetzte Sätze stückweise
      const s = t.split(/(\. |, |: |; |\n| \(|\)| · | – |(?<=[\p{L}%])\.$)/u); if (s.length > 1) { let da = false; const x = s.map((p, i) => { if (i % 2 || !BUCHST.test(p)) return p; let q = suche(p, 9); if (q === null && s[i + 1]?.[0] === '.') q = suche(p + '.', 9)?.replace(/\.$/, '') ?? null; if (q !== null) da = true; // die Tabelle führt ganze Sätze mit Punkt
        return q ?? p; }); if (da) return x.join(''); }
      const v = t.match(/^([\d.,+−×%/ -]+ ?)(.+)$/s), q = v && suche(v[2], 9); if (q != null && v) return v[1] + q;
    }
    return null;
  }
  const zahl = (t) => (/^\d{1,3}(\.\d{3})+$/.test(t) ? (+t.replace(/\./g, '')).toLocaleString(sprache) : t);
  const innen = (t, tief) => { const [, a, k, b] = t.match(/^(\s*)(.*?)(\s*)$/s); return k ? a + (tief > 5 ? k : suche(k, tief) ?? k) + b : t; };
  const t = (text) => {
    if (!text || !/[\p{L}\d]/u.test(text)) return text; const da = merk.get(text); if (da !== undefined) return da;
    const [, a, k, b] = text.match(/^(\s*)(.*?)(\s*)$/s), kern = k.replace(/\s+/g, ' '), r = suche(kern, 0); if (r === null) fehlt.add(kern); const x = r === null ? text : a + r + b; if (merk.size > 4000) merk.clear(); merk.set(text, x); return x;
  };
  t.fehlt = fehlt; return t;
}
