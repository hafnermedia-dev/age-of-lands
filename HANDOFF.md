# Übergabe

Stand: 29.12.2026. Diese Datei beschreibt, was wirklich vorhanden und geprüft ist.

## Phase
Grafik-Neubau mit Blender, freie Kamera und Zeitaltersystem. Erledigt: Etappe 1 (Bäume, Landschaft) und 2 (Kamera).

## Fertig
- **Bäume**: 8 Arten zu je 5 Gestalten in 2 Netzstufen, Fernbild nimmt das Spiel selbst auf. Sommer, Herbst, Winter mit kahlen Zweigen und Schnee.
- **Landschaft**: Felsen, Klippen, Stämme, Stümpfe, Minen, Kiste, Truhe, Handelsplatz. Materialien `laub` und `fels` in Blender gebacken.
- **Kamera** (`src/render/kamera.js`): Drehung ohne Grenze, Neigung 10° bis 89°, Schwung unabhängig von der Bildrate, Zoom zur Maus, Verfolgung, Berge und Dächer als Hindernisse, 12 Perspektiven, 4 Kameraplätze.
- **Sichtlöcher** (`shared.js: lochen`, `view.js: sicht`): was ausgewählte Einheiten verdeckt, wird um sie herum ausgeblendet; Laub dicht vor der Linse ebenso.
- **Kinokamera** (`src/ui/kino.js`): Regie, freier Flug, Drohne, Umkreisen, Verfolgen, Überflug, Schiene, Pfad, Aufnahme; Tiefenschärfe, Blickfeld, Zeitlupe (nicht im Mehrspieler).

## Befehle
Blender 5.3 unter `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, sonst Umgebungsvariable `BLENDER`.
- `npm run assets:build` baut nur Geändertes und prüft (`-- --alles` baut alles, etwa 6 Minuten)
- `npm run assets:materials | assets:vegetation | assets:landscape | assets:validate`
- `npm run dev`, `npm test`, `npm run build`; Sichtprüfung unter `/referenz.html` im Entwicklungsserver

## Ordner
`tools/blender` Skripte · `blender` Quelldateien (Git LFS) · `public/assets` ausgelieferte GLB und WebP · `previews` Kontrollbilder · `ASSET_MANIFEST.json` von `build.mjs` geschrieben

## Geprüft
- Alle 14 Blender-Aufträge neu gebaut: 12 GLB, 122 Netze, 175.065 Dreiecke, 0 Fehler
- 110 Tests, Produktionsbuild
- Im laufenden Spiel: dieselbe Siedlung aus acht Richtungen, flach und senkrecht; Tasten, Zoom, Perspektiven, alle neun Kinomodi

## Bekannte Mängel
- Im Winter tragen einzelne Laubbäume noch wenige grüne Blattkarten.
- Strg + W schließt in Browsern den Tab; dafür geht Alt als Langsam-Taste. Im Windows-Programm gibt es das Problem nicht.
- Gebäude, Figuren, Tiere und Schiffe stammen noch aus dem alten Baukasten, nicht aus Blender.
- Leistung bei 100 bis 2000 Einheiten ist mit der neuen Kamera noch nicht gemessen.

## Was nicht ging und warum
- Felsen mit dem Stoff `bruchstein` sahen wie Mauerwerk aus: eigener Stoff `fels`.
- `.blend` enthält den Pfad des Rechners: `build.mjs` überschreibt ihn und packt danach neu.
- Fernbilder wirken steil von oben und sehr flach falsch: dort bleibt das Netz länger (`wald.js`).

## Als Nächstes
1. Datengetriebenes Gebäude- und Zeitaltersystem mit Ausbaustufen und Produktionsketten
2. Gebäude aus Blender mit Bau- und Schadensstufen, je Zeitalter
3. Figuren, Tiere, Fahrzeuge, Schiffe; gerenderte Bilder für die Oberfläche
4. Leistungsmessung mit großen Heeren
