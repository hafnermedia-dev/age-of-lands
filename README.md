# Age of Lands

Historisches 3D-Echtzeitstrategiespiel für Windows und den Browser. Alle Modelle, Texturen und Klänge entstehen im Code, es gibt keine fremden Spieldateien.

## Installieren (Windows)
`Age-of-Lands-Setup-….exe` herunterladen und ausführen. Das Spiel landet im eigenen Benutzerkonto, Administratorrechte sind nicht nötig. Die Spieldateien liegen offen im gewählten Ordner unter `resources/app`.

Das Programm ist nicht signiert. Windows zeigt deshalb beim ersten Start eventuell „Der Computer wurde durch Windows geschützt“; dort auf „Weitere Informationen“ und „Trotzdem ausführen“ klicken.

Ist in Windows 11 die „Smart App Control“ eingeschaltet, kann Windows Installer und Updates ohne Signatur ganz sperren, ohne Knopf zum Fortfahren. Abhilfe schafft nur ein Signaturzertifikat für das Programm. Sperrt Windows ein Update, läuft das Spiel mit der bisherigen Fassung weiter.

Beim Start öffnet sich zuerst ein Fenster mit den Neuigkeiten. Gibt es eine neue Fassung, steht dort „Update“: Der Balken zeigt den Fortschritt, danach öffnet sich das Fenster neu und der Knopf heißt „Spielen“. Ohne Internet lässt sich sofort spielen.

## Neue Fassung verteilen
Ein Push auf `main` genügt: GitHub testet, baut den Installer und veröffentlicht ihn als Release (`.github/workflows/neue-fassung.yml`). Die Nummer zählt von selbst hoch. Was die Spieler im Startfenster unter „Neuigkeiten“ lesen, steht in `app/neuigkeiten.md`; neue Abschnitte vor dem Push oben eintragen. Schlägt ein Test fehl, bekommen die Spieler nichts. `npm run installer` baut einen Installer nur auf dem eigenen Rechner (Ordner `installer/`).

## Starten (Entwicklung)

- `npm install`, danach `npm run dev` und <http://localhost:5173> öffnen
- `npm run build` erzeugt die fertige Fassung in `dist/`
- `npm test` prüft die Simulation ohne Browser

## Mit Freunden spielen
**Im Windows-Programm:** „Mehrspieler“, „Neuen Raum eröffnen“, dann den fünfstelligen Einladungscode weitergeben. Freunde tippen ihn unter „Beitreten“ ein. Die Partie läuft auf dem Rechner des Gastgebers; beendet er das Spiel, endet sie für alle.

- In der Lobby wählt jeder Volk, Team und einen freien Startpunkt auf der Karte. Farben werden zufällig verteilt. Der Gastgeber bestimmt Landschaft, Größe, Tiere, Katastrophen, Schwierigkeit und Startbedingungen.
- **T** öffnet den Chat, **Umschalt + T** den Bündnis-Chat. Den gibt es, sobald man sich im Spiel mit jemandem verbündet hat; nur Verbündete lesen mit.
- Zum Verbinden dient der kostenlose Vermittler des Projekts PeerJS (`0.peerjs.com`). Er und die Mitspieler sehen dabei die eigene IP-Adresse. Fällt er aus, kommen keine neuen Spieler in den Raum.
- Alle brauchen dieselbe Fassung des Spiels.

**Im Browser, ohne Installation:**
1. `Mitspielen.bat` doppelklicken. Sie baut das Spiel, startet den Server und öffnet einen Cloudflare-Link (`https://….trycloudflare.com`). Dafür braucht es `cloudflared`; fehlt es, bietet die Datei die Installation an.
2. Im Spiel unter „Mehrspieler“ einen Raum eröffnen und dort den Link kopieren.
3. Freunde öffnen den Link, geben einen Namen ein und treten bei. Bis zu vier Seiten, freie Plätze übernehmen auf Wunsch Computergegner.

Das Fenster offen lassen. Der Link gilt nur, solange es läuft, und ist bei jedem Start neu. Wer ihn kennt, kann das Spiel öffnen. Nur `dist/` wird ausgeliefert. Im Spiel: Enter für Nachrichten, P hält für alle an. Wer die Verbindung verliert oder neu lädt, kommt in die laufende Partie zurück.

**Der Link lässt auf sich warten?** Cloudflare trägt neue Gratis-Adressen seit Dezember 2026 oft erst nach einigen Minuten ein. Der Server wartet das ab und zeigt den Link erst, wenn er wirklich funktioniert. Das Fenster dabei offen lassen: Ein Neustart holt eine neue Adresse, und das Warten beginnt von vorn.

