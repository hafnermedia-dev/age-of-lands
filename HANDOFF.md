# Übergabe

Stand: 30.12.2026. Diese Datei beschreibt, was wirklich vorhanden und geprüft ist.

## Phase
Grafik-Neubau mit Blender, freie Kamera und Zeitaltersystem. Erledigt: Etappe 1 (Bäume, Landschaft), 2 (Kamera), 3 (Wirtschaft, 46 Gebäude, Bauverzeichnis), 4 (die zwölf älteren Gebäudearten) 5 (Siedler und Musketiere), 6 (begehbare Felder, Phasen 1 bis 3 des Auftrags Lebendige Welt) und 7 (Holzfäller, Bergleute, Schmiede an festen Arbeitsplätzen).

## Fertig
- **Bäume**: 8 Arten zu je 5 Gestalten in 2 Netzstufen, Fernbild nimmt das Spiel selbst auf. Sommer, Herbst, Winter mit kahlen Zweigen und Schnee.
- **Landschaft**: Felsen, Klippen, Stämme, Stümpfe, Minen, Kiste, Truhe, Handelsplatz. Materialien `laub` und `fels` in Blender gebacken.
- **Kamera** (`src/render/kamera.js`): Drehung ohne Grenze, Neigung 10° bis 89°, Schwung unabhängig von der Bildrate, Zoom zur Maus, Verfolgung, Berge und Dächer als Hindernisse, 12 Perspektiven, 4 Kameraplätze.
- **Sichtlöcher** (`shared.js: lochen`, `view.js: sicht`): was ausgewählte Einheiten verdeckt, wird um sie herum ausgeblendet; Laub dicht vor der Linse ebenso.
- **Kinokamera** (`src/ui/kino.js`): Regie, freier Flug, Drohne, Umkreisen, Verfolgen, Überflug, Schiene, Pfad, Aufnahme; Tiefenschärfe, Blickfeld, Zeitlupe (nicht im Mehrspieler).
- **Gebäuderegister** (`src/sim/bau.js`): Waren, Kategorien, 46 neue Gebäude, Ausbaustufen. `pruefe()` findet unbekannte Waren, fehlende Hersteller, unerreichbare Freischaltungen und Kreise.
- **Wirtschaft** (`src/sim/wirtschaft.js`): Produktion mit Arbeitern, Wasser, Strom, örtlichen Lagern, Karren, Preisen, Zufriedenheit, Ausbau und Anhalten. Computergegner planen sie in `planer.js`. Spielstände der Fassung 2 werden übernommen.
- **Einwohner** (`src/sim/buerger.js`, Blatt `src/ui/einwohner.js`): `p.w.stadt` mit Zahl, Wohnraum, Steuerstufe, Ration, Zufriedenheit. Einwohner sind eine Zahl, keine Figuren; `p.pop` zählt weiter nur Einheiten. Alle Startwerte (Steuern, Rationen, Stimmungen) stehen oben in der Datei. Ein Monat dauert eine Minute. Der Zielwert ist 50 plus die Einflüsse der jetzigen Lage (`einfluesse`), der wirkliche Wert nähert sich um höchstens 0,4 je Sekunde; nichts wird aufsummiert. `p.w.zuf` (Arbeitstempo) folgt aus der Stimmung, -2 bis 1. Mindestens 30 % der Stadt bleiben immer. Szenarien laufen ohne das System, in der Sandbox schaltet `sb.buerger`.
- **Führung der Betriebe** (`src/sim/arbeit.js`): Arbeitsbedingungen `b.last`, Erschöpfung `b.muede`, Streik `b.streik`, Vorrang `b.vorrang`; je Ware `p.w.regel` mit Mindest- und Höchstbestand und selbsttätigem Handel (`wirtschaft.js: selbst`). `p.w.fluss` zählt Erzeugtes und Verbrauchtes in Abschnitten zu zehn Sekunden, `bilanz` summiert die letzten sechs vollen. Gezählt werden Betriebe und Einwohner, nicht Handel und Bau. Befehle: `werk` und `regel`. Der Gegner führt seine Betriebe über `werkPlan`.
- **Bevölkerungsschichten** (`src/sim/schichten.js`): fünf Schichten, je Ausbaustufe des Wohnhauses eine (`buerger.js: rang`). `p.w.stadt.leute` und `raeume` führen Köpfe und Plätze je Schicht, die Summe der Köpfe ist `n`. `umziehen` nimmt Bewohner beim Aufstieg mit, nichts wird verdoppelt. `reif` zählt die Sekunden mit erfüllten Grundbedürfnissen; ab `DAUER` darf das Haus aufsteigen. Waren kauft nur, wessen Schicht sie verlangt. Das Haus zeigt seine Schicht (`gebaeude.js: bauart`), das Zeitalter wechselt den Grundriss.
- **Sichtbare Lager** (`stapelplatz`, `granary` in `bau.js`, Modelle `tools/blender/generate_lager.py`): 16 Stapelarten mit je drei Füllständen in `stapel.glb`. Die Simulation kennt nur die Gesamtmenge je Volk; `src/render/lagerplan.js` verteilt sie zur Anzeige auf die Stellplätze und hält belegte Plätze fest. Ein Platz steht für 50 Waren oder 220 Holz oder Nahrung. Wird ein Lager vom Feind zerstört, zieht `wirtschaft.js: lagerVerlust` seinen Anteil ab.
- **Gebäudemodelle**: Baukasten `tools/blender/haus.py`, Rezepte in `generate_buildings.py`, 1 bis 3 Baustile je Art, zwei Netzstufen, Bauphase und Schadensschwelle je Teil, bewegliche Teile mit Drehpunkt. `src/render/gebaeude.js` lädt sie erst bei Bedarf.
- **Ältere Gebäude** (`tools/blender/generate_grund.py`): Stadtzentrum, Markt, Kaserne, Reiterhof, Gießerei, Wachturm, Mühle, Plantage, Handelsposten mit 3 bis 5 Baustilen, Mauern und Tore als Einzelteile (`wall.glb`, `gate.glb`). Eigenes Skript, damit Änderungen daran die 46 anderen nicht neu bauen. Den kleinen Garten am Haus bepflanzt das Spiel (`gebaeude.js: GARTEN`).
- **Wohnhäuser**: fünf Dateien `house0` bis `house4`, je sechs Grundrisse `<stil>v<form>`. `gebaeude.js: hausArt` leitet aus der Hausnummer Grundriss, Spiegelung, Maße und Farben ab, unverändert über Zeitalter und Spielstände. Stadtzentrum, Mauern und die ersten beiden Häuserdateien lädt `ladeGrund` vor der Partie, den Rest im Hintergrund; fehlt eine Datei noch, steht solange die nächstliegende Bauart da.
- **Siedler und Musketiere** (`tools/blender/figur.py`, `generate_characters.py`): 10 und 8 Gestalten, je drei Netzstufen (etwa 11.000, 2.800, 700 Dreiecke), Skelett, Hautgewichte, gebackene Verschattung. Jede Gestalt trägt Volk und Zeitalter als Eigenschaft, das Spiel wechselt die Kleidung mit dem Zeitalter (`figuren.js: variante`). Einzelne Gestalt schnell ansehen: `generate_characters.py -- settler <posen.json> mann1` schreibt nur Probebilder.
- **Bewegungen**: `src/render/bewegung.js` bleibt die einzige Quelle. `figur_posen.mjs` reicht sie an Blender weiter, dort liegen sie als benannte Aktionen (Siedler 21, Musketier 12, z. B. `Walk`, `ChopWood`, `Reload`) in `blender/characters/*.blend`. Die GLB-Dateien enthalten keine Bewegungen, wer sie in Blender ändert, ändert das Spiel nicht. Neu: Säen, Karren ziehen, Jubel, weitere Ruhehaltungen.
- **Felder** (`src/sim/feld.js`): Mühle und Plantage 10 x 5, Bauernhof 6 x 5 Teilflächen, begehbar, aber nicht bebaubar (`sim.acker`). Jede Teilfläche läuft durch brach, gehackt, wächst, reif, Garbe und hat höchstens einen Bearbeiter; der Fortschritt bleibt bei Unterbrechung liegen. Gebucht wird beim Absetzen am Haus. Tee, Kaffee und Wein bleiben nach der Ernte stehen. Befehl `frucht {b, art}` legt die nächste Aussaat fest.
- **Felddarstellung** (`src/render/felder.js`): eine Teilfläche besteht aus Streifen, je Hieb einer; `ARBEIT` in `feld.js` gibt den Takt vor, die Clips in `bewegung.js` müssen dieselbe Dauer haben (`tests/felder.test.js` prüft das). Modelle: `tools/blender/generate_felder.py`, Bilder der Früchte: `render_fruechte.py`.
- **Berufe** (`src/sim/beruf.js`): Bäume, Silbermine, Kohle- und Eisenmine, Steinbruch und Werkzeugschmiede haben feste Plätze (`s.plaetze`, wird mitgespeichert), je Platz ein Siedler. Baum: 10 Hiebe bis zum Fall, 24 an den Ästen, dann sägen; Felder am Baum `k`, `w`, `lk`, `bis`. Gebucht wird nur im Treffer, die Zeitpunkte stehen in `GRIFF`. `path.js: umkreis/erreicht` prüft mit einer kurzen Umkreissuche, ob ein Platz zugänglich ist.
- **Berufe im Bild**: `src/render/staemme.js` (liegende Stämme, Äste, Holzstapel aus `generate_arbeit.py`), `view.js: berufFx` (Späne, Funken, Dampf, Klang im Treffer), sieben neue Bewegungen in `bewegung.js`. Clips mit `fest` laufen ohne Versatz je Person; das Kennzeichen muss in `figuren.js: backeBewegungen` durchgereicht werden (Test in `beruf.test.js`). Ansehen: `ref.beruf()` in `/referenz.html`.
- **Oberfläche** (`src/ui/stadt.js`): Bauverzeichnis, Wirtschaftsübersicht, Ausbau, Arbeiter zuweisen; Bilder aller Gebäude und Waren mit Blender gerendert.
- **Zeitalterwechsel**: Tafel mit freigeschalteten Gebäuden und Einheiten, Kamerafahrt (abschaltbar), Gerüste und zeitversetzter Umbau.

