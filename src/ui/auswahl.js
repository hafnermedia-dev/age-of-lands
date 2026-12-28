// Eigene Auswahllisten: Die <select>-Elemente bleiben und lösen weiter "change" aus, nur die aufgeklappte Liste ist selbst gezeichnet.
// Gilt durch Delegation für Menü, Pause und Sandbox. Tastatur: Pfeile, Pos1, Ende, Buchstaben, Eingabe, Escape.
let auf = null;
export const offen = () => !!auf;
export function zu() { if (!auf) return; const { sel, el } = auf; auf = null; el.remove(); sel.removeAttribute('aria-expanded'); sel.classList.remove('auf'); }
function zeige(sel) {
  zu(); const el = document.createElement('ul'), ui = document.getElementById('ui'), r = sel.getBoundingClientRect(), z = parseFloat(getComputedStyle(ui).zoom) || 1; el.className = 'liste on'; el.setAttribute('role', 'listbox');
  [...sel.options].forEach((o, i) => { const li = document.createElement('li'); li.setAttribute('role', 'option'); li.textContent = o.textContent; if (o.dataset.bild) { const b = new Image(); b.src = o.dataset.bild; b.alt = ''; li.prepend(b); } li.dataset.i = i; if (o.disabled) li.setAttribute('aria-disabled', 'true'); if (o.selected) li.setAttribute('aria-selected', 'true'); el.append(li); });
  ui.append(el); el.style.minWidth = r.width / z + 'px'; const H = innerHeight / z, W = innerWidth / z, unten = H - r.bottom / z - 10, oben = r.top / z - 10, h = Math.min(el.scrollHeight + 26, 360), hoch = unten < h && oben > unten; el.style.maxHeight = Math.min(360, hoch ? oben : unten) + 'px'; el.style.left = Math.max(6, Math.min(W - el.offsetWidth - 6, r.left / z)) + 'px'; el.style[hoch ? 'bottom' : 'top'] = (hoch ? H - r.top / z + 3 : r.bottom / z + 3) + 'px'; el.classList.toggle('hoch', hoch);
  auf = { sel, el, i: sel.selectedIndex }; sel.setAttribute('aria-expanded', 'true'); sel.classList.add('auf'); marke(sel.selectedIndex);
}
function marke(i) { if (!auf) return; const n = auf.el.children.length; auf.i = Math.max(0, Math.min(n - 1, i)); for (const c of auf.el.children) c.classList.toggle('hier', +c.dataset.i === auf.i); auf.el.children[auf.i]?.scrollIntoView({ block: 'nearest' }); }
function nimm(i) { const { sel } = auf; zu(); if (i === sel.selectedIndex || sel.options[i]?.disabled) return; sel.selectedIndex = i; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
let tipp = '', tz = 0;
export function starte() {
  addEventListener('mousedown', (e) => {
    const s = e.target.closest?.('select'), li = e.target.closest?.('.liste li'); if (li && auf) { e.preventDefault(); e.stopPropagation(); if (li.getAttribute('aria-disabled') !== 'true') nimm(+li.dataset.i); return; } if (e.target.closest?.('.liste')) return e.preventDefault();
    if (s && !s.disabled && e.button === 0) { e.preventDefault(); s.focus({ preventScroll: true }); auf?.sel === s ? zu() : zeige(s); } else zu();
  }, true);
  addEventListener('pointerdown', (e) => { if (auf && !e.target.closest?.('.liste, select')) e.stopPropagation(); }, true); // erster Klick daneben schließt nur die Liste
  addEventListener('mouseover', (e) => { const li = e.target.closest?.('.liste li'); if (li) marke(+li.dataset.i); });
  addEventListener('wheel', (e) => { if (auf && !e.target.closest?.('.liste')) zu(); }, { capture: true, passive: true }); addEventListener('resize', zu); addEventListener('blur', zu);
  addEventListener('keydown', (e) => {
    const s = e.target.matches?.('select') ? e.target : null; if (!s) return; if (!auf && !['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) return; if (auf && e.key === 'Tab') return zu();
    if (!auf) { e.preventDefault(); e.stopPropagation(); return zeige(s); } const n = s.options.length, k = { ArrowDown: auf.i + 1, ArrowUp: auf.i - 1, Home: 0, End: n - 1, PageDown: auf.i + 8, PageUp: auf.i - 8 }[e.key];
    if (k != null) marke(k); else if (e.key === 'Enter' || e.key === ' ') nimm(auf.i); else if (e.key === 'Escape') zu(); else if (e.key.length === 1) { tipp = performance.now() - tz < 700 ? tipp + e.key : e.key; tz = performance.now(); const q = [...s.options].findIndex((o) => o.textContent.trim().toLowerCase().startsWith(tipp.toLowerCase())); if (q >= 0) marke(q); } else return; e.preventDefault(); e.stopPropagation();
  }, true);
  addEventListener('input', (e) => { const t = e.target; if (t.type === 'range') t.style.setProperty('--v', (t.value - t.min) / (t.max - t.min)); }, true);
  // Neu gezeichnete Felder: verwaiste Liste schließen
  new MutationObserver(() => { if (auf && !auf.sel.isConnected) zu(); }).observe(document.getElementById('ui'), { childList: true, subtree: true });
}
