# Wenn etwas nicht klappt

| Was passiert | Ursache und Lösung |
|---|---|
| Seite lädt sehr lange oder „Spielserver nicht erreichbar“ | Der Server schläft. Etwa eine Minute warten, dann neu laden. |
| Eine Änderung ist nicht zu sehen | Es fehlt der Deploy: Render → `pug-race` → Manual Deploy → Deploy latest commit. Die „Fassung“ unten in der Lobby muss dem neuesten Commit entsprechen. |
| „Die Kartendaten dieses Geräts passen nicht zum Server“ | Das Gerät hat noch die alte Fassung. Seite neu laden. |
| Beitreten klappt nicht | WLAN prüfen, `/netcheck.html` öffnen. Ist „Echtzeit-Verbindung“ rot, blockiert das Schulnetz WebSocket. |
| „Der Raum ist voll“ | Es sind schon 40 Personen verbunden. |
| „Das Spiel läuft jetzt in einem anderen Tab weiter“ | Dasselbe Spiel ist zweimal offen. Den alten Tab schließen oder hier neu laden. |
| Kind heißt plötzlich „Ali 2“ | „Ali“ ist schon da. In der Spielerliste ✏️ antippen. |
| Es ruckelt | Lobby → Grafik → „Sparsam“, „Minimal“ oder 2D. Stromsparmodus des iPads ausschalten, er halbiert die Bildrate. |
| Das Spiel ist von selbst auf 2D gesprungen | Das Gerät schafft auch die kleinste Stufe nicht. Knopf „3D“ oben schaltet zurück. |
| Neigen lenkt nicht | iPad: Seite neu laden, „Neigen“ wählen und den Bewegungssensor erlauben. |
| Auto lenkt beim Neigen immer in eine Richtung | Das Gerät beim Start gerade halten, diese Haltung gilt als „geradeaus“. |
| Knöpfe liegen falsch | Lobby → „Tasten verschieben“ → Zurücksetzen. |
| Kein Ton | Einmal auf den Bildschirm tippen, 🔊 prüfen, Stummschalter des iPads prüfen. |
| Bildschirm schaltet sich ab | Vor iPadOS 16.4 kann das Spiel das nicht verhindern: in den Einstellungen die automatische Sperre verlängern. |
| Name und Steuerung sind beim nächsten Mal weg | Safari speichert in diesem Modus nichts (privater Tab oder „Alle Cookies blockieren“). Das Spiel funktioniert trotzdem. |
| Eigenes Modell erscheint nicht | Auf `/modell.html` prüfen: Dateiname, Größe, Format. Danach deployen. |
| Gesamtwertung ist weg | Sie liegt nur im Arbeitsspeicher. Einschlafen oder ein Deploy löscht sie. |
| Lehrkraft-Passwort vergessen | Render → `pug-race` → Environment → `HOST_PASSWORD` neu setzen. |

**Voraussetzungen:** iPadOS 16.4 oder neuer, sonst ein aktueller Chrome, Edge, Firefox oder Safari.

**Fehler melden:** Bildschirmfoto mit der „Fassung“, dazu Gerät, Modus und was kurz vorher passiert ist. Hilfreich ist auch „Ergebnis kopieren“ auf `/netcheck.html`.