## Befehle
Blender 5.3 unter `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`, sonst Umgebungsvariable `BLENDER`.
- `npm run assets:build` baut nur Geändertes und prüft (`-- --alles` baut alles, etwa 6 Minuten)
- `npm run assets:materials | assets:vegetation | assets:landscape | assets:buildings | assets:characters | assets:fields | assets:icons | assets:validate` (alle Gebäude: etwa 30 Minuten, Figuren etwa 9 Minuten)
- `npm run dev`, `npm test`, `npm run build`; Sichtprüfung unter `/referenz.html` im Entwicklungsserver

## Ordner
`tools/blender` Skripte · `blender` Quelldateien (Git LFS) · `public/assets` ausgelieferte GLB und WebP · `previews` Kontrollbilder · `ASSET_MANIFEST.json` von `build.mjs` geschrieben

## Geprüft
- Alle 14 Blender-Aufträge neu gebaut: 12 GLB, 122 Netze, 175.065 Dreiecke, 0 Fehler
- Alle 46 Gebäude und Bilder neu gebaut: insgesamt 58 GLB, 313 Netze, 982.680 Dreiecke, 0 Fehler
- Ältere Gebäude neu gebaut: insgesamt 74 GLB, 455 Netze. Im Spiel angesehen: alle Arten in den Zeitaltern II bis V, 18 Wohnhäuser nebeneinander in allen fünf, Bauphasen, Schäden, Holz- und Steintor. Leistung im Vergleich zur Fassung davor (Stadt mit 51 Gebäuden, Stufe Mittel, 1280 x 800, drei Reihen im Wechsel): beide etwa 35 ms je Bild, bis zu 20 % weniger Dreiecke
- Siedler und Musketiere neu gebaut: insgesamt 76 GLB, 509 Netze, 2.116.168 Dreiecke, 0 Fehler. Im Spiel angesehen: alle drei Völker, frühe und späte Kleidung, Arbeit, Schuss, Laden, Karren, Jubel, drei Netzstufen
- Leistung mit den neuen Figuren gegen 0.2.10, zwei gegeneinander vorrückende Heere, Stufe Mittel, 1280 x 800, abwechselnd gemessen, Zeit je Bild alt und neu: 100 Einheiten 40 und 38 ms, 500 Einheiten 45 und 45 ms, 1000 Einheiten 51 und 55 ms, 1600 Einheiten 56 und 61 ms (100 und 500 je drei Messungen, 1000 je zwei, 1600 je eine; Schwankung bis 20 %)
- Felder neu gebaut: insgesamt 77 GLB, 591 Netze, 2.187.698 Dreiecke, 0 Fehler. Im Spiel angesehen: alle 14 Früchte, Hacken, Säen, Mähen, Pflücken, Tragen, Absetzen, Bauphase, Bauvorschau, Fruchtwahl. Gießen nur in einer Aufnahme von hinten gesehen. Klänge nur eingebaut, nicht abgehört
- Leistung mit Feldern gegen 0.2.11, abwechselnd gemessen, Stufe Mittel, 1280 x 800: drei Höfe mit 30 Siedlern von weitem 44 und vorher 40 ms, nah 38 und vorher 39 ms (je drei Messungen, Schwankung bis 25 %). Heere mit 100 bis 1600 Einheiten: kein Unterschied außerhalb der Schwankung
- Ertrag je Siedler und Sekunde mit zehn Siedlern: Plantagenfrüchte 0,59 bis 0,71 Münzen; mit drei Siedlern bis etwa 1,0
- Berufe: insgesamt 78 GLB, 651 Netze, 2.213.255 Dreiecke, 0 Fehler. Im Spiel angesehen: Fällen, Entasten, Sägen, Stapel, alle fünf Arbeitsorte, Löschen im Fass, Laden mitten im Sägen, Auswahltafel. Klänge nur eingebaut, nicht abgehört
- Leistung der Berufe gegen 0.2.12, abwechselnd gemessen: 40 Holzfäller und 10 Bergleute im dichten Wald, Stufe Mittel, 1280 x 800, von weitem 66 und vorher 67 ms je Bild, nah 101 und vorher 102 ms (je drei Messungen, vor der Nachbesserung der Platzvergabe). Rechenschritt danach: im Mittel der ersten 10 s 1,8 und vorher 2,6 ms, im Dauerbetrieb 0,3 bis 0,6 und vorher 0,2 bis 0,3 ms
- Einwohner: im Spiel angesehen mit Reglern, Warenblatt, Russisch und kleinem Fenster (900 x 620). Partien Computer gegen Computer über 9 Minuten (Karte 3): Gesamteinnahmen 10.427 und 10.508, vorher 10.309 und 8.941; Städte wachsen auf 41 bis 48 Einwohner. Nur eine Karte und die Stufe Normal gemessen, eine lange Partie von Hand steht aus
- Sichtbare Lager: insgesamt 81 GLB, 759 Netze, 2.331.472 Dreiecke, 0 Fehler. Im Spiel angesehen: voll und leer, Auswahltafel, Rationsknöpfe; Baustil Fachwerk, die anderen beiden nur in den Vorschaubildern. Vier Lager im Bild, voll und leer im Wechsel gemessen (Stufe Mittel, 1280 x 800, drei Reihen): 63 und 59 ms je Bild. Der Computergegner baute in einer Partie auf Karte 3 nach 8 Minuten einen Kornspeicher, einen Vorratsplatz in 12 Minuten nicht
- Bevölkerungsschichten: Blatt deutsch, russisch und bei 900 x 620 angesehen, alle fünf Hausarten nebeneinander, ein Aufstieg im Spiel. Computerpartien auf Karte 3 und 8 über 12 Minuten: drei von vier Gegnern hatten am Ende Arbeiter, keiner höhere Schichten
- Führung der Betriebe: Tafel, Betriebskarte und Hinweise deutsch, russisch und bei 900 x 620 angesehen
- 176 Tests, Produktionsbuild
- Im Spiel: Warenketten bis Brot, Möbelholz und Automobil, Karren, Arbeiter zuweisen, Ausbau des Dorfzentrums, Bauphasen, Schäden, Zeitaltertafel. Nur in der Sandbox und mit dem ersten Volk angesehen; eine ganze Partie über alle Zeitalter von Hand steht aus
- Im laufenden Spiel: dieselbe Siedlung aus acht Richtungen, flach und senkrecht; Tasten, Zoom, Perspektiven, alle neun Kinomodi

