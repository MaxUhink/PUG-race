# Ustinov-Rennen 3D

Eigenständige 3D-Version des Ustinov-Rennens (Mehrspieler-Rennspiel im Browser auf dem echten Straßennetz um die Peter-Ustinov-Gesamtschule Monheim). Das 2D-Spiel liegt unverändert im Repository `ustinov-race`.

**Stand: Ausbaustufe 3 (alle Modi in 3D).** Rennen, Team-Rennen, Fußball im Ustinov-Stadion (Tribünen, Banden, Tore mit Netz, Flutlicht, rollender Ball mit gelber Markierung) und Übungsplatz (Pylonen, Übungsautos) laufen in 3D, ebenso die Tafelansicht (Strecke: kreisende Kamera, Stadion: fester Fernsehblick) und das Siegerpodest. Verfolgerkamera (👀) und Cockpit (🎥), Kamera-Anflug im Countdown, echte Gebäude (siehe unten), automatische Grafikstufen. Geräte ohne WebGL spielen automatisch in 2D.

Technik: Three.js (`public/vendor/three.module.js`, r170), 3D-Darstellung in `public/src/client/render3d.mjs` und `models3d.mjs`. Spiellogik, Server, Lobby und Rennleitung sind aus dem 2D-Spiel übernommen.

**Echte Gebäude:** `public/buildings3d.json` enthält das 3D-Gebäudemodell LoD2 (echte Höhen und Dachformen) und Dachfarben aus dem Luftbild, beides von Geobasis NRW unter der Datenlizenz Deutschland – Zero – Version 2.0. Neu laden: GitHub → Actions → „3D-Gebäude laden“ → Run workflow (Skript `scripts/fetch-buildings.mjs`). Fassaden gibt es nicht als offene Daten: Putz, Klinker und Garagen werden als Typen gezeichnet (zufällig verteilt, Schulgebäude orange). Gebäude ohne LoD2-Daten werden wie bisher aus OpenStreetMap geschätzt. Gefahren und gestoßen wird weiter an den OSM-Grundrissen.

