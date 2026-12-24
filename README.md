# Ustinov-Rennen 3D

Mehrspieler-Rennspiel im Browser für eine ganze Klasse (bis 40 Personen). Gefahren wird auf den echten Straßen rund um die Peter-Ustinov-Gesamtschule in Monheim am Rhein, mit echten Gebäudeformen und selbst gebauten Blender-Fahrzeugen. Es läuft ohne Installation auf iPad, Handy und PC.

| | Adresse |
|---|---|
| **Kinder** | https://pug-race.onrender.com |
| **Lehrkraft** (Rennleitung und Tafel) | https://pug-race.onrender.com/host.html |
| **Allein fahren** | https://pug-race.onrender.com/?solo |
| **Eigene Blender-Modelle prüfen** | https://pug-race.onrender.com/modell.html |
| **Schulnetz und Gerät testen** | https://pug-race.onrender.com/netcheck.html |

Der kostenlose Server schläft nach Leerlauf ein. Der erste Aufruf dauert dann etwa eine Minute, also vor der Stunde einmal öffnen.

## Was geht

- **Rennen** auf fünf Strecken (0,9 bis 2,5 km), einzeln, als **Team-Rennen** (Rot gegen Blau) oder als **Staffel** mit bis zu zehn Teams
- **Fußball** im Ustinov-Stadion und ein **Übungsplatz**, auch zum Warten in der Lobby
- Items, Hindernisse, Fußgänger, Lehrer-Effekte, Siegerehrung, Gesamtwertung über mehrere Rennen
- 3D mit automatischer Anpassung an das Gerät, dazu eine einfache 2D-Ansicht für alte Geräte
- Eigene Fahrzeuge, Gegenstände und Gebäude aus Blender

## Anleitungen

| Datei | Für wen |
|---|---|
| [docs/LEHRKRAFT.md](docs/LEHRKRAFT.md) | Ablauf einer Stunde, alle Einstellungen, Tafelansicht |
| [docs/SPIELREGELN.md](docs/SPIELREGELN.md) | Strecken, Items, Modi, Punkte, Steuerung |
| [docs/BLENDER.md](docs/BLENDER.md) | AG: eigene Fahrzeuge und Gebäude ins Spiel bringen |
| [docs/FEHLERHILFE.md](docs/FEHLERHILFE.md) | Wenn etwas nicht klappt |
| [docs/TECHNIK.md](docs/TECHNIK.md) | Aufbau des Codes, Tests, Veröffentlichung |
| [docs/RECHTE.md](docs/RECHTE.md) | Datenquellen, Lizenzen, Datenschutz, offene Punkte |
| [CHANGELOG.md](CHANGELOG.md) | Was sich geändert hat |

## Änderungen online bringen

1. Datei auf GitHub ändern oder hochladen und mit „Commit changes“ speichern.
2. Auf [dashboard.render.com](https://dashboard.render.com) den Dienst `pug-race` öffnen → **Manual Deploy → Deploy latest commit**.
3. Prüfen: Unten in der Lobby steht „Fassung“ mit der Kennung des Commits. Sie muss mit dem neuesten Commit auf GitHub übereinstimmen.

## Auf dem eigenen Rechner

Braucht [Node.js](https://nodejs.org) 20 bis 24.

```
npm install
npm start          # http://localhost:8080 und http://localhost:8080/host.html
npm test           # alle Tests, etwa 2 Minuten
```

Ohne die Umgebungsvariable `HOST_PASSWORD` gibt der Server beim Start ein zufälliges Lehrkraft-Passwort aus. Passwörter gehören nie in dieses Repository.
