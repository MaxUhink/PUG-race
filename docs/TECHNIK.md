# Technik

## Aufbau

```
server.mjs             Webserver (public/) und WebSocket /ws, Takt 15 Hz
server/room.mjs        Raum: Lobby, Rennen, Prüfung der Positionen, Runden, Items, Wertung, Rechte der Lehrkraft
server/soccer.mjs      Fußball: Ball, Tore, Fähigkeiten
server/relay.mjs       Staffel: Teilstrecken, Übergabe
server/packung.mjs     Inhaltskennung und packbare Dateitypen
public/index.html      Kinder (Lobby und Spiel)         → src/client/main.mjs
public/host.html       Lehrkraft (Rennleitung, Tafel)   → src/client/host.mjs
public/modell.html     Modell-Prüfer                    → src/client/modell.mjs
public/netcheck.html   Netz- und Gerätetest (eigenständig)
public/src/shared/     Spiellogik ohne Bildschirm, läuft im Browser und auf dem Server
public/src/client/     nur Browser
public/vendor/         Three.js r170 (unverändert)
scripts/, werkzeug/, blender/   Daten holen, Texturen und Fahrzeuge erzeugen
test/                  Tests ohne Zusatzpakete
```

Kein Build-Schritt: Die Dateien in `public/` werden so ausgeliefert, wie sie im Repository liegen.

| Gemeinsam (`shared/`) | |
|---|---|
| `config` | Straßenbreiten, Fahrphysik, Strecken |
| `osm`, `world` | OpenStreetMap-Daten umwandeln, Straßen und Hindernisse mit schneller Suche |
| `course` | Rundkurs, Checkpoints, Absperrungen, Schikanen, Schleichwege |
| `sim` | Fahrphysik und Rundenzählung |
| `items`, `places`, `arena`, `teams`, `geometry` | Items, Orte und Fußgänger, Stadion, Teams, Geometrie |

| Browser (`client/`) | |
|---|---|
| `session` | eigenes Auto simulieren, andere nachführen |
| `net`, `mapsource`, `speicher` | Verbindung, Karte laden, Ersatz bei gesperrtem Browser-Speicher |
| `input`, `layout`, `zoom`, `sicht`, `wach` | Eingabe, verschiebbare Tasten, Kamerastufe, sichtbarer Ausschnitt, Bildschirm wach halten |
| `render3d`, `welt3d`, `gruen`, `parken`, `stoffe` | 3D: Spiel, Straßen und Häuser, Bäume, parkende Autos, Oberflächen und Himmel |
| `models3d`, `blender`, `objekte`, `ortswahl`, `vorschau` | Fahrzeuge und eigene Modelle |
| `render`, `scenery`, `vehicles`, `minimap` | 2D-Ansicht und Minikarte |
| `podium`, `podium3d`, `audio`, `messung`, `ustinov` | Siegerehrung, Töne, Bildraten-Messung, Sprüche |

## Wer rechnet was

- **Browser:** simuliert nur das eigene Fahrzeug (60 Schritte pro Sekunde, sofortige Reaktion) und meldet 15-mal pro Sekunde die Position. Andere Fahrzeuge werden weich nachgeführt.
- **Server:** prüft Sprünge und Tempo, zählt Checkpoints und Runden, entscheidet über Items, Treffer, Bälle, Tore und Platzierung.
- Strecke, Hindernisse und Item-Boxen berechnen beide Seiten aus denselben Daten. Beim Start vergleicht das Gerät eine **Signatur**. Passt sie nicht, kommt „Bitte Seite neu laden“.
- Die Physik im Browser lässt sich mit Fachwissen manipulieren. Der Server begrenzt das nur grob. Für eine Klasse reicht das, für Wettkämpfe nicht.

Welt-Koordinaten in Metern: x = Osten, y = Süden, Nullpunkt 51,09588 N / 6,89933 O.

## Nachrichten (JSON über /ws, Feld `t`)

| Vom Gerät | |
|---|---|
| `join` `profile` `team` `swapreq` `swapans` | Beitreten, Profil, Teamwahl, Tausch |
| `p` | Position und Tempo; `tp` = zurück zum Checkpoint |
| `use` `bh` `jmp` `ab` `shoot` | Item, Absperrung berührt, Fußball-Aktionen |
| `perf` `ping` | Bildrate, Netz-Test |
| `host`, dann `setup` `start` `end` `lobby` `fx` `ball` `kick` `rename` `say` `setteam` `shuffle` `resetTotals` | nur Lehrkraft |