**Grafik (Dezember 2026):** Alle acht Fahrzeuge kommen aus Blender (`blender/fahrzeuge.py` baut sie neu, je mit einfacher Fassung für die Ferne in `public/models/fern/`). Straßen, Pflaster, Klinker, Putz, Dachpfannen, Laub und Fenster sind selbst erzeugte Texturen (`werkzeug/texturen.py`), der Wolkenhimmel kommt aus `werkzeug/himmel.c` + `himmel.py` – keine fremden Bilder, keine Google-Daten. Code: `welt3d.mjs` (Straßen, Bordsteine, Häuser), `gruen.mjs` (Bäume, Hecken, Zäune, Laternen), `stoffe.mjs` (Oberflächen, Himmel, Spiegelung). Hecken, Zäune, Bäume und Laternen sind nur Optik, man fährt hindurch.
**Fahrgefühl (nur Optik):** Vorderräder lenken ein, Autos neigen sich, Zweiräder legen sich in die Kurve, Driften und Vollbremsungen hinterlassen Reifenspuren. Sportplätze entstehen aus der OSM-Karte mit Linien, Toren und Körben; die rote Laufbahn ist nach Augenmaß ergänzt.
**Belastung (24.12.2026, eigener Test):** 30 simulierte Fahrer: Server unter 5 % eines Kerns, Takt 66–72 ms, ca. 10 KB/s je Gerät. Erstes Laden ca. 4,5 MB je Gerät, Modelle werden mit `werkzeug/glb_klein.py` verkleinert.
**Zu langsames Gerät:** Schafft ein Gerät auch auf der kleinsten Stufe dauerhaft unter ca. 11 Bilder/s, schaltet das Spiel von selbst auf 2D (Spieler und Tafel). Auf der Tafel gibt es dafür oben rechts den Knopf 2D/3D.
**Tafelansicht:** gelbe Streckenlinie, vergrößerte Fahrzeuge, überlappende Namen werden ausgeblendet, beim Fußball ist das ganze Feld neben der Rangliste zu sehen.
**Eigene Objekte und Gebäude (Blender):** `/modell.html` → „Objekt für die Schulwelt“ → Datei wählen, Stelle auf der Karte antippen, speichern, nach `public/models/objekte/` hochladen. Der Dateiname `<name>_<x>_<y>_<drehung>.glb` enthält die Stelle; `_haus` am Ende ersetzt das Gebäude dort. Vorlage: `blender/beispielobjekt.py`. Angestoßen wird nur an Gebäudeumrissen der Karte. Die zwei Tischtennisplatten auf dem Schulhof sind Beispiele (Dateien löschen = weg).
**Läuft es flüssig?** Jedes Gerät meldet während der Fahrt alle 8 s Bilder/s, Ruckler, Grafikstufe, Gerätetyp und Bildschirmgröße. Nur die Lehrkraft-Seite zeigt sie, gespeichert wird nichts.
**Grafiktest in der Lobby (und vor dem Alleinfahren):** Bei „Automatisch“ misst das Gerät zuerst seinen Bildschirmtakt (Stromsparmodus: 30/s), zeichnet dann je Stufe gut 50 Bilder im normalen Takt und wählt die höchste flüssige Stufe. „Hoch +“ = Reserve vorhanden, schärferes Bild. In den ersten Sekunden nach dem Start wird nicht zurückgeschaltet, weil dann noch geladen wird.
**Bildschirm bleibt an:** solange man angemeldet ist (ab iPadOS 16.4). Nach mehr als 15 s Pause verbindet sich das Spiel neu.
**Fassung:** Unten in der Lobby und auf der Lehrkraft-Seite steht die Kennung des laufenden Commits (`/version.json`). Stimmt sie nicht mit dem neuesten Commit auf GitHub überein, fehlt der Deploy.
**Bildrate am eigenen Gerät:** Der Übungsplatz zeigt oben links Bilder/s und Grafikstufe.
**Parkende Autos:** stehen in Einfahrten neben der Strecke (`parken.mjs`), nur auf „Hoch“ und „Mittel“. Sie sind reine Dekoration, man fährt hindurch. Die Stellplätze sind erfunden, nicht aus der Karte.
**Grafikstufen:** Lobby → Grafik: Automatisch, Hoch, Mittel, Sparsam, Minimal oder 2D. „Automatisch“ schaltet bei Rucklern selbst zurück und merkt sich das je Gerät. Im Spiel wechselt der Knopf „2D/3D“ jederzeit.

**Eigene Fahrzeuge aus Blender:** Eine Datei `public/models/<art>.glb` ersetzt das eingebaute Fahrzeug (`auto`, `sport`, `moto`, `scooter`, `bike`, `horse`, `squirrel`, `snail`). Vorher unter `/modell.html` prüfen: Die Seite zeigt das Modell wie im Spiel und meldet Probleme. Regeln: vorne = +X oder −Y, Material `Lack` = Spielerfarbe, drehende Räder heißen `Rad…` (je Rad ein Objekt), Beine `Bein…`, Schweif `Schweif`; höchstens 3 MB und 20 000 Dreiecke, empfohlen unter 500 KB und 8 000. Fehlerhafte Dateien werden übergangen, dann fährt das eingebaute Fahrzeug. Beispiel: `public/models/beispiel.glb`, erzeugt mit `blender/beispielauto.py`. Lader: `public/src/client/blender.mjs`. Die Fahrphysik bleibt für alle gleich.

