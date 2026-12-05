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
