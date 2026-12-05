# Stockfish-Bots

Schach im Browser gegen Stockfish, in zwei Varianten:

- **Remis-Bot**: Stockfish wählt immer den Zug, dessen Bewertung am nächsten an 0.00 liegt.
- **Chaos-Bot**: Stockfish spielt pro Zug zufällig entweder den besten oder den schlechtesten Zug.

## Starten

`index.html` per Doppelklick öffnen. Alles lädt lokal, kein Server und kein Internet nötig.

## Wie es funktioniert

Stockfish bewertet jeden legalen Zug (`MultiPV 500`, max. Tiefe 12 oder 1,5 s pro Zug).
Die Seite wählt dann je nach Modus den passenden Zug aus.

## Drittanbieter

- [Stockfish 10 / stockfish.js](https://github.com/nmrugg/stockfish.js) – GPLv3, siehe `lib/COPYING-stockfish.txt`. `lib/stockfish.js` ist die unveränderte Engine, nur in eine Funktion eingepackt.
- [chess.js 0.10.3](https://github.com/jhlywa/chess.js) – BSD-2-Clause.
- Figuren „cburnett“ von Colin M.L. Burnett – CC BY-SA 3.0.
