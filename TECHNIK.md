# Technik: Grafik, Oberfläche und Programm

Stand: 28. Dezember 2026. Beschreibt Grafik, Oberfläche, Mehrspieler und das Windows-Programm.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `tools/texturen.mjs` → `public/grafik` | Backt 19 Objekt- und 10 Bodenmaterialien (Farbe, Normale, Höhe) |
| `tools/backen.mjs` → `public/modelle` | Backt die 16 Figuren- und Tierarten, die noch nicht aus Blender kommen. Nach Änderungen an `mensch.mjs`, `figuren.mjs`, `tiere.mjs`, `bauen.mjs` neu starten |
| `tools/blender/figur.py`, `generate_characters.py` → `public/assets/models/figuren` | Siedler und Musketiere: Baukasten (Formen, Verschattung, Gewichte, drei Netzstufen) und Rezepte der Gestalten mit Volk und Zeitalter |
| `tools/blender/figur_posen.mjs` | Reicht Skelett und Bewegungen aus `bewegung.js` an Blender weiter und legt die Namen der Aktionen fest |
| `src/render/bewegung.js`, `skelett.js` | Skelette und alle Bewegungen als Formeln, läuft auch in Node |
| `src/render/figuren.js` | Zeichnet Figuren als Instanzen, Bewegungen liegen in einer Knochentextur. `AUS_BLENDER` nennt die Typen aus GLB-Dateien, `variante` wählt die Gestalt nach Volk und Zeitalter |
| `src/render/gebaeude.js`, `buildings.js`, `walls.js` | Alle Gebäude aus Blender: Dateien, Baustile, Hausarten; Gerüst, Fahne, Rauch, Schäden; Mauern und Tore als Instanzen |
| `src/render/geo.js` | Kleiner Baukasten für Gerüste, Karren und Trümmer |
| `src/render/stoff.js` | Gemeinsames PBR-Material für Gebautes. `aMat` = Ebene + 32 × Faserrichtung (0 x, 1 y, 2 z), 19 = Glas |
| `src/render/baum.js`, `laub.js`, `wald.js`, `boden.js` | Bäume, Laubatlas, Wald mit Fernbildern, Boden, Wasser, Wiese |
| `src/render/post.js`, `sky.js`, `leben.js` | Nachbearbeitung, Tages- und Jahreszeiten, Vögel, Falter, Laub, Fische |
| `referenz.html`, `src/dev/referenz.js` | Prüfszene, nur im Entwicklungsserver: `ref.shot`, `ref.hof(zeitalter, volk)`, `ref.messen(anzahl, stufe)` |

## Mehrspieler
- `server/mitspielen.mjs` (HTTP, Cloudflare-Tunnel), `server/ws.mjs` (WebSocket ohne Zusatzpaket), `server/raeume.mjs` (Räume, Zugtakt), `src/net/regeln.js` (Prüfregeln für beide Seiten), `src/net/netz.js` (Browserseite), `src/ui/mehrspieler.js` (Menüseite).
- Der Server rechnet nicht mit. Alle 100 ms (bei Tempo 1) verteilt er einen Zug mit Befehlen, ein Zug sind zwei Simulationsschritte. Jeder Browser rechnet dieselbe Partie.
- In `src/sim/` deshalb nie `Math.random`, `Math.sin/cos/atan2/hypot/pow` benutzen, sondern `mathe.js`. Die Simulation darf nie `sim.me` für Spielregeln abfragen, das ist nur der Blickwinkel.
- `game.cmd()` liefert im Mehrspieler nur `true` (abgeschickt), nie das Ergebnis.
- Alle 100 Züge vergleicht der Server Prüfsummen. Wer abweicht, bekommt den Stand eines anderen.
- Jeder Browser kennt den ganzen Spielstand, Schummeln durch Auslesen ist also möglich. Für Partien unter Freunden in Kauf genommen.

- `server/dienst.mjs` ist der gemeinsame Kern für `mitspielen.mjs` und das Windows-Programm. Mit Schlüssel nimmt er nur Verbindungen an, die ihn kennen.

## Windows-Programm
- `app/main.mjs` (Fenster, Raumserver, Anzeigemodus), `app/update.mjs` (Startfenster und Update), `app/preload.cjs` (`window.aolApp`, die einzige Brücke zum Spiel), `app/start.*` (Startfenster).
- Das Spiel läuft unter `aol://spiel/`. Diese Adresse nie ändern, an ihr hängen Spielstände und Einstellungen.
- Hosten: Der Raumserver lauscht nur auf 127.0.0.1. Ein unsichtbares Fenster (`src/net/bruecke.js`) nimmt Freunde über WebRTC an und reicht sie dorthin weiter. Gäste sprechen über `src/net/leitung.js`, das sich wie ein WebSocket verhält. Große Nachrichten werden zerlegt.
- Ausprobieren ohne Installer: `npm run build`, dann `npx electron . --fenster`. Zweiter Spieler auf demselben Rechner: `--daten=<anderer Ordner>`.
- Updates ausprobieren: installiertes Spiel mit `--update-von=http://127.0.0.1:<port>` starten, dort `latest.yml` und Installer bereitstellen.