## Sprachen
Das Spiel gibt es auf Deutsch, Englisch, Spanisch, Italienisch und Russisch. Die Auswahl mit Flaggen steht auf dem Hauptbildschirm unter dem Spielernamen, auf der Einladungsseite im Mehrspieler und unter „Optionen“, Seite „Spiel und Kamera“. Beim ersten Start gilt die Sprache des Browsers, sonst Englisch. Umschalten geht auch mitten in der Partie, und im Mehrspieler liest jeder in seiner eigenen Sprache.

Im Quelltext stehen alle Texte auf Deutsch. Die Übersetzungen liegen in `src/sprache/texte.txt`, eine Zeile pro Text: `Deutsch|English|Español|Italiano|Русский`. `{}` steht für einen Einschub, `{#}` für eine Zahl; `{2}` in der Übersetzung meint den zweiten Einschub. **Neue Texte im Spiel brauchen dort eine neue Zeile**, sonst erscheinen sie überall auf Deutsch.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/sim` | Spielregeln, Karte, Wegfindung, Computergegner. Kennt keine Grafik und läuft in festen Schritten (20 pro Sekunde). |
| `src/sim/data.js` | Alle Werte für Einheiten, Gebäude, Techniken, Lieferungen und Schwierigkeitsgrade |
| `src/sim/modes.js` | Regelwerk der neun Spielmodi. Ein Modus besteht nur aus abweichenden Werten zu `BASE`. |
| `src/sim/scenarios.js` | Kampagne, historische Schlachten und Übungen mit Zielen, Ereignissen und Medaillen |
| `src/render` | Gelände, Wasser, Gebäude, Figuren, Partikel, Kamera (Einzelheiten in `TECHNIK.md`) |
| `tools` | Bäckerei für Texturen, Figuren und Oberfläche: `node tools/texturen.mjs`, `node tools/backen.mjs [typ …]` (Siedler und Musketiere: `npm run assets:characters`), `node tools/oberflaeche.mjs [name …]` |
| `src/ui` | Hauptmenü, Ladebildschirm, HUD, Minimap, Eingaben, Symbole, Einstellungen (Einzelheiten in `TECHNIK.md`) |

Spieler und Computergegner greifen nur über `sim.cmd()` ein. Gleiche Startwerte und gleiche Befehle ergeben denselben Verlauf (durch einen Test abgesichert). Darauf baut der Mehrspieler auf; auch Wiederholungen wären so möglich.

## Spielstände und Sieg

- Es gibt drei Speicherplätze und eine automatische Sicherung (jede Minute und beim Schließen der Seite). Sie liegen im Speicher des Browsers, also nur auf diesem Gerät. Gespeichert wird in `src/sim/save.js`. Ändert sich das Format, muss `VERSION` dort erhöht werden.
- Das Handelsmonopol bedeutet: ab der Festungszeit drei der vier Handelsposten fünf Minuten lang halten. Es lässt sich im Menü abschalten.

## Spielmodi

| Modus | Sieg |
| --- | --- |
| Vorherrschaft | Stadtzentrum zerstören oder Handelsmonopol |
| Deathmatch | Gewaltige Vorräte, Sieg erst durch völlige Vernichtung |
| Vertrag | Waffenstillstand von 5 bis 30 Minuten, danach wie Vorherrschaft |
| Imperiumskrieg | Beginn in der Handelszeit mit Bauwagen |
| Wirtschaftsmogul | Punktziel zuerst erreichen, Handelspakete am Markt, teures Militär |
| König des Hügels | Festung in der Kartenmitte lange genug halten |
| Königsmord | Der feindliche Regent muss fallen |
| Unabhängigkeit | Keine Lieferungen aus der Heimat |
| Diplomatie | Ab drei Spielern: Bündnisse, Tribut und Verrat im Spiel |

- Bis zu vier Spieler auf einer Karte (ein Mensch, sonst Computergegner): Duell, 2 gegen 1, 2 gegen 2, allein gegen 2 oder 3, jeder gegen jeden.
- Einstellbar: Stärke der Computergegner, Vorräte, erstes und letztes Zeitalter, Zeitgrenze, Monopol, eigene Sammelrate, Spieltempo, Karte und die Werte des Modus.
- Dazu vier Kampagnenmissionen, drei historische Schlachten und fünf Übungen mit Medaillen und Bestwerten.
- Nicht enthalten: Ranglisten, Online-Lobbys und Koop (brauchen einen Spielserver mit Konten), Partien mit mehr als vier Spielern, Zuschauer und Aufzeichnungen.

## Stand der Begriffsliste

| Bereich | Umgesetzt | Fehlt |
| --- | --- | --- |
| Kamera | Schwenken, Drehen, Zoom, Randscrollen, Ziehen, Geländehöhe, Frustum Culling | Durchsicht hinter Gebäuden |
| Gelände | Prozedurale symmetrische Inseln, Fluss mit Furten, zehn PBR-Bodenschichten mit Höhenüberblendung, Waldboden, Trampelpfade, Brandspuren, Jahreszeiten | Biome |
| Vegetation | Fünf Baumarten in je drei Gestalten, drei Stufen bis zum Fernbild, Unterholz, Farne, Schilf, Totholz, Wiese als Halmfeld, Böen, Laubfall | Reaktion auf Einheiten |
| Wasser | Fresnel, animierte Wellen, Tiefenverlauf, Uferschaum, Glanzlichter | Echte Spiegelung, Kaustik, Schiffe |
| Licht | HDR-Kette mit Bildlicht, Schatten, SSAO, Bloom, ACES und Farbabstimmung, Wolkenschatten, Dunst, Nachtlicht in Fenstern | Gottesstrahlen, Höhennebel |
| Gebäude | 9 Typen, Handelsposten, Palisaden und Steinmauern mit beweglichen Toren, 3 Baustile je Volk, Gerüst, Schaden, Feuer, Einsturz mit Trümmern | Bleibende Ruinen |
| Figuren | Gehäutete Modelle mit Skelett, Gesichtern, Fingern und Varianten, Überblendung, Schrittlänge nach Weg, Tiere mit Gangarten, Geschützmannschaft | Fuß-IK auf schrägem Gelände, sichtbare Aufrüstung |
| Physik | Einfache Starrkörper für Trümmer, ballistische Geschosse | Bruchsimulation, echte Ragdolls (Gefallene folgen festen Bahnen) |
| Wirtschaft | Nahrung, Holz, Münzen, Erfahrung, Jagd, Mühle, Plantage, Markt mit Kursen, 9 Techniken | Viehzucht, Fischerei |
| Zeitalter | 5 Zeitalter, Wahl eines Ratgebers, Freischaltungen | Volkseigene Ratgeber |
| Heimatstadt | 18 Lieferungen durch Erfahrung | Eigenes Deck, dauerhafter Fortschritt, begehbare Stadt |
| Karte | Kriegsnebel, Schätze mit Wächtern, Kundschafter mit Rückkehr, vier Handelsplätze mit wählbarem Ertrag, Handelsmonopol | Handelsrouten, Bündnisse mit Einheimischen |
| Kampf | Kontersystem, Rüstung, Flächenschaden, Angriffsmarsch, Patrouille, Haltungen, Verlangsamung | Moduswahl (Salve, Deckung), aktive Fähigkeiten |
| Bewegung | A*, Formationen, Ausweichen, Befehlsketten | Flow Fields, wählbare Formationen |
| Einheiten | Siedler, Kundschafter, Musketier, Pikenier, Armbrustschütze, Plänkler, Grenadier, Feldscher, Husar, Dragoner, Feldgeschütz, Mörser | Söldner, alle Schiffe |
| Bauen | Vorschau, Platzprüfung, Mehrfachbau, Reparatur, Warteschlangen, Sammelpunkte, ziehbare Mauern mit automatischem Anschluss, Tore, verriegelbare Tore, Einquartierung mit Alarmglocke | Begehbare Mauern |
| Computergegner | Mehrere Gegner und Verbündete, Diplomatie, Wirtschaft, Basisbau, Konter, Wellen, Rückzug, Verteidigung, Durchbruch durch Mauern, Stadtmauer ab der Festungszeit (Mittel und Schwer, nicht Nordmark), Handelsposten, eigene Spielweise je Anführer, 3 Stufen | Einflusskarten. Die Gegner kennen die Karte und brauchen keine Aufklärung. |
| Oberfläche | Runde Minimap, HUD, Kontrollgruppen, Tooltips, Warnungen, Statistik, Spielstände, Missionsziele, Diplomatie | Technologiebaum, Wiederholungen, Szenario-Editor |
| Technik | WebGL 2, Three.js, Instancing, Objektpools, fester Takt mit Interpolation, automatische Grafikstufe, Mehrspieler über einen Link | Web Workers, WebGPU |

## Sandbox

Eigene Seite im Hauptmenü mit 13 Spielarten: Freies Bauen, Überleben, Gottsimulator, Zivilisationen, Schlachtsimulator, Weltenbauer, Städtebau, Wirtschaft, Computer gegen Computer, Zuschauer, Katastrophen, Ewiger Krieg, Szenario-Editor. Jede ist nur ein Startpunkt, alle Werkzeuge stehen immer bereit. Es gibt weder Sieg noch Niederlage; eigene Ziele und Ereignisse legt man im Feld „Szenario“ fest.

Leiste rechts: Gelände, Natur, Gebäude, Truppen, Auswahl bearbeiten, Völker (bis zu acht), Diplomatie, Göttliche Macht, Wetter und Zeit, Regeln, Schlacht, Szenario, Beobachten, Welt.

| Taste | Wirkung |
| --- | --- |
| Strg + Z, Strg + Y | Rückgängig, Wiederholen (60 Schritte) |
| [ und ] | Pinsel kleiner, größer |
| R | Gebäude oder Formation drehen |
| Entf | Auswahl löschen |
| F6, Umschalt+F9 | Schnell speichern, schnell laden |
| F11 | Oberfläche aus- und einblenden |
| Esc | Werkzeug oder Kamera verlassen |

Gebäude drehen, Löschen und Ausblenden folgen der Tastenbelegung unter „Optionen“.

Tempo von 0,1× bis 50×. Hohe Stufen laufen so schnell, wie der Rechner es schafft.

- `src/sim/sandbox.js`: Zustand `sim.sb`, alle Befehle (`{ c: 'sb', do: … }`), Wetter, Katastrophen, Aufstieg und Fall
- `src/render/sky.js`: Licht, Niederschlag, Blitze, Meteore, Brände
- `src/ui/sandbox.js`, `src/ui/worlds.js`: Oberfläche, Weltenspeicher (IndexedDB), Dateien

Nicht enthalten: Schiffe und Seeschlachten, Temperaturfolgen, ein Technologie-Editor, frei schreibbares Verhalten der Computergegner, Videoaufzeichnung und Teilen über das Internet (Welten und Karten gibt man als Datei weiter).

## Wohnhäuser

Jedes Wohnhaus ist ein Einzelstück: sechs Grundrisse je Zeitalter, dazu eigene Maße, Wand-, Dach- und Balkenfarben, die Hälfte davon seitenverkehrt (`hausArt` in `src/render/gebaeude.js`). Es behält sein Aussehen auch nach dem Laden und wird bei jedem Aufstieg in der neuen Bauweise umgebaut.

## Musik

Die Musik entsteht im Spiel selbst, ohne Audiodateien, und wiederholt sich nicht als feste Schleife.

- `src/music/voices.js`: zwölf berechnete akustische Instrumente und der Saalklang, `bake.js` erzeugt sie im Hintergrund
- `src/music/score.js`: `Mood` liest Blüte (Technik, Bevölkerung, Wohlstand) und Kampfgeschehen, `Composer` schreibt daraus Takt für Takt Noten; `ENTRY` legt fest, wann ein Instrument einsetzt
- `src/music/player.js`: spielt die Noten; Lautstärke unter „Optionen“, Seite „Sound“, im Hauptmenü und im Pausenmenü

## Klangwelt

Alle Geräusche werden beim Start im Hintergrund berechnet (134 Klänge und Klangflächen, 557 Fassungen). Es sind keine Aufnahmen.

- `src/audio/foley.js`: Klangbibliothek aus Stoß, Material, Luft und Bruchstücken; Kehlmodell für Rufe und Tiere. `bake.js` rechnet im Worker, das Wichtigste zuerst
- `src/audio/mixer.js`: Regeln ohne Web Audio: Lautstärke, Reichweite und Zoomgrenze je Klang (`DEF`), Stimmgrenzen (`LIMITS`), Bündelung gleicher Klänge, Abwechslung
- `src/audio/engine.js`: Busse für Geräusche, Stimmen und Umgebung, Raumklang nach Kamera, Kompressor. `at(name, x, z)` spielt an einem Ort, `play(name)` in der Oberfläche, `say(art, volk)` lässt Einheiten antworten
- `src/audio/world.js`: `Soundscape` liest Wald, Wasser, Siedlung, Tageszeit, Wetter und Gefechte um die Kamera; Schritte und Hufe folgen der Laufanimation

Eigene Aufnahmen ersetzen berechnete Klänge: Dateien nach `public/klang/` legen und in `liste.json` eintragen, z. B. `{ "musket": ["musket1.ogg", "musket2.ogg"] }`. Die Namen stehen in `SOUNDS` und `LOOPS`.

Einen neuen Klang braucht es an zwei Stellen: das Rezept in `SOUNDS` und die Regel in `DEF`. Ein Test prüft, dass beide zusammenpassen.
