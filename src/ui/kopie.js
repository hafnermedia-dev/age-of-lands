// Text in die Zwischenablage legen, auch wo der Browser die neue Schnittstelle sperrt. Der Knopf meldet kurz „Kopiert“.
async function ablage(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* zweiter Weg */ }
  const t = document.createElement('textarea'), war = document.activeElement; t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let gut = false; try { gut = document.execCommand('copy'); } catch { /* gesperrt */ } t.remove(); war?.focus?.({ preventScroll: true }); return gut;
}
export async function kopiere(knopf, text) {
  const gut = await ablage(text); knopf.textContent = gut ? 'Kopiert' : 'Nicht kopiert'; clearTimeout(knopf.uhr); knopf.uhr = setTimeout(() => (knopf.textContent = 'Kopieren'), 1500);
}
