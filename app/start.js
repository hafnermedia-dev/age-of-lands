const T = {
  de: ['Nach neuer Fassung wird gesehen …', 'Neue Fassung wird geladen: {} %', 'Neue Fassung wird eingespielt. Das Spiel startet gleich neu …'],
  en: ['Checking for a new version …', 'Downloading the new version: {} %', 'Installing the new version. The game will restart shortly …'],
  es: ['Buscando una nueva versión …', 'Descargando la nueva versión: {} %', 'Instalando la nueva versión. El juego se reiniciará enseguida …'],
  it: ['Ricerca di una nuova versione …', 'Download della nuova versione: {} %', 'Installazione della nuova versione. Il gioco si riavvierà a breve …'],
  ru: ['Проверяем наличие новой версии …', 'Загружаем новую версию: {} %', 'Устанавливаем новую версию. Игра скоро перезапустится …'],
}, q = new URLSearchParams(location.search), L = T[q.get('s')] || T.en, t = document.getElementById('t'), l = document.getElementById('l');
document.getElementById('v').textContent = q.get('v') || ''; t.textContent = L[0];
window.start.bei((art, v) => { const i = { suche: 0, laedt: 1, setzt: 2 }[art] ?? 0; t.textContent = L[i].replace('{}', v); l.classList.toggle('sucht', art !== 'laedt'); l.firstElementChild.style.transform = art === 'laedt' ? `scaleX(${Math.min(1, v / 100)})` : ''; });
