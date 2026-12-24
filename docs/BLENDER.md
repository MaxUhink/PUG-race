# Eigene Modelle aus Blender

Die Seite [/modell.html](https://pug-race.onrender.com/modell.html) zeigt eine `.glb`-Datei so, wie sie im Spiel aussieht, und meldet Probleme. Die Datei bleibt dabei auf deinem Gerät.

**Export in Blender:** Datei → Exportieren → glTF 2.0 → Format „glTF Binary (.glb)“, „Modifikatoren anwenden“ an, „Komprimierung“ aus.

## Fahrzeuge

| Regel | Warum |
|---|---|
| Vorne ist +X oder −Y | sonst fährt es seitwärts. Größe, Mitte und Boden passt das Spiel selbst an. |
| Material `Lack` | bekommt die Farbe des Kindes |
| jedes Rad ein eigenes Objekt, Name beginnt mit `Rad` | dreht sich und lenkt |
| Tiere: `Bein_1` … `Bein_4`, `Schweif` | bewegen sich |
| höchstens 3 MB und 20 000 Dreiecke, besser unter 500 KB und 8 000 | bis zu 30 Fahrzeuge gleichzeitig |

1. Auf `/modell.html` prüfen und unter dem vorgeschlagenen Namen speichern. Der Name bestimmt, welches Fahrzeug ersetzt wird: `auto`, `sport`, `moto`, `scooter`, `bike`, `horse`, `squirrel`, `snail`.
2. Auf GitHub nach `public/models/` hochladen.
3. Auf Render **Manual Deploy → Deploy latest commit**.

Das Fahrverhalten ist für alle Fahrzeuge gleich. Kaputte oder zu große Dateien übergeht das Spiel, dann fährt das eingebaute Fahrzeug. Zurück zum alten Modell: auf GitHub im Verlauf der Datei die frühere Fassung wiederherstellen.

## Gegenstände und Gebäude

1. Auf `/modell.html` oben **Objekt für die Schulwelt** wählen und die Datei laden. 1 Einheit in Blender = 1 m.
2. Auf der Karte die Stelle antippen, Drehung einstellen. „Ersetzt das Gebäude“ blendet das alte Haus dort aus.
3. Speichern. Der Dateiname enthält die Stelle, bitte nicht ändern: `tischtennis_152_-20_90.glb` = Name, x, y, Drehung.
4. Nach `public/models/objekte/` hochladen, dann deployen.

Höchstens 20 Objekte, möglichst höchstens 8 Materialien. Angestoßen wird nur an Gebäudeumrissen der Karte, durch andere Objekte fährt man hindurch. Also neben die Strecke stellen. Löschen der Datei entfernt das Objekt.

## Vorlagen

| Datei | Inhalt |
|---|---|
| `public/models/beispiel.glb` | einfaches Auto zum Umbauen (Importieren → glTF) |
| `blender/beispielauto.py` | Skript, das dieses Auto baut (Arbeitsbereich „Scripting“) |
| `blender/beispielobjekt.py` | Skript für eine Tischtennisplatte |
| `blender/fahrzeuge.py` | baut alle acht mitgelieferten Fahrzeuge neu |

Die zwei Tischtennisplatten auf dem Schulhof sind Beispiele. Zu jedem mitgelieferten Fahrzeug liegt in `public/models/fern/` eine einfache Fassung für große Entfernung. Für eigene Fahrzeuge ist sie nicht nötig. `werkzeug/glb_klein.py` verkleinert Dateien.

## Fassaden der Häuser

`public/facades.json`: je Straße optional `klinker` (Anteil 0 bis 1), `putzfarben` und `klinkerfarben` als `#rrggbb`. Leere Einträge bedeuten Zufall. Beispiel steht in der Datei.