- Startprobe (`npm run startprobe`): öffnet das gepackte Programm, kommt ins Menü und in eine Partie. Sie läuft auch vor jeder Veröffentlichung.
- Fehlgeschlagen: 0.2.7 lud im Windows-Programm nicht, weil `glb` in `ART` (`server/dienst.mjs`) fehlte. Der Entwicklungsserver nutzt diese Liste nicht, eine Prüfung nur im Browser genügt daher nicht. Neue Dateiarten dort eintragen.

## Bekannte Mängel
- Im Winter tragen einzelne Laubbäume noch wenige grüne Blattkarten.
- Strg + W schließt in Browsern den Tab; dafür geht Alt als Langsam-Taste. Im Windows-Programm gibt es das Problem nicht.
- Alle Truppen außer Musketieren sowie Geschütze, Bauwagen und Tiere stammen noch aus dem alten Baukasten, nicht aus Blender. Schiffe gibt es im Spiel nicht.
- Der Handkorb beim Pflücken zeigt bei jeder Frucht rote Beeren, der abgestellte Korb auf dem Feld die richtige. Reis, Äpfel, Obst und Oliven fehlen, Unkrautjäten ebenso.
- In engen Waldlücken warten einzelne Siedler neben einem vollen Baum, wenn sie keinen anderen erreichen.
- Auftrag Lebendige Welt, noch nicht begonnen: übrige Berufe mit festen Arbeitsplätzen (Fischer, Müller, Bäcker, Weber und andere), Schiffe und Häfen, Entdeckung, große Welten.
- Für die Figuren fehlen Treffer-, Block- und Angelanimation, die Simulation kennt diese Zustände nicht.
- Das Bild einer Einheit in der Befehlsleiste entsteht beim Start der Partie und zeigt danach weiter die Kleidung des Startzeitalters.
- Neue Dateien unter `public` laden den Entwicklungsserver neu. Während Blender baut, im Spiel mit einem Server ohne Dateiüberwachung prüfen (`server.watch: null`).
- Fabrikschornsteine: Eisenringe erscheinen im Bau vor dem Schaft, die Krone schwebt bei schwerem Schaden (`haus.py: schlot`, Phasen und Schwellen angleichen).
- Leistung auf i5-10310U mit eingebauter Grafik, Stufe Mittel, 1600 x 900, volle Auflösung, Zeit je Bild vorher und jetzt (je eine Messreihe direkt nacheinander, Schwankung bis 30 %): Dorf 67 und 40 ms, Stadt mit 76 Gebäuden 74 und 47 ms, dichter Wald 88 und 44 ms, stehendes Heer mit 100 / 500 / 1000 / 2000 Einheiten 65 / 72 / 81 / 97 und 38 / 42 / 48 / 53 ms. Mit 70 % Auflösung, die die Automatik wählen darf, Dorf und Stadt 31 ms, Wald 26 ms. Im gepackten Programm zu Beginn einer Partie (Automatik, je eine Messung über 8 s): vorher 31, jetzt 43 Bilder je Sekunde. Vorrückende Heere stehen unter „Geprüft“, ein langes Gefecht mit vielen Toten ist nicht gemessen.
- Wie es schneller wurde: knappe Lichtformel auf Niedrig und Mittel (`shared.js: licht`), Tiefendurchgang vorab für Laub (`wald.js: vor`) und fertige Häuser (`buildings.js: vorMat`), nur sichtbare Steine (`world.js: siebe`), Szene kleiner rechnen und nachschärfen (`post.js: skala`, gesteuert von `view.js: measure`). Beim Messen immer beide Fassungen abwechselnd laufen lassen, der Takt der Grafik schwankt stark. Das eingebaute Browserfenster zeigt höchstens 30 Bilder je Sekunde, die echte Bildrate meldet `npm run startprobe`.