## Karten und Katastrophen
- `src/sim/karten.js` enthält alle Auswahlwerte (Landschaft, Größe, Tiere, Start), `src/sim/natur.js` Unwetter, Krankheit und Meteorit. Ohne Abweichung entsteht dieselbe Karte wie früher, alte Spielstände bleiben gültig.

## Sprachen
- `src/sprache/uebersetzer.js` sucht in der Tabelle (ohne DOM, getestet in `tests/sprache.test.js`), `src/sprache/sprache.js` beobachtet `#ui` und ersetzt Texte vor dem Zeichnen. Die Simulation bleibt deutsch, damit alle Mitspieler denselben Stand rechnen.
- Was nicht übersetzt werden darf (Chat, Weltnamen), bekommt `translate="no"`.
- Im Entwicklungsbau zeigt `aol.fehlt()` alle Texte, zu denen seit dem Umschalten kein Eintrag gefunden wurde, `aol.setze('ru')` schaltet um.
- Die Überschriftenschrift hat kein Kyrillisch; für Russisch gilt Palatino (Ende von `style.css`).

## Oberfläche

Leitbild: Kartographenkabinett aus Nussholz, Messing, Pergament und Email. Alle Bilder entstehen im Code.

| Datei | Aufgabe |
| --- | --- |
| `tools/oberflaeche.mjs`, `tools/ui/` → `public/ui` | Reliefrechner für Werkstoffe, Rahmen, Knöpfe, 80 Symbole, Banner, Medaillen, Zeiger, Schriftzug. Schreibt auch `src/ui/symbole.js` |
| `src/dev/bilder.js`, `tools/gemaelde.mjs` → `public/ui/bild` | 19 Szenen aus dem Spiel: `ref.bild(name)` in `referenz.html` nimmt auf (schickt PNG an einen Empfänger auf Port 5199), der Filter malt sie nach |
| `src/ui/icons.js` | Zugriff auf Symbole (`ICON`), Gemälde (`bild`, `BILD`) und Mauszeiger (`ZEIGER`) |
| `src/ui/menu.js`, `laden.js` | Titel und Unterseiten über der laufenden Spielwelt; Ladebildschirm, der alle Bilder vorlädt |
| `src/ui/einstellungen.js` | Klang, Anzeigemodus, Auflösung, einzelne Grafikregler, Bildrate, Tastenübersicht; gleich in Hauptmenü und Pause. `aufView` überträgt sie, `view.fein` hält die Abweichungen von der Grafikstufe |
| `src/ui/auswahl.js` | Eigene Auswahllisten. Das echte `select` bleibt darunter erhalten |
| `src/render/kuppel.js`, `fahrt()` in `main.js` | Himmel mit Wolken und Kamerafahrt im Menü |

- `#ui` wird über `zoom` skaliert. Größen in CSS deshalb mit `cqw`/`cqh` und `@container ui`, nie `vw`/`vh`. Bildschirmkoordinaten im Code durch `lupe()` teilen.
- Die Pultreihe `#hud` braucht `grid-template-rows: minmax(0, 1fr)`, sonst schiebt eine volle Auswahl sie aus dem Bild.
- Geprüft bei 390 × 800, 1024 × 768, 1280 × 720, 1600 × 900 und 2560 × 1440 (nicht jede Seite in jeder Größe). Bildzeit mit und ohne Oberfläche gleich (52 und 51 ms, Intel UHD).

## Überarbeitet und im Bild geprüft

- Figuren: Siedler, Infanterie, Reiterei, Geschütze mit Mannschaft, Bauwagen, Hirsch, Wolf
- Bewegungen als Bildtafeln: Gehen, Schuss, Trab, Galopp, Sturz des Dragoners, Äsen, Wischen am Geschütz; Gefechte mit rund 130 und 500 Einheiten
- Alle Gebäude in erster, dritter und letzter Epoche (Albion, Nordmark, Sahran jeweils nur in einem Teil der Epochen), Mauer und Steintor
- Wald, Ufer, Feld, Abend, Nacht, Herbst, Winter, Regen, Porträts, Hauptmenü, Beginn einer Partie
- Vergleichsbilder: `docs/grafik` (links vorher, rechts nachher)

## Messung

Intel UHD Graphics, 1280 × 800, volles Bild mit Warten auf die Grafikkarte, beide Heere aufgestellt, aber ohne Gefecht, Kameraabstand 30. Niedrig rechnet mit 90 % der Auflösung. Die Werte schwanken zwischen Läufen um bis zu 40 %.

