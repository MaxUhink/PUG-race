# Anleitung für die Lehrkraft

## Vor der ersten Stunde

1. Auf einem Schul-iPad im Schulnetz `/netcheck.html` öffnen. Alle Punkte sollten grün sein. Rot bei „Echtzeit-Verbindung“ heißt: Die Schul-IT muss WebSocket (wss) für die Spieladresse erlauben.
2. Auf demselben iPad `/?solo` fahren und oben links Bilder pro Sekunde und Grafikstufe ansehen. Ab etwa 30 wirkt es flüssig.
3. Tipp für iPads: Spiel in Safari öffnen → Teilen → **Zum Home-Bildschirm**. Dann startet es ohne Browserleisten.

## Ablauf einer Stunde

1. **5 Minuten vorher** die Spieladresse einmal öffnen, damit der Server wach ist.
2. **Tafel:** `/host.html` öffnen und das Passwort eingeben.
3. **Kinder** scannen den QR-Code, geben einen Namen ein und wählen Farbe, Fahrzeug und Steuerung. Wer wartet, kann auf dem **Übungsplatz** fahren.
4. Modus und Strecke wählen → **Rennen starten**. Die Tafel wechselt von selbst zur Live-Ansicht.
5. Nach der Siegerehrung **Neue Runde – zurück zur Lobby**.

Nachzügler können jederzeit beitreten und starten hinten. Fällt das WLAN kurz aus, kommt das Kind von selbst an seinen Platz zurück: im Rennen jederzeit, in der Lobby innerhalb von 30 Sekunden.

## Einstellungen

| Einstellung | Wirkung |
|---|---|
| Tempo der Fahrzeuge | 80 bis 120 %. Für Jüngere 80 oder 90 %. |
| Autos untereinander | berühren sich (prallen weich ab) oder fahren durcheinander durch |
| Strecke, Runden | fünf Strecken, 1 bis 20 Runden |
| Hindernisse | wenig, mittel, viel: Absperrungen, PUG-Logos und Fußgänger |
| Items auf der Strecke | wenig (50 %), mittel, viel (150 %) |
| Team-Rennen | Rot gegen Blau, Punkte siehe [Spielregeln](SPIELREGELN.md) |
| Staffel | 3, 4 oder 5 Personen pro Team oder automatisch |
| Teams | zufällig, Kinder wählen selbst (Tausch nur mit Zustimmung) oder Lehrkraft teilt ein. In der Spielerliste auf den Team-Punkt tippen setzt jemanden um. |
| Startaufstellung | wer im letzten Rennen vorn lag, startet hinten |
| Fußball: Spielende | nach 1 bis 15 Minuten oder bei 1 bis 15 Toren |

Bei zufälligen Teams gleicht das Spiel beim Start wieder aus, wenn inzwischen jemand gegangen ist.

## Während des Spiels

- **⏩ Doppeltes Tempo** (5 s), **🐌 Halbes Tempo** (3 s), **🚀 Raketen für alle**, **💥 Rempeln** (3 s); beim Fußball **⚽ + Ball / − Ball** (1 bis 5 Bälle).
- **Rennen beenden** wertet alle, die noch fahren, nach ihrem Fortschritt.
- **2D/3D** oben rechts: 2D, falls der Tafelrechner ruckelt. **Esc** führt zurück zur Rennleitung, das Rennen läuft weiter.
- Ist die Hälfte der Klasse in der zweiten Hälfte der letzten Runde, startet ein Zeitlimit (je nach Strecke 44 bis 110 s bei 100 % Tempo). So wartet niemand lange auf die Letzten.

## Namen, Sprüche, Ordnung

- ✏️ benennt um, ✕ entfernt. Entfernte Kinder können neu beitreten.
- **Siegersprüche** erscheinen erst nach deiner Freigabe und nur bei den ersten drei.
- Besser Vornamen oder Spitznamen verwenden, siehe [Datenschutz](RECHTE.md#datenschutz).

## „Läuft es flüssig?“

Während der Fahrt melden die Geräte alle 8 Sekunden Bilder pro Sekunde, Ruckler, Grafikstufe, Gerätetyp und Bildschirmgröße. Nur du siehst das, gespeichert wird nichts. **Liste kopieren (ohne Namen)** eignet sich zum Weitergeben.
Steht ein Gerät auf 🔴: In der Lobby dieses Geräts unter „Grafik“ die Stufe „Sparsam“, „Minimal“ oder 2D wählen.

## Passwort

- Ändern: Render → Dienst `pug-race` → **Environment** → `HOST_PASSWORD` → speichern. Render startet den Dienst dann neu.
- Nach 10 falschen Versuchen ist die Anmeldung 30 Sekunden gesperrt. Wer schon angemeldet ist, bleibt es.
- Für das 2D-Spiel ein anderes Passwort nehmen.