**Weitere Funktionen:**
- **Kollision an echten Grundrissen:** Gestoßen wird an den NRW-Grundrissen (Browser und Server gleich). Grundrisse, die überwiegend auf der (verbreiterten) Spielfahrbahn liegen, z. B. Carports, werden weder gezeichnet noch zum Hindernis.
- **Fassaden je Straße:** `public/facades.json` listet alle Straßen. Je Straße optional `klinker` (Anteil 0–1), `putzfarben`, `klinkerfarben`. Leere Einträge = Zufall.
- **Neigungssteuerung** (Handy/Tablet, Lobby → Steuerung „Neigen“): Gerät wie ein Lenkrad drehen; die Haltung beim Rennstart gilt als „geradeaus“. iPhone/iPad fragen einmal nach dem Bewegungssensor.
- **Einfache 2D-Ansicht** (Lobby → Grafik oder Knopf „2D“) für langsame Geräte; stürzt die 3D-Grafik ab, schaltet das Spiel automatisch auf 2D um.
- **Kurvenschilder:** Vor jeder Kurve (über ca. 23°) ein Vorwarnschild 45 m vorher am rechten Rand, eine rot-weiße Richtungstafel außen am Scheitel und ein schwebender Pfeil 14 m vorher.
- **PUG-Logos auf der Strecke:** runde Logo-Schilder (Radius 1,2 m) auf einer Fahrbahnhälfte, abwechselnd links/rechts, Abstand ca. 110 m (wenig: 220 m, viel: 75 m); nicht in Kurven, an Checkpoints oder Querungen. Nach der ersten Berührung prallt man ab, danach ist das Logo für einen selbst 3 s durchfahrbar (wird blass).
- **Fußgänger:** Schulkinder (Zebrastreifen, Kita, Grundschule) und ältere Menschen (Kirche, Bäcker, langsamer, mit Gehstock) queren die Fahrbahn; Berührung = kurz anhalten und drehen. Das „DU“-Schild erscheint nur im Countdown, damit es nichts voraus verdeckt.
- **Item-Boxen:** je Item eine eigene Farbe (⚡ gelb, 🚀 rot, 🌑 lila, 🐏 blau) für Würfel, Lichtsäule und Symbolschild; das Symbolschild wächst mit der Entfernung, damit es früh lesbar ist. Einsammel-Radius 3,6 m.
- **Leistung:** Häuser und Bäume in 200-m-Kacheln, weit entfernte werden nicht gezeichnet; Server liefert Dateien komprimiert und nur bei Änderung.