| Einheiten | Stufe | Bildzeit (max) ms | Bilder/s | Zeichenaufrufe | Dreiecke |
| --- | --- | --- | --- | --- | --- |
| 96 | Niedrig | 45,7 (51) | 22 | 61 | 0,69 Mio. |
| 96 | Mittel | 55,5 (61) | 18 | 76 | 0,77 Mio. |
| 96 | Hoch | 60,7 (68) | 17 | 156 | 1,91 Mio. |
| 96 | Ultra | 71,5 (74) | 14 | 170 | 2,34 Mio. |
| 496 | Niedrig | 34,5 (39) | 29 | 116 | 2,16 Mio. |
| 496 | Mittel | 50,7 (58) | 20 | 74 | 1,14 Mio. |
| 496 | Hoch | 65,2 (71) | 15 | 148 | 2,51 Mio. |
| 496 | Ultra | 79,5 (85) | 13 | 150 | 2,69 Mio. |
| 1008 | Niedrig | 40,1 (49) | 25 | 61 | 1,51 Mio. |
| 1008 | Mittel | 58,8 (70) | 17 | 74 | 1,54 Mio. |
| 1008 | Hoch | 80,7 (91) | 12 | 148 | 3,31 Mio. |
| 1008 | Ultra | 87,3 (95) | 12 | 150 | 3,48 Mio. |

- Laufendes Gefecht auf Mittel (358 Einheiten, 138 Gefallene, Pulverdampf): 73,7 ms je Bild, also rund 14 Bilder/s. Kämpfe sind damit langsamer als die Tabelle.
- Echte Partie zu Beginn, Automatik auf Mittel mit 87,5 % Auflösung: 30 Bilder/s.
- Prozessor bei 1008 Einheiten: Simulation 4 bis 6 ms je Schritt, Zeichenvorbereitung 7 bis 10 ms. Speicher rund 250 MB.
- Nach der Korrektur von Gras und Fernbäumen neu gemessen (Niedrig / Mittel / Hoch in ms): 96 Einheiten 34 / 34 / 77, 496 Einheiten 44 / 57 / 83, 1008 Einheiten 49 / 62 / 83. Die Tabelle entstand davor.
- Zeichenaufrufe und Dreiecke stammen vom letzten Bild. Auf Niedrig und Mittel wird der Schatten nicht in jedem Bild erneuert, die Zahlen springen deshalb.
- 60 Bilder pro Sekunde wurden auf dieser Grafik in Schlachten nicht erreicht. Eine eigenständige Grafikkarte stand nicht zur Verfügung.
- Begrenzend ist vor allem die Zahl der Bildpunkte: 75 % Auflösung senkte die Bildzeit in einer Probe von 46 auf 28 ms.

## Offen

- Gottesstrahlen und Höhennebel fehlen
- Türen öffnen sich nicht (nur Tore), Bewohner gehen nicht hinein
- Füße passen sich schrägem Gelände nicht an
- Aufrüstung der Truppen ist an der Uniform nicht zu sehen
- Schiffe und eine eigene Festung gibt es im Spiel nicht, daher auch keine Modelle
- Blender und glTF waren nicht verfügbar, alle Modelle entstehen im Code

## Bekannte Schwächen

- Laubbäume wirken im Winter wie verschneite Sommerbäume, es fehlen kahle Kronen
- Farne verlieren in mittlerer Entfernung ihre Fiederung
- Gestürzte Pferde sinken einige Zentimeter in den Boden
- Große Uhr, Glocke und Dachreiter des Stadtzentrums sind schon in der ersten Epoche vorhanden

## Verworfene Wege

- Weltachsen allein für die Holztextur: Pfosten bekamen Querringe. Jetzt steht die Faserrichtung im Material.
- Geometrie ohne `normal`: three.js schaltet dann auf kantige Flächen und der Shader bricht ab. `normal` immer setzen.
- Zufällige Tönung auch auf Rinde: Birken wurden rosa und blau. Nur Laub wird getönt.
- Lastwechsel erst beim Aufsetzen des Hufs: Der Körper sackte ruckartig ab. Jetzt gleitet er schon im Vorschwung.
- Grasraster, das vom Zoom abhängt: Bei ungerader Rasterbreite wurde die ganze Wiese neu gewürfelt. Jetzt feste Zellen, feste Radien, Stufen nur als zusätzliche Schichten (`Wiese` in `boden.js`).
- Instanzpuffer vergrößern ohne `geo._maxInstanceCount` zurückzusetzen: three.js zeichnet dann nur die erste Größe, im weiten Zoom fehlten so die meisten Fernbäume.
- Automatik ohne Erfolgskontrolle: Sie fiel auf die unschärfste Stufe, ohne schneller zu werden. Jetzt nimmt sie wirkungslose Schritte zurück.

## Nächste Schritte

1. Auf einer eigenständigen Grafikkarte mit `ref.messen` prüfen und die Startstufe in `view.js` (`startStufe`) anpassen
2. Billigere Kantenglättung für Niedrig und Mittel, die Nachbearbeitung kostet dort den größten festen Anteil
3. Kahle Laubbäume für den Winter in `baum.js`