| Vom Server | |
|---|---|
| `welcome` `lobby` `start` `results` `tolobby` | Ablauf |
| `s` | Zustand 15-mal pro Sekunde. Merkmale je Fahrzeug: 1 schleudert, 2 Boost, 4 im Ziel, 8 Rammbock/Schild, 16 Stern, 32 Raketentreffer, 64 springt, 128 wartet (Staffel), 256 Verbindung weg |
| `reset` `fx` `ev` `pinfo` `weg` | Versetzen, Effekt, Meldung, Spieler neu/umbenannt, Spieler entfernt |
| `ersetzt` `kicked` `error` `hostok` `hostdenied` `perf` `pong` | Sonstiges |

## Zuverlässigkeit

- Jeder Tab hat eine zufällige Kennung. Damit kommt ein Kind nach einem Aussetzer an seinen Platz zurück (Rennen: jederzeit, Lobby: 30 s).
- Nach 3 s ohne Verbindung ist ein Fahrzeug kein Hindernis mehr. Tote Verbindungen erkennt der Server nach 10 bis 20 s.
- Die Lobby erscheint, bevor die Karte geladen ist. Beginnt das Rennen früher, sammelt das Gerät die Nachrichten.
- Nach einem Deploy lädt sich eine offene Lobby selbst neu und tritt wieder bei.
- Grenzen: 40 Personen, 60 Nachrichten pro Sekunde und Verbindung, 2 KB je Nachricht, 10 Passwortversuche.

## Laden und Leistung

- `scripts/packen.mjs` läuft nach `npm install` (auch auf Render) und legt gepackte Fassungen in `.gepackt/` ab. Der Server erkennt sie an der Inhaltskennung. Fehlen sie, packt er selbst mit gzip.
- Unveränderte Dateien beantwortet der Server mit 304.
- `npm run vorladen` trägt die Modulliste in die HTML-Seiten ein. **Nach jedem neuen oder umbenannten Modul ausführen**, der Test `dateien` erinnert daran.
- Grafikstufen Hoch, Mittel, Sparsam, Minimal: „Automatisch“ misst in der Lobby das echte Tempo des Geräts und schaltet im Rennen bei Rucklern zurück. „Hoch +“ zeichnet schärfer. Unter etwa 11 Bildern pro Sekunde auf der kleinsten Stufe wechselt das Spiel auf 2D.

Gemessen am 24.12.2026 mit gedrosselter Leitung (8 Mbit/s, 80 ms):

| | vorher | nachher |
|---|---|---|
| Lobby bedienbar | 3,1 s | 1,0 s |
| Karte fertig | 3,1 s | 2,1 s |
| Lobby bei 1,6 Mbit/s | 10 s | 3 s |
| Datenmenge bis dahin (ohne 3D-Bilder) | 1,76 MB | 0,4 MB, mit Karte 1,46 MB |

30 simulierte Fahrer: Server unter 5 % eines Kerns, rund 170 MB Arbeitsspeicher, etwa 10 KB/s je Gerät.

## Tests

```
npm test                    alle, etwa 2 Minuten
npm test -- soccer relay    Auswahl
npm run lint                Codeprüfung, vorher einmal: npm install --no-save eslint@9 @eslint/js@9 globals@15
npm run check               Computerfahrer fahren alle Strecken ab
```

GitHub führt Tests und Codeprüfung bei jedem Push aus (Reiter **Actions** → „Tests“). Render wartet nicht darauf, deshalb vor dem Deploy kurz nachsehen.

## Veröffentlichung

Render-Dienst `pug-race`, beschrieben in `render.yaml`. Umgebungsvariable `HOST_PASSWORD` im Render-Dashboard setzen, nie im Code. `RENDER_GIT_COMMIT` setzt Render selbst, daraus entsteht die „Fassung“.

## Daten erneuern

| Datei | Befehl |
|---|---|
| `public/map_data.json` (OpenStreetMap) | `npm run fetch-map`. Danach `npm test` und `npm run check`, weil sich Strecken ändern können. |
| `public/buildings3d.json` (Geobasis NRW) | GitHub → Actions → „3D-Gebäude laden“ → Run workflow |
| `public/places.json` | von Hand: `name`, `typ`, `lat`, `lon`, `strasse`, `sicher`. Typen: `zebrastreifen`, `grundschule`, `kindergarten`, `baecker` (Boost-Box), `kiosk` (Raketen-Box), `kirche`, `haltestelle`. Es zählen Orte bis 26 m neben der Strecke. |
| `public/facades.json` | von Hand, siehe [BLENDER.md](BLENDER.md#fassaden-der-häuser) |
| `public/assets/tex/` | `werkzeug/texturen.py`, Himmel mit `werkzeug/himmel.c` und `himmel.py` |

Der Neubau an der Falkenstraße (2026) fehlt in den Landesdaten noch. Er entsteht in `welt3d.mjs` aus dem OSM-Grundriss (`NEUBAU_ID`) nach Fotos der AG.
