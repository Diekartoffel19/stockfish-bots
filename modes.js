// Bot variants. Each choose() gets every legal move Stockfish scored
// ({ uci, score from the bot's view in centipawns, move: chess.js verbose move })
// and returns { pick, note? }.

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };

// Highest key wins, random among ties.
function best(list, key = m => m.score) {
  const top = Math.max(...list.map(key));
  const cands = list.filter(m => key(m) === top);
  return cands[Math.floor(Math.random() * cands.length)];
}

// Best move among those matching the rule; best overall if none match.
function bestWhere(list, rule) {
  const hits = list.filter(rule);
  return best(hits.length ? hits : list);
}

const mirror = sq => sq[0] + (9 - +sq[1]);
const file = sq => sq.charCodeAt(0), rank = sq => +sq[1];
const dist = m => Math.max(Math.abs(file(m.from) - file(m.to)), Math.abs(rank(m.from) - rank(m.to)));

const MODES = {
  draw: {
    name: 'Remis-Bot', icon: 'wK',
    desc: 'Spielt so, dass die Bewertung bei 0.00 bleibt.',
    choose: ms => ({ pick: best(ms, m => -Math.abs(m.score)) }),
  },
  chaos: {
    name: 'Chaos-Bot', icon: 'bN',
    desc: 'Spielt zufällig den besten oder den schlechtesten Zug.',
    choose: ms => {
      const good = Math.random() < 0.5;
      return {
        pick: best(ms, good ? m => m.score : m => -m.score),
        note: good ? 'Letzter Zug: bester Zug' : 'Letzter Zug: schlechtester Zug',
      };
    },
  },
  greedy: {
    name: 'Gier-Bot', icon: 'bQ',
    desc: 'Schlägt immer die wertvollste Figur, die er kriegen kann. Egal was es kostet.',
    choose: ms => ({ pick: best(ms, m => (VALUE[m.move.captured] || 0) * 1e6 + m.score) }),
  },
  coward: {
    name: 'Angsthase', icon: 'wP',
    desc: 'Schlägt nie eine Figur, außer er muss.',
    choose: ms => ({ pick: bestWhere(ms, m => !m.move.captured) }),
  },
  copycat: {
    name: 'Nachmacher', icon: 'wB',
    desc: 'Macht deinen letzten Zug gespiegelt nach, wenn das geht. Sonst spielt er normal.',
    choose: (ms, game) => {
      const prev = game.history({ verbose: true }).pop();
      if (!prev) return { pick: best(ms) };
      const uci = mirror(prev.from) + mirror(prev.to) + (prev.promotion || '');
      const copy = ms.find(m => m.uci === uci);
      return copy ? { pick: copy, note: 'Nachgemacht' } : { pick: best(ms), note: 'Ging nicht nachzumachen' };
    },
  },
  king: {
    name: 'Königswanderer', icon: 'bK',
    desc: 'Zieht mit dem König, wann immer es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.piece === 'k') }),
  },
  pawns: {
    name: 'Bauernsturm', icon: 'bP',
    desc: 'Zieht Bauern, solange er Bauern ziehen kann.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.piece === 'p') }),
  },
  second: {
    name: 'Zweitbester', icon: 'wR',
    desc: 'Spielt nie den besten Zug, immer den zweitbesten.',
    choose: ms => {
      const sorted = [...ms].sort((a, b) => b.score - a.score);
      return { pick: sorted[1] || sorted[0] };
    },
  },
  loser: {
    name: 'Verlierer', icon: 'wQ',
    desc: 'Versucht mit aller Kraft zu verlieren. Spielt immer den schlechtesten Zug.',
    choose: ms => ({ pick: best(ms, m => -m.score) }),
  },
  cat: {
    name: 'Katz und Maus', icon: 'bB',
    desc: 'Hält immer etwa 5 Bauern Vorsprung, setzt dich aber nie matt.',
    choose: ms => ({ pick: best(ms, m => -Math.abs(m.score - 500)) }),
  },
  rollercoaster: {
    name: 'Achterbahn', icon: 'wN',
    desc: 'Will abwechselnd 3 Bauern vorne und 3 Bauern hinten liegen.',
    choose: (ms, game) => {
      const ahead = Math.floor(game.history().length / 2) % 2 === 0;
      return {
        pick: best(ms, m => -Math.abs(m.score - (ahead ? 300 : -300))),
        note: ahead ? 'Ziel: Stockfish 3 Bauern vorne' : 'Ziel: Stockfish 3 Bauern hinten',
      };
    },
  },
  checker: {
    name: 'Schachgeber', icon: 'bR',
    desc: 'Gibt Schach, wann immer es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => /[+#]/.test(m.move.san)) }),
  },
  knights: {
    name: 'Pferdenarr', icon: 'bN',
    desc: 'Zieht nur mit Springern, solange es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.piece === 'n') }),
  },
  retreat: {
    name: 'Rückzieher', icon: 'wB',
    desc: 'Zieht Figuren nach hinten, wann immer es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => (rank(m.move.from) - rank(m.move.to)) * (m.move.color === 'w' ? 1 : -1) > 0) }),
  },
  lazy: {
    name: 'Faulpelz', icon: 'wP',
    desc: 'Zieht immer so kurz wie möglich, am liebsten nur ein Feld.',
    choose: ms => ({ pick: best(ms, m => -dist(m.move) * 1e6 + m.score) }),
  },
};
