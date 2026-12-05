# Stockfish-Bots

Schach im Browser gegen Stockfish, in mehreren Varianten:

- **Remis-Bot**: wählt immer den Zug, dessen Bewertung am nächsten an 0.00 liegt.
- **Chaos-Bot**: spielt pro Zug zufällig den besten oder den schlechtesten Zug.
- **Gier-Bot**: schlägt immer die wertvollste Figur, die er kriegen kann.
- **Angsthase**: schlägt nie, außer er muss.
- **Nachmacher**: spiegelt deinen letzten Zug, wenn das legal ist.
- **Königswanderer**: zieht mit dem König, wann immer es geht.
- **Bauernsturm**: zieht Bauern, solange es geht.
- **Zweitbester**: spielt immer den zweitbesten Zug.
- **Verlierer**: spielt immer den schlechtesten Zug.
- **Katz und Maus**: hält etwa 5 Bauern Vorsprung, setzt aber nie matt.
- **Achterbahn**: zielt abwechselnd auf +3 und -3.
- **Schachgeber**: gibt Schach, wann immer es geht.
- **Pferdenarr**: zieht mit Springern, solange es geht.
- **Rückzieher**: zieht Figuren nach hinten, wann immer es geht.
- **Faulpelz**: zieht immer so kurz wie möglich.
- **Sammler**: setzt erst matt, wenn du nur noch den König hast.
- **Damenjäger**: schlägt deine Dame, sobald er kann.
- **Hell und Dunkel**: zieht abwechselnd auf helle und dunkle Felder.
- **Bauernangst**: hält deine Bauern für Damen.

Stärke:

- **Wackelkandidat**: perfekt, aber 5 % Patzer-Chance pro Zug.
- **Glücksrad**: spielt den n-besten Zug mit Wahrscheinlichkeit (1/2)^n.
- **Doppelleben**: wechselt zwischen 0 und 3600 ELO.
- **Mimose**: verliert 300 ELO, wenn du Schach gibst.
- **Müder Fisch**: verliert 50 ELO pro Zug.
- **Lernender**: gewinnt 200 ELO, wenn du nicht den besten Zug spielst.
- **Spätzünder**: gewinnt 20 ELO pro Sekunde.
- **Echo**: spielt so gut wie dein letzter Zug.

Herausforderungen:

- **Bauernarmee**: du hast 16 Bauern.
- **Ohne Dame**: Stockfish spielt ohne Dame.
- **Nur Springer**: Stockfish hat nur König, Bauern und vier Springer.

Horror:

- **Die Leere**: du siehst nur, was deine Figuren erreichen. Stockfishs Züge bleiben verborgen.
- **Die Starre**: vor jedem deiner Züge erstarrt eine deiner Figuren.

Die ELO-Werte sind grob geschätzt, keine echte Wertung.

Neue Varianten kommen in `modes.js`.

## Starten

`index.html` per Doppelklick öffnen. Alles lädt lokal, kein Server und kein Internet nötig.

## Wie es funktioniert

Stockfish bewertet jeden legalen Zug (`MultiPV 500`, max. Tiefe 12 oder 1,5 s pro Zug).
Die Seite wählt dann je nach Modus den passenden Zug aus.

## Drittanbieter

- [Stockfish 10 / stockfish.js](https://github.com/nmrugg/stockfish.js): GPLv3, siehe `lib/COPYING-stockfish.txt`. `lib/stockfish.js` ist die unveränderte Engine, nur in eine Funktion eingepackt.
- [chess.js 0.10.3](https://github.com/jhlywa/chess.js): BSD-2-Clause.
- Figuren „cburnett“ von Colin M.L. Burnett: CC BY-SA 3.0.