## Was nicht ging und warum
- Felsen mit dem Stoff `bruchstein` sahen wie Mauerwerk aus: eigener Stoff `fels`.
- `.blend` enthält den Pfad des Rechners: `build.mjs` überschreibt ihn und packt danach neu.
- Wandfelder mit nur vier Punkten wurden durch die gebackene Verschattung der Balken ganz dunkel: `haus.py: feld` setzt ein Innenviereck.
- Fernbilder wirken steil von oben und sehr flach falsch: dort bleibt das Netz länger (`wald.js`).

## Als Nächstes
0. Auftrag Wirtschaft, Bevölkerung und Burg in 17 Phasen. Erledigt: Bestandsaufnahme, Steuern, Rationen, Zufriedenheit, Zuzug und Wegzug. Dazu sichtbare Lager und Kornspeicher sowie Bevölkerungsschichten mit eigenen Bedürfnissen. Aus Phase 6 Bilanz, Bestandsgrenzen, Vorrang, Arbeitsbedingungen, Streik. Als Nächstes neue Waren und Betriebe (Phase 7). Noch offen aus den erledigten Phasen: eigener Bestand je Lagerhaus, Ochsenkarren und sichtbares Auf- und Abladen, die lange Warenliste des Auftrags (bisher 19 Waren), Schatzkammer, Einwohner als sichtbare Figuren, Kleidung und Berufe je Schicht, Siedler sind weiter unabhängig von den Schichten, Reichweite öffentlicher Gebäude
1. Übrige Truppen, Tiere und Fahrzeuge aus Blender (Baukasten `figur.py` ist dafür da); Schiffe samt Häfen
2. Aus der Bauliste fehlen: Straßen und Laternen, Eisenbahnnetz, Marine, weitere Militär- und Verwaltungsbauten, größere Grundflächen beim Ausbau, Umweltbelastung, Streiks, Brände, Zeitalter VI bis X
