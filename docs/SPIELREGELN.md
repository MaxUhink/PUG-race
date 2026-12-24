# Spielregeln

Alle Zahlen stehen im Code unter `public/src/shared/` (`items.mjs`, `config.mjs`, `places.mjs`, `arena.mjs`) und in `server/`.

## Strecken

| Strecke | Länge | Kurven | Schikanen | Schleichwege |
|---|---|---|---|---|
| Kurz | 0,9 km | 4 | 1 | – |
| Mittel | 1,3 km | 6 | 2 | 1 |
| Lang | 2,5 km | 12 | 3 | 2 |
| Schikanen-Strecke | 1,7 km | 8 | 4 | 2 |
| Kurven-Marathon | 2,0 km | 12 | 2 | 2 |

- Start und Ziel liegen vor der Schule in der Falkenstraße. Die Straßen sind doppelt so breit wie in Wirklichkeit, damit 30 Fahrzeuge Platz haben.
- Eine Runde zählt nur, wenn die Checkpoints (grüner Bogen) der Reihe nach durchfahren wurden. ↺ setzt dich an den letzten Checkpoint.
- Höchsttempo 97 km/h. Neben der Fahrbahn wird es mit dem Abstand langsamer: am Ende des Gehwegs 75 %, nach dem Grünstreifen 50 %, weit draußen 20 %.
- Enge Kurven gehen nicht mit Vollgas. Vor jeder Kurve stehen ein Warnschild und ein schwebender Pfeil.

## Hindernisse

- **PUG-Absperrung** auf Nebenstraßen: Wer sie berührt, öffnet sie 3 Sekunden lang für alle anderen.
- **PUG-Logo** am Fahrbahnrand: Beim ersten Berühren prallt man ab, danach ist es für einen selbst 3 Sekunden durchfahrbar.
- **Schikane:** zwei versetzte Baustellen-Absperrungen.
- **Fußgänger** queren an Zebrastreifen, Kita, Schule, Kirche und Bäcker. Berührung heißt kurz stehen bleiben. Die ersten 8 Sekunden des Rennens ist niemand unterwegs.

## Items

Blasen am Straßenrand einsammeln, mit dem Item-Knopf einsetzen. Man trägt immer nur eins, ein neues ersetzt das alte.

| | Item | Wirkung |
|---|---|---|
| ⚡ | Boost | 3 s deutlich schneller |
| 🚀 | Rakete | trifft das nächste Fahrzeug vor dir, 1 s schleudern. Niemand vor dir: Du behältst sie. |
| 🐏 | Rammbock | 3 s andere kräftig wegschieben |
| 🍌 | Banane | liegt hinter dir, wer darüberfährt, dreht sich 1 s |
| 🌑 | Sonnenfinsternis | alle anderen sehen 1,5 s nichts. Nur eine Box pro Strecke. |
| ❓ | Überraschung | hinten im Feld eher gute Items, vorne eher Bananen |
| ⭐ | Stern | nur aus ❓: 3 s unverwundbar und 20 % schneller |
| 🌠 | Katapult | sehen nur die Letzten: setzt dich auf etwa Platz 5 |
| 🎯 | Spitzen-Rakete | Liegt jemand 30 % einer Runde vorn, geben alle Boxen diese Rakete. Sie stoppt den Führenden 3 s. |

**Ausgleich ab 15 Sekunden:** Die letzten rund 20 % fahren 30 % schneller, die ersten drei 10 % langsamer.

## Punkte

- **Einzelrennen:** 25, 18, 15, 12, 10, 8, 6, 4, 2 Punkte, ab Platz 10 je 1 Punkt. Nicht im Ziel: 0. Die Gesamtwertung läuft über alle Rennen, bis sie zurückgesetzt wird oder der Server neu startet.
- **Team-Rennen:** Jede Person im Ziel bringt 1 Punkt, die ersten drei je 2.
- **Staffel:** Es zählt der Zieleinlauf des Teams, keine Einzelpunkte.

## Staffel

Die Gesamtstrecke wird in gleich lange Teile zerlegt. Am Ende eines Teils übernimmt die nächste Person am Checkpoint mit Schwung. Wartende sehen ihrem Team zu. In kleineren Teams fährt jemand zwei Teile. Verliert der Fahrer die Verbindung, übernimmt nach 3 Sekunden die nächste Person.

## Fußball

- Feld 220 × 136 m, Tore 30 m breit. Berühren schießt den Ball weg, je nach Tempo und Winkel. Ein Pass vom Mitspieler bleibt am Auto liegen.
- **Schuss** gedrückt halten = stärker, mit leichter Zielhilfe. **Sprung** über andere, höchstens alle 2 Sekunden.
- ⚡ Boost, 🚀 Rakete und 🛡️ Schild haben je zwei Ladungen. Aufladen an den farbigen Kreisen in den Ecken und an den Seiten.
- In den ersten 5 Sekunden nach dem Anstoß zählt kein Tor. Unentschieden nach Ablauf der Zeit: Golden Goal.

## Steuerung

| | Handy und iPad (in der Lobby wählbar) |
|---|---|
| Tasten | ◀ ▶ und Gas/Bremse |
| Pfeilblock | wie auf der Tastatur, großer Item-Knopf |
| Lenkrad | mit dem Finger drehen |
| Finger | Fahrzeug fährt zum Finger, je weiter weg, desto schneller |
| Neigen | Gerät wie ein Lenkrad drehen (iPad fragt einmal nach dem Bewegungssensor) |

„Seiten tauschen“ spiegelt die Knöpfe, „Tasten verschieben“ legt sie an eine beliebige Stelle.

**PC:** Pfeiltasten, Leertaste (Item, Schuss), Umschalt (Drift), R (Checkpoint), 1 2 3 und X (Fußball), + und − (Ansicht). Alles frei belegbar. Oder mit der Maus: Das Auto fährt zum Zeiger, links Gas, rechts Bremse, Mausrad-Klick Item.