Render: eigener Dienst `pug-race` (https://pug-race.onrender.com, Blueprint `render.yaml`), eigenes `HOST_PASSWORD` setzen.

---

## Spielregeln und Ablauf (wie im 2D-Spiel)
## So läuft eine Stunde
1. **Vorher:** die Adresse des Render-Dienstes (z. B. `https://pug-race.onrender.com`) einmal aufrufen (der kostenlose Server schläft nach Leerlauf und braucht ca. 1 min zum Aufwachen).
2. **Lehrkraft (Tafel):** `/host.html` öffnen, Passwort eingeben, Strecke, Runden, Hindernisse (wenig/mittel/viel), Item-Dichte (50/100/150 %) und ggf. Startaufstellung wählen. Siegersprüche freigeben (✓) oder löschen (✕) – nur freigegebene erscheinen bei der Siegerehrung der ersten drei. Der QR-Code führt die Schüler zum Spiel.
3. **Schüler:** öffnen die Hauptadresse, geben Namen, Farbe, Fahrzeug (Auto, Sportwagen, Motorrad, E-Scooter, Fahrrad, Pferd, Eichhörnchen, Schnecke – nur Aussehen, alle fahren gleich) und optional einen Siegerspruch ein und warten in der Lobby. Optionen: Steuerungsart, Seiten tauschen, Karte dreht mit. Wer später kommt (oder den Browser geschlossen hat), steigt ins laufende Rennen ein – hinten bzw. mit seinem alten Fahrzeug.
4. **Start:** Countdown 3-2-1. Die Tafel zeigt die ganze Strecke mit allen Fahrern live (⛶ = Vollbild, Esc = zurück zur Rennleitung).
5. **Lehrer-Effekte während des Rennens:** ⏩ Doppeltes Tempo (5 s), 🐌 Halbes Tempo (3 s), 🚀 Raketen für alle, 💥 Rempeln (3 s: Fahrzeuge prallen voneinander ab), ⏹ Rennen beenden. In der Spielerliste: ✏️ umbenennen, ✕ entfernen.
6. **Ende:** wenn alle im Ziel sind, die Lehrkraft beendet, oder automatisch per **Zeitlimit**: Sobald die Hälfte der Fahrer auf der zweiten Hälfte der letzten Runde (oder im Ziel) ist, läuft ein Countdown von 30–110 s (je nach Streckenlänge: ca. 50 s pro km). In der Staffel startet er erst, wenn die Hälfte der Teams im Ziel ist, und läuft 60–160 s, sichtbar bei allen und auf der Tafel. Spätestens 120 s nach dem ersten Zieleinlauf ist ebenfalls Schluss. Nachzügler werden nach Fortschritt gewertet. Wer im Ziel ist, sieht die Übersicht. Danach Siegerehrung (Platz 3, 2, 1) auf allen Geräten, auf der Tafel mit Musik, mit Rennergebnis, schnellster Runde und Gesamtwertung. „Neue Runde“ führt zurück zur Lobby.
7. **Gesamtwertung:** Punkte 25-18-15-12-10-8-6-4-2, ab Platz 10 je 1 Punkt fürs Ankommen, nicht im Ziel 0. Zählt über alle Rennen, bis die Lehrkraft sie zurücksetzt (oder der Server neu startet). **Startaufstellung** (abschaltbar): Neue vorne, dann umgekehrte Reihenfolge des letzten Rennens.

## Modi (Rennleitung → Modus)
- **🏁 Rennen** – wie oben beschrieben.
- **⚽ Fußball im Ustinov-Stadion** (220 × 136 m, PUG-Logo im Mittelkreis): Team Rot (links) gegen Team Blau (rechts), Fahrzeuge in Teamfarbe.
  - Teams: zufällig · Kinder wählen selbst (danach fest; ein Team höchstens 1 Spieler mehr) · Lehrkraft teilt ein. Die Lehrkraft kann jederzeit umsetzen (🔴/🔵) oder neu mischen. Kinder können einem Spieler aus dem anderen Team einen Tausch anbieten – getauscht wird nur, wenn er zustimmt.
  - Spielende: nach Spielzeit (Minuten) oder bei Torzahl. Unentschieden nach Ablauf → Golden Goal.
  - Ball: wird nicht mehr mitgeführt, sondern durch Berühren weggekickt (Tempo und Winkel der Berührung bestimmen Weite und Richtung). Pässe von Mitspielern werden „angenommen“ (Ball bleibt beim Auto, zum Weiterdribbeln). Aufgeladener Schuss (PC: Leertaste, Maus: Mausrad, Touch: ⚽-Knopf; voll nach 1,2 s) nur mit Ball in Reichweite, mit leichter Zielhilfe zum Tor bzw. zu einem Mitspieler.
  - Sprung (🦘, 0,8 s, danach 2 s Pause): über andere Autos hinweg, springende Autos berühren Ball und Gegner nicht.
  - Fähigkeiten ohne Abklingzeit, aber mit je 2 Ladungen (PC zusätzlich Tasten 1/2/3): ⚡ Boost 3 s · 🚀 zielsuchende Rakete (trifft nur Gegner, 1 s Schleudern) · 🛡️ Schild 3 s (Gegner werden weggeschubst). Aufladestationen (6, punktsymmetrisch: je zwei pro Fähigkeit, Ecken und Seitenmitten) laden die zugehörige Fähigkeit im Stand auf (+1 pro Sekunde).
  - Mitspieler berühren sich nicht, Gegner prallen leicht ab. Lehrkraft: ⚽ + / − Ball (Meldung an alle); nach jedem Tor wieder genau ein Ball.
- **🏟️ Übungsplatz** – gemeinsam frei fahren, alle Item-Sorten (erscheinen nach 2 s wieder), Pylonen-Slalom und drei Übungsautos als Ziele. Aufstellung nebeneinander, damit niemand den anderen blockiert. Beenden führt direkt zurück zur Lobby. Zusätzlich kann jedes Kind in der Lobby „Solange üben“ wählen (nur im eigenen Browser) – beim Start geht es automatisch ins Spiel.

## Strecken
Kurz (~0,9 km) · Mittel (~1,3 km) · Lang (~2,5 km) · Kurvig: Ecken & Schikanen (~1,1 km) · Kurven-Marathon (~2 km).
Definiert in `public/src/shared/config.mjs` (`COURSES`: Startstraße zuerst, dann die Straßen, die der Kurs befahren muss). Prüfen: `COURSE_ID=kurven npm run check` (ein Bot fährt Testrunden).
Checkpoints müssen in Reihenfolge durchfahren werden; bis zu zwei verpasste Checkpoints werden verziehen, die Ziellinie nie. Abzweigende Nebenstraßen, die irgendwohin führen, sind nach spätestens 60 m mit PUG-Hindernissen gesperrt (mind. 14 m von der Kreuzung entfernt); reine Sackgassen bleiben offen. Fuß-, Rad- und Feldwege sind nur Deko (befahrbar wie Wiese, also langsam). **Wer eine Absperrung berührt, öffnet sie für 3 s für alle anderen** (blinkt durchsichtig) – die Verfolger können dann überholen.

## Steuerung (in der Lobby wählbar)
- **PC, Tastatur:** ↑ Gas · ↓ Bremse, dann rückwärts · ← → Lenken · Leertaste Item · Umschalt Drift · R zurück zum Checkpoint. Alle Tasten lassen sich in der Lobby unter „⌨️ Tasten belegen“ ändern (wird im Browser gespeichert). ↺-Knopf oben rechts: zurück zum letzten Checkpoint.
- **PC, Maus:** Das Fahrzeug lenkt zum Mauszeiger · linke Taste Gas · rechte Taste Bremse/rückwärts · Mausrad-Klick Item (Pfeiltasten gehen zusätzlich).
- **Handy/iPad:** Tasten (◀ ▶ + Gas/Bremse) · Pfeilblock wie auf der Tastatur + großer Item-Knopf · Lenkrad + Gas/Bremse · Finger (Fahrzeug fährt zum Finger, je weiter weg desto schneller; Finger kurz hinter dem Fahrzeug = rückwärts). „Seiten tauschen“ spiegelt die Anordnung. Querformat empfohlen.
- Touch-Zustand wird bei jeder Berührung aus allen aufliegenden Fingern neu berechnet: nichts bleibt hängen, kein Browser-Zoom im Spiel.
- **Strecke:** durchgezogene gelbe Linie mit kleinen Richtungswinkeln, ein kleiner Pfeil nach jeder Kreuzung; die Minikarte dreht sich mit und zeigt Richtungspfeile.

## Items und Ausgleich
- Blasen am Fahrbahnrand (eingesammelte erscheinen nach 5 s wieder): ⚡ Boost (3 s) · 🐏 Rammbock (3 s andere wegschieben, selbst nicht schiebbar) · 🚀 Rakete (zielsuchend auf den nächsten Fahrer vor dir, 1 s betäubt; niemand vor dir = Item bleibt) · 🌑 Sonnenfinsternis (nur eine Box auf der Strecke, immer am selben Ort, 10 s Wartezeit; Bildschirm aller anderen 1,5 s schwarz). Es gilt nur das zuletzt eingesammelte Item.
- Ausgleich ab 15 s Rennzeit: die letzten ~20 % +30 % Tempo, die ersten drei (bei wenigen Spielern weniger) −10 %.
- Zahlen: `public/src/shared/items.mjs`, Regeln: `server/room.mjs`.

## Technik
```
server.mjs                Webseiten + WebSocket (/ws), Takt 15 Hz, max. 60 Nachrichten/s je Verbindung
server/room.mjs           Lobby, Rennen, Positionsprüfung, Runden, Platzierung, Items, Lehrer-Effekte, Passwortschutz
public/index.html         Spieler · public/host.html  Lehrkraft (Rennleitung + Tafelansicht)
public/src/shared/        läuft im Browser und auf dem Server: Karte (world), Kurs (course), Physik/Runden (sim), Items, config
public/src/client/        nur Browser: main, session (Netz-Sitzung), input (Tastatur/Touch/Lenkrad), render, podium, audio
scripts/                  fetch-map (OSM holen), check-course (Bot-Test), make-demo-map
test/                     npm test: Kollision, Raum mit 20 Spielern, Items, Lehrer-Effekte, Ausgleich, Rundenzählung, Gesamtwertung/Startaufstellung/Nachjoinen
```
- Jeder Browser simuliert sein eigenes Fahrzeug und meldet ~20×/s die Position. Der Server prüft Sprünge, zählt Checkpoints/Runden und bestimmt die Platzierung. Fahrzeuge kollidieren nicht miteinander.
- **Online (Render):** Blueprint `render.yaml`, Umgebungsvariable `HOST_PASSWORD` im Render-Dashboard setzen (ein schwer zu erratendes Passwort; nach 10 Fehlversuchen ist die Anmeldung 30 s gesperrt). Jeder Push auf `main` wird automatisch veröffentlicht.
- **GitHub Pages** (Action „Karte laden und Spiel veröffentlichen“): nur Einzelspieler `/?solo` (optional `&course=kurven`). Beim manuellen Start holt die Action neue OSM-Daten.
- **Lokal:** `npm install && npm start` → `http://localhost:8080` (ohne `HOST_PASSWORD` wird ein Zufallspasswort ausgegeben).
- `netcheck.html` prüft, ob WebSocket im Schulnetz funktioniert.

## Datenschutz und Rechte
- Spielernamen und Gesamtwertung liegen nur im Arbeitsspeicher des Servers (keine Datenbank; nach einem Neustart oder Einschlafen des Servers ist die Gesamtwertung weg). Im Browser wird nur eine zufällige Kennung gespeichert, damit man nach dem Schließen sein Fahrzeug zurückbekommt. Trotzdem besser Vornamen oder Spitznamen verwenden.
- Logo: Peter-Ustinov-Gesamtschule. Porträtfoto: Nutzungsrecht vor der Veröffentlichung klären (Quelle/Lizenz). Sprechblase: augenzwinkernder Spielgruß, als „kein echtes Zitat“ gekennzeichnet (`public/src/client/ustinov.mjs`).
- Kartendaten © OpenStreetMap-Mitwirkende (ODbL).


## Orte auf der Strecke (`public/places.json`)
Liste mit `name`, `typ`, `lat`, `lon`, `strasse`, `sicher`. Typen und Wirkung:
- `zebrastreifen`: Tempo 50 % im Umkreis von 10 m, Schulkinder queren alle 14 s (Berührung = 1 s betäubt).
- `grundschule`, `kindergarten`: Kinder queren die Fahrbahn (mind. 35 m Abstand zwischen zwei Übergängen).
- `baecker`: Boost-Box 🥐, `kiosk`: Raketen-Box 🍬 (nicht im Startbereich).
- `kirche`, `haltestelle`: nur Markierung auf der Karte.
Es zählen nur Orte höchstens 26 m neben der gewählten Strecke. In den ersten 8 s des Rennens wirken die Orte nicht. Die Kinder laufen nach Rennzeit; jeder Browser berechnet sie selbst (leichte Abweichungen zwischen Geräten möglich).


## Team-Rennen und Fußball (Ergänzung)
- **Team-Rennen:** In der Rennleitung unter „Rennen“ ankreuzen. Rot gegen Blau (Einteilung zufällig, selbst gewählt oder durch die Lehrkraft). Jede Person im Ziel bringt ihrem Team 1 Punkt, die ersten 3 im Ziel je 2 Punkte. Die Siegerehrung zeigt die Teamwertung und den Gesamtstand über mehrere Team-Rennen (wird mit „Gesamtwertung zurücksetzen“ gelöscht).
- **Fußball:** Spielfeld 220 × 136 m, Tore 30 m breit. Die Aufstellung wird bei jedem Anstoß neu ausgelost (beide Teams gespiegelt aus denselben Plätzen). In den ersten 5 s nach jedem Anstoß zählt kein Tor (Ball springt aus dem Tor zurück, Anzeige „🔒 Tore zählen erst in x s“).

## Änderungen nach dem Klassentest (Dezember 2026)

- Tempo wieder höher: 27 m/s (97 km/h) statt 23; Zeitlimit ca. 41 s pro km.
- Wände nicht mehr „klebrig“: Wandreibung nur einmal pro Schritt, mehr Abprall, kräftigerer Rückwärtsgang (22 m/s², bis 14 m/s), langsam besser lenkbar.
- Boost zündet sofort beim Drücken (wartet nicht auf den Server) und gibt einen spürbaren Schub nach vorn.
- Beitreten robuster: Verbindung wird nie aufgegeben, Klick ohne Antwort baut die Verbindung nach 5 s neu auf, doppelter Klick schadet nicht, Kennung pro Browser-Tab.
- Schleichwege: höchstens 2 pro Strecke (echte Fußwege oder Trampelpfade über freie Fläche), sparen 25–100 m, gezeichnet wie ein etwas breiterer Fußweg. Derzeit: mittel 1, lang 2, sonst keiner.
- Straßennamen: die 14 längsten Straßen plus alle Straßen der Strecke stehen dezent auf der Fahrbahn; in 3D zusätzlich ein Straßenschild nach dem Einbiegen.

## Änderungen nach dem zweiten Klassentest

- Abseits der Fahrbahn stufenweise langsamer: Gehweg (bis 2,5 m vom Rand) 75 %, Grünstreifen (bis 6 m, hellgrün) 50 %, danach Wiese. Die Anzeige unter dem Tempo nennt die Fläche.
- Kurven verlangen Bremsen: höchstens 16 m/s² Querbeschleunigung. Eine Ecke an der Kreuzung geht nur mit ca. 45–50 km/h, sonst schiebt das Auto nach außen.
- Schikanen: versetzte rot-weiße Baustellen-Absperrungen auf geraden Stücken (kurz 1, mittel 2, lang 3, Schikanen-Strecke 4, Kurven-Marathon 2).
- Strecken neu gewählt: keine Überlappung, keine Kreuzung mit sich selbst (alle Straßenkombinationen geprüft). Lang 2,5 km, Schikanen-Strecke 1,7 km, Kurven-Marathon 2,0 km.
- Zurück-zum-Checkpoint-Knopf größer, immer im Vordergrund, reagiert auf Tippen, Klick und Taste R; kurze Meldung als Bestätigung.
- Zeitlimit wieder ca. 50 s pro km.

## Änderungen nach dem iPad-Test (Dezember 2026)

- Neue Items: ❓ Überraschungsbox (hinten im Feld eher Stern/Boost/Rakete, vorne eher Banane), ⭐ Stern (3 s immun gegen Rakete, Rammbock, Rempeln, Banane, dazu 20 % schneller), 🍌 Banane (wird hinter das Auto gelegt, wer drüberfährt dreht sich 1 s).
- Eine neue Box ersetzt das Item, das man gerade trägt; nur dieselbe Sorte bleibt liegen. Eine Box ist 1 s vor dem Wiedererscheinen blass zu sehen.
- Rammbock und „Rempeln für alle" repariert: Berührung wird wie bei Wänden mit drei Kreisen pro Auto geprüft (auch Heck an Front), der Rammende sieht den Stoß sofort.
- Schikanen: Absperrungen ragen nur noch gut ein Drittel in die Fahrbahn, 34 m statt 17 m auseinander, höher (1,9 m) mit blinkenden Warnleuchten. PUG-Logos seltener (alle ~160 m), nah am Rand, als großes Schild.
- Fußgänger größer mit signalrotem Ring.
- 3D: eigenes Auto mit leuchtend türkiser Kontur, Namen der anderen kleiner und nah am eigenen Auto blass. Bessere Optik ohne Mehrkosten: Asphalt-, Gehwegplatten- und Rasentextur, Himmel mit Verlauf, Glanzlichter auf Lack und Glas.
- Ruckler: alle Shader werden vor dem Rennen vorab übersetzt (vorher passierte das beim ersten Kind/Rakete mitten im Rennen).
- Handbremse/Drift: Umschalt-Taste bzw. DRIFT-Knopf über dem Item-Knopf.
- Fußball (Touch): Boost/Rakete/Schild sitzen jetzt über dem Schuss-Knopf beim rechten Daumen.
- Zuschauer: 36 jubelnde Figuren auf dem Schulgelände neben Start/Ziel.

## Neu: Rennen-Feinschliff
- Kinder an Überwegen: 2 / 3 (Normal) / 4 je nach Hindernis-Menge, sie laufen zeitlich versetzt los. Banane und Rakete halten 1 s (mit Hüpf-Animation; danach 1 s stärkere Beschleunigung).
- Banane trifft auch im Vorbeifahren (Strecken- statt Punkttest). Autos sind weich fest (Lehrkraft kann das abschalten); Rammbock/Schild schiebt Gegner serverseitig weg.
- Wiese: Tempo sinkt stufenlos mit dem Abstand zur Straße (75 % bei 2,5 m, 50 % bei 6 m, mindestens 20 %).
- Aufhol-Item 🌠 (nur für die letzten ~10 %, mindestens 1 Person): setzt auf etwa Platz 5. Liegt der Führende ≥ 30 % einer Runde vor Platz 2, finden alle anderen 🎯 Spitzen-Rakete (3 s Stopp).
- Lehrkraft: Fahrzeugtempo 80–120 % und „Autos berühren sich / gehen durch“ in der Lobby.
- Tasten belegen (PC) bzw. Knöpfe verschieben (Touch) im Steuerungs-Menü; Straßenname oben, Routen-Straßennamen und Schulschild schweben in der Luft (3D).
- Schule: Der Neubau an der Falkenstraße (2026, auf dem früheren Lehrerparkplatz) ist in den LoD2-Daten noch nicht enthalten; er wird nach dem OSM-Grundriss gebaut und nach Fotos der AG gestaltet (graubeiger Klinker, 3 Geschosse, Flachdach, dunkles Vordach mit Schriftzug, PUG-Logo, Schachbrett-Pflaster vor dem Vorplatz, Platanen an der Straße).

## Staffel, Ansicht, Items
- **🏃 Staffel** (Rennleitung → Rennen → „Staffel“): mehrere Teams mit eigener Farbe (bis zu 10). Teamgröße 3, 4, 5 oder automatisch (kurz 3, mittel 4, sonst 5); daraus ergibt sich die Zahl der Teams. Einteilung zufällig, selbst wählen (mit Tauschanfragen) oder durch die Lehrkraft (Team-Punkt in der Spielerliste antippen). Die Gesamtstrecke (Runden × Checkpoints) wird in gleich lange Teile geteilt; am Checkpoint übergibt man an die nächste Person, die dort mit Schwung startet. Wartende sind nicht auf der Strecke, ihre Kamera folgt dem eigenen Team. Kleinere Teams: eine Person fährt zwei Teile. Fällt der Fahrer aus, übernimmt nach 3 s die nächste Person. Wertung nach Teams (geht nicht in die Einzel-Gesamtwertung ein).
- **Ansicht ＋/－** (alle Modi, PC auch Tasten + und -): zwei Stufen weiter weg (3D: höher, bis zur Vogelperspektive) und zwei näher (3D: zweite Stufe = Ich-Perspektive aus dem Auto). In 3D rückt die Kamera vor Hauswände, wenn eine zwischen Auto und Kamera liegt.
- **Items:** Eine neue Blase ersetzt das gehaltene Item; dieselbe Sorte bleibt für andere liegen.
- **Stadion:** Fans auf den Tribünen (hinter der roten Hälfte eher rot, hinter der blauen eher blau).
