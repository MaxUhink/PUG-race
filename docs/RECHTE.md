# Rechte, Quellen, Datenschutz

Kein Rechtsrat. Im Zweifel Schulleitung oder Datenschutzbeauftragte fragen.

## Noch zu klären

- [ ] **Porträt von Peter Ustinov** (`public/assets/ustinov.jpg`): Quelle und Nutzungsrecht sind nicht bekannt. Es ist über das Spiel und dieses Repository öffentlich abrufbar. Entweder Herkunft und Erlaubnis hier eintragen oder das Bild ersetzen. Eine andere Datei mit demselben Namen genügt.
- [ ] **Schullogo** (`pug-logo.webp`, `pug-ring.webp`): Zustimmung der Schule für die Nutzung im Spiel festhalten.
- [ ] **Lizenz für den eigenen Code:** Es ist keine festgelegt. Ohne Lizenz dürfen andere den Code ansehen, aber nicht weiterverwenden. Soll das erlaubt sein, wäre MIT üblich.

## Daten und Programme anderer

| Was | Quelle | Bedingung |
|---|---|---|
| Straßen, Umrisse, Sportplätze (`map_data.json`) | © OpenStreetMap-Mitwirkende | [ODbL 1.0](https://www.openstreetmap.org/copyright), Nennung steht unten im Spiel |
| Gebäudeformen und Dachfarben (`buildings3d.json`) | Geobasis NRW (LoD2, Luftbild) | [Datenlizenz Deutschland – Zero – 2.0](https://www.govdata.de/dl-de/zero-2-0), keine Nennung nötig, trotzdem im Spiel genannt |
| Three.js r170 und zwei Zusatzmodule (`public/vendor/`) | three.js authors | MIT, Text in `public/vendor/LIZENZ-three.txt` |
| `ws`, `qrcode` (Server) | npm | MIT, Text jeweils im Paket |

Aus Google Maps und Street View wurden keine Bilder, Farben oder Maße übernommen.

## Selbst gemacht

Texturen, Himmel, Fahrzeuge, Töne, Spielsymbol und 2D-Zeichnungen sind mit den Skripten in `werkzeug/` und `blender/` oder im Code erzeugt. Die Sprüche in der Sprechblase sind erfunden und im Spiel als „kein echtes Zitat“ gekennzeichnet.

Orte in `places.json` sind öffentlich sichtbare Einrichtungen rund um die Schule. Parkende Autos und Hausfarben sind erfunden und zeigen nichts Echtes.

## Datenschutz

- **Auf dem Server** liegen nur im Arbeitsspeicher: eingegebener Name, Farbe, Fahrzeug, Siegerspruch, Spielergebnis, Bildrate mit Gerätetyp und Bildschirmgröße. Es gibt keine Datenbank, ein Neustart löscht alles.
- **Im Serverprotokoll** stehen nur Abläufe (Rennen gestartet, Tor gefallen), keine Namen.
- **Auf dem Gerät** speichert der Browser Name, Farbe, Fahrzeug, Steuerung, Grafikstufe und eine zufällige Kennung. Vornamen oder Spitznamen genügen.
- **Dritte:** Das Spiel lädt nichts von fremden Servern, keine Werbung, keine Statistik. Ausnahme: Fehlt `map_data.json`, holt der Browser die Karte von OpenStreetMap.
- **Hosting:** Render (USA) verarbeitet beim Aufruf die IP-Adressen. Die Serverregion steht im Render-Dashboard. Ob das für den Unterricht genügt, entscheidet die Schule.
- Fotos mit erkennbaren Personen gehören nicht in dieses Repository.
