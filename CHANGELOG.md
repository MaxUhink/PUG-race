# Änderungen

Neueste zuerst. Einzelheiten stehen im [Commit-Verlauf](https://github.com/MaxUhink/PUG-race/commits/main).

## 1.0.0 – 24. Dezember 2026: Durchsicht des gesamten Codes

**Behoben**
- Nach einem kurzen WLAN-Ausfall lag die Lobby über dem laufenden Rennen.
- Wer in der Lobby kurz die Verbindung verlor, verlor sein Team und hieß danach „Ali 2“. Der Platz bleibt jetzt 30 Sekunden frei.
- Entfernte oder gegangene Kinder blieben als Geisterauto stehen, auf den Geräten und auf der Tafel.
- Umbenennen im Team-Rennen änderte die Teamfarbe des Autos, und das Namensschild in 3D blieb alt.
- Staffel: Beitritt in ein Team, das schon im Ziel war, hielt das Rennen bis zum Zeitlimit auf. Übergaben und Katapult starteten ohne Schwung. In der 2D-Tafel standen wartende Kinder am Start.
- Zufällige Teams waren ungleich, wenn vor dem Start jemand gegangen war.
- Fahrzeuge ohne Verbindung blockieren nach 3 Sekunden niemanden mehr.
- Verschobene Tasten lagen nach dem Drehen des Geräts falsch.
- Das Spiel startete nicht, wenn der Browser das Speichern verbietet.
- Zwei offene Tabs desselben Kindes warfen sich endlos gegenseitig hinaus.
- Der Raum galt als voll, obwohl Leute schon weg waren.

**Schneller**
- Die Lobby ist sofort bedienbar, die Karte lädt im Hintergrund (3,1 → 1,0 s bei 8 Mbit/s, 10 → 3 s bei 1,6 Mbit/s).
- Alle Daten werden gleichzeitig geladen und stärker gepackt.
- Kommen 30 Geräte gleichzeitig, packt der Server jede Datei nur noch einmal.

**Neu**
- Netz- und Gerätetest fragt nur noch den eigenen Server, keine fremden Seiten mehr.
- Symbol und Installation auf dem Home-Bildschirm.
- Angemeldete Lehrkräfte können nicht mehr durch falsche Passwörter anderer ausgesperrt werden.
- Offene Lobbys laden sich nach einem Deploy selbst neu.
- Keine Kindernamen mehr im Serverprotokoll.
- Anleitungen unter `docs/`, automatische Tests auf GitHub, zwei neue Testreihen für Aussetzer und Dateien.

## 24. Dezember 2026: Grafik und Geräte

- Acht Fahrzeuge aus Blender, eigene Texturen, Häuser mit Fenstern und Dächern, Laubbäume, Wolkenhimmel, Schatten, parkende Autos, Sportplätze
- Grafikstufen mit Test in der Lobby, 2D/3D-Knopf, „Läuft es flüssig?“ für die Lehrkraft
- Eigene Fahrzeuge und Objekte aus Blender mit Prüfseite
- Bildschirm bleibt an, Bedienung auf Handys und iPads verbessert, Anzeige der Fassung

## 18. Dezember 2026

- Staffel-Modus, Ansicht näher und weiter, neues Item ersetzt das alte, Fans im Stadion
- Neubau an der Falkenstraße nach Fotos der AG

## 17. Dezember 2026: nach dem iPad-Test

- Überraschungsbox, Stern, Banane, Katapult, Spitzen-Rakete, Drift, Zuschauer
- Rammbock und Rempeln repariert, Hindernisse deutlicher, Tempo-Regler, Tasten frei belegbar, Fußball überarbeitet

## 16. Dezember 2026: nach den Klassentests

- Fünf Strecken ohne Überlappung, Schikanen, Schleichwege, Gehweg und Grünstreifen als Zwischenstufen
- Echte 3D-Gebäude und Dachfarben von Geobasis NRW, Fußball und Übungsplatz in 3D, Neigungssteuerung
- Erste 3D-Fassung auf Grundlage des 2D-Spiels
