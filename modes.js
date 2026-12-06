// Bot variants. Each choose(moves, game, ctx) gets every legal move Stockfish scored
// ({ uci, score from the bot's view in centipawns, move: chess.js verbose move })
// and returns { pick, note?, elo? } (elo: live strength shown in the game, replaces the fixed elo).
// ctx: { state: per-game object, loss: centipawns your last move gave away (null at start),
//        elapsed: ms since the game started }.
// Optional: start(playerColor) -> start FEN, fen(game) -> FEN shown to Stockfish instead of the real one,
// elo: rough strength shown next to Stockfish (number or text),
// monster: a creature on the board that belongs to nobody (init, act, marks?, onMove?), see SCP-173 below,
// group: section on the homepage (default 'Varianten'), tag: short label on the homepage thumbnail.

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
const dark = sq => (file(sq) - 97 + rank(sq)) % 2 === 1; // a1 is dark
const SQUARES = [...'abcdefgh'].flatMap(f => [1, 2, 3, 4, 5, 6, 7, 8].map(r => f + r));
const ownMoves = game => Math.floor(game.history().length / 2); // moves the bot has made so far

// ---- Helpers for monsters (a third party on the board, see monster below) ----
const NAME = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const toSq = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8 ? String.fromCharCode(97 + x) + (y + 1) : null;
const cheb = (a, b) => Math.max(Math.abs(file(a) - file(b)), Math.abs(rank(a) - rank(b)));
const pick = list => list[Math.floor(Math.random() * list.length)];
// Squares from sq in one direction, up to and including the first piece.
function ray(game, sq, [dx, dy]) {
  const out = [];
  let x = file(sq) - 97, y = rank(sq) - 1;
  for (let s; (s = toSq(x += dx, y += dy));) { out.push(s); if (game.get(s)) break; }
  return out;
}
const firstPiece = (game, sq, dir) => { const r = ray(game, sq, dir); const s = r[r.length - 1]; return s && game.get(s) ? s : null; };
const pieceAt = (game, sq) => { const p = game.get(sq); return `${p.color === 'w' ? 'weißer' : 'schwarzer'} ${NAME[p.type]} auf ${sq}`; };
// The game without the piece on sq, or null if that would leave the side not to move in check.
function withoutPiece(game, sq) {
  const g = new Chess(game.fen());
  g.remove(sq);
  const [board, turn, castling, , half, full] = game.fen().split(' ');
  const has = (s, t) => { const p = g.get(s); return p && p.color + p.type === t; };
  const ok = { K: has('e1', 'wk') && has('h1', 'wr'), Q: has('e1', 'wk') && has('a1', 'wr'),
               k: has('e8', 'bk') && has('h8', 'br'), q: has('e8', 'bk') && has('a8', 'br') };
  const rights = [...castling].filter(c => ok[c]).join('') || '-';
  const fen = `${g.fen().split(' ')[0]} ${turn} ${rights} - ${half} ${full}`;
  const other = new Chess();
  if (!other.load(fen.replace(` ${turn} `, ` ${turn === 'w' ? 'b' : 'w'} `)) || other.in_check()) return null;
  const out = new Chess();
  return out.load(fen) ? out : null;
}
// Empty square within `reach` king steps of `from` that is closest to `goal` (passes over pieces).
function stepToward(game, from, goal, reach) {
  const options = SQUARES.filter(s => !game.get(s) && cheb(s, from) <= reach);
  if (!options.length) return from;
  const d = Math.min(...options.map(s => cheb(s, goal)));
  return d < cheb(from, goal) ? pick(options.filter(s => cheb(s, goal) === d)) : from;
}

// Play like a given ELO: softmax over scores, the lower the ELO the more random.
// shortcut: ELO here is a feel, not a calibrated rating.
function byElo(list, elo) {
  const temp = Math.max(1, 600 * (1 - Math.min(3600, Math.max(0, elo)) / 3600) ** 2);
  const cap = s => Math.max(-1500, Math.min(1500, s));
  const top = Math.max(...list.map(m => cap(m.score)));
  const w = list.map(m => Math.exp((cap(m.score) - top) / temp));
  let r = Math.random() * w.reduce((a, b) => a + b);
  return list.find((m, i) => (r -= w[i]) <= 0) || list[0];
}
const eloMove = (list, elo) => ({ pick: byElo(list, elo), elo: Math.round(Math.min(3600, Math.max(0, elo))) });

// Start positions are written for White = player; flip ranks and colors when the player is Black.
const swapCase = s => s.replace(/[a-z]/gi, c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase());
const flipFen = board => swapCase(board.split('/').reverse().join('/'));
const startFor = (board, castling) => color => color === 'w'
  ? `${board} w ${castling} - 0 1`
  : `${flipFen(board)} w ${swapCase(castling).split('').sort().join('')} - 0 1`; // FEN wants KQkq order

const MODES = {
  draw: {
    name: 'Remis-Bot', icon: 'wK', elo: 'wie du', tag: '0.00',
    desc: 'Spielt so, dass die Bewertung bei 0.00 bleibt.',
    choose: ms => ({ pick: best(ms, m => -Math.abs(m.score)) }),
  },
  chaos: {
    name: 'Chaos-Bot', icon: 'bN', elo: 1200, tag: '+9 | -9',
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
    name: 'Gier-Bot', icon: 'bQ', elo: 800, tag: 'xD',
    desc: 'Schlägt immer die wertvollste Figur, die er kriegen kann. Egal was es kostet.',
    choose: ms => ({ pick: best(ms, m => (VALUE[m.move.captured] || 0) * 1e6 + m.score) }),
  },
  coward: {
    name: 'Angsthase', icon: 'wP', elo: 1800, tag: '0 x',
    desc: 'Schlägt nie eine Figur, außer er muss.',
    choose: ms => ({ pick: bestWhere(ms, m => !m.move.captured) }),
  },
  copycat: {
    name: 'Nachmacher', icon: 'wB', elo: 1000, tag: 'e4 e5',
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
    name: 'Königswanderer', icon: 'bK', elo: 600, tag: 'Ke2',
    desc: 'Zieht mit dem König, wann immer es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.piece === 'k') }),
  },
  pawns: {
    name: 'Bauernsturm', icon: 'bP', elo: 700, tag: 'g4 h4',
    desc: 'Zieht Bauern, solange er Bauern ziehen kann.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.piece === 'p') }),
  },
  second: {
    name: 'Zweitbester', icon: 'wR', elo: 2200, tag: '2.',
    desc: 'Spielt nie den besten Zug, immer den zweitbesten.',
    choose: ms => {
      const sorted = [...ms].sort((a, b) => b.score - a.score);
      return { pick: sorted[1] || sorted[0] };
    },
  },
  loser: {
    name: 'Verlierer', icon: 'wQ', elo: 100, tag: '-M1',
    desc: 'Versucht mit aller Kraft zu verlieren. Spielt immer den schlechtesten Zug.',
    choose: ms => ({ pick: best(ms, m => -m.score) }),
  },
  cat: {
    name: 'Katz und Maus', icon: 'bB', elo: 2000, tag: '+5.0',
    desc: 'Hält immer etwa 5 Bauern Vorsprung, setzt dich aber nie matt.',
    choose: ms => ({ pick: best(ms, m => -Math.abs(m.score - 500)) }),
  },
  rollercoaster: {
    name: 'Achterbahn', icon: 'wN', elo: 900, tag: '+3 -3',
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
    name: 'Schachgeber', icon: 'bR', elo: 1500, tag: '+',
    desc: 'Gibt Schach, wann immer es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => /[+#]/.test(m.move.san)) }),
  },
  knights: {
    name: 'Pferdenarr', icon: 'bN', elo: 1300, tag: 'Sf3',
    desc: 'Zieht nur mit Springern, solange es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.piece === 'n') }),
  },
  retreat: {
    name: 'Rückzieher', icon: 'wB', elo: 1400, tag: 'Lf1',
    desc: 'Zieht Figuren nach hinten, wann immer es geht.',
    choose: ms => ({ pick: bestWhere(ms, m => (rank(m.move.from) - rank(m.move.to)) * (m.move.color === 'w' ? 1 : -1) > 0) }),
  },
  lazy: {
    name: 'Faulpelz', icon: 'wP', elo: 1200, tag: '1 Feld',
    desc: 'Zieht immer so kurz wie möglich, am liebsten nur ein Feld.',
    choose: ms => ({ pick: best(ms, m => -dist(m.move) * 1e6 + m.score) }),
  },
  collector: {
    name: 'Sammler', icon: 'bR', elo: 2300, tag: '15/15',
    desc: 'Setzt dich erst matt, wenn er dir alle Figuren außer dem König abgenommen hat.',
    choose: (ms, game) => {
      const board = game.fen().split(' ')[0];
      const left = (board.match(game.turn() === 'w' ? /[pnbrq]/g : /[PNBRQ]/g) || []).length;
      if (!left) return { pick: best(ms), note: 'Jetzt darf er matt setzen' };
      return { pick: bestWhere(ms, m => !m.move.san.includes('#') && m.score < 50000), note: `Du hast noch ${left} Figuren` };
    },
  },
  queenhunter: {
    name: 'Damenjäger', icon: 'wQ', elo: 2000, tag: 'xD',
    desc: 'Schlägt deine Dame, sobald er kann. Auch wenn er dafür ein Matt verpasst.',
    choose: ms => ({ pick: bestWhere(ms, m => m.move.captured === 'q') }),
  },
  lightdark: {
    name: 'Hell und Dunkel', icon: 'wB', elo: 1600, tag: 'hell dunkel',
    desc: 'Zieht abwechselnd auf ein helles und ein dunkles Feld.',
    choose: (ms, game) => {
      const wantDark = ownMoves(game) % 2 === 1;
      return { pick: bestWhere(ms, m => dark(m.move.to) === wantDark), note: wantDark ? 'Diesmal: dunkles Feld' : 'Diesmal: helles Feld' };
    },
  },
  paranoid: {
    name: 'Bauernangst', icon: 'bP', elo: 1500, tag: 'B = D',
    desc: 'Hält jeden deiner Bauern für eine Dame.',
    // Show Stockfish your pawns as queens. Its moves are filtered to the real legal ones afterwards.
    fen: game => {
      const [board, turn, castling] = game.fen().split(' ');
      const fake = turn === 'w' ? board.replace(/p/g, 'q') : board.replace(/P/g, 'Q');
      return `${fake} ${turn} ${castling} - 0 1`;
    },
    choose: ms => ({ pick: best(ms) }),
  },
  wobbly: {
    name: 'Wackelkandidat', icon: 'wN', elo: 2300, tag: '5 %', group: 'Stärke',
    desc: 'Spielt perfekt, aber patzt bei jedem Zug mit 5 % Wahrscheinlichkeit.',
    choose: ms => Math.random() < 0.05
      ? { pick: best(ms, m => -m.score), note: 'Gepatzt' }
      : { pick: best(ms) },
  },
  wheel: {
    name: 'Glücksrad', icon: 'bQ', elo: 1500, tag: '1/2^n', group: 'Stärke',
    desc: 'Spielt den n-besten Zug mit Wahrscheinlichkeit (1/2)^n: halb so oft der beste, ein Viertel der zweitbeste und so weiter.',
    choose: ms => {
      const sorted = [...ms].sort((a, b) => b.score - a.score);
      let n = 0;
      while (Math.random() < 0.5 && n < sorted.length - 1) n++;
      return { pick: sorted[n], note: `Platz ${n + 1} von ${sorted.length}` };
    },
  },
  twoface: {
    name: 'Doppelleben', icon: 'bK', elo: 0, tag: '0 | 3600', group: 'Stärke',
    desc: 'Wechselt bei jedem Zug zwischen 0 ELO und 3600 ELO.',
    choose: (ms, game) => ownMoves(game) % 2
      ? { pick: best(ms), elo: 0 } // shows the strength of the next move
      : { pick: ms[Math.floor(Math.random() * ms.length)], elo: 3600 },
  },
  sensitive: {
    name: 'Mimose', icon: 'wK', elo: 3600, tag: '-300', group: 'Stärke',
    desc: 'Startet mit 3600 ELO und verliert 300 ELO, wenn du ihm Schach gibst.',
    choose: (ms, game, { state }) => {
      state.elo ??= 3600;
      if (/[+#]/.test(game.history().slice(-1)[0] || '')) state.elo = Math.max(0, state.elo - 300);
      return eloMove(ms, state.elo);
    },
  },
  tired: {
    name: 'Müder Fisch', icon: 'bB', elo: 3600, tag: '-50', group: 'Stärke',
    desc: 'Startet mit 3600 ELO und verliert mit jedem Zug 50 ELO.',
    choose: (ms, game) => eloMove(ms, 3600 - 50 * ownMoves(game)),
  },
  generous: {
    name: 'Lernender', icon: 'wR', elo: 200, tag: '+200', group: 'Stärke',
    desc: 'Startet mit 200 ELO und wird 200 ELO stärker, wenn du nicht den besten Zug spielst.',
    choose: (ms, game, { state, loss }) => {
      state.elo ??= 200;
      if (loss > 50) state.elo = Math.min(3600, state.elo + 200);
      return eloMove(ms, state.elo);
    },
  },
  latebloomer: {
    name: 'Spätzünder', icon: 'bN', elo: 0, tag: '+20/s', group: 'Stärke',
    desc: 'Startet mit 0 ELO und gewinnt pro Sekunde 20 ELO. Nach 3 Minuten spielt er perfekt.',
    choose: (ms, game, { elapsed }) => eloMove(ms, elapsed / 1000 * 20),
  },
  echo: {
    name: 'Echo', icon: 'wP', elo: 'wie du', tag: '?? ??', group: 'Stärke',
    desc: 'Spielt genau so gut wie dein letzter Zug. Verlierst du einen Bauern, verliert er auch einen.',
    choose: (ms, game, { loss }) => {
      if (loss == null) return { pick: best(ms) };
      const target = Math.max(...ms.map(m => m.score)) - loss;
      return { pick: best(ms, m => -Math.abs(m.score - target)), note: `Dein Zug hat ${(loss / 100).toFixed(1)} gekostet, seiner auch` };
    },
  },
  void: {
    name: 'Die Leere', icon: 'bK', elo: 1500, group: 'Horror',
    desc: 'Du siehst nur die Felder, die deine Figuren erreichen. Der Rest ist dunkel. Etwas schaut zurück.',
    hideMoves: true,
    // Squares you can see: your pieces and every square they could move to.
    visible: (game, player) => {
      const [board, , castling] = game.fen().split(' ');
      const view = new Chess();
      if (!view.load(`${board} ${player} ${castling} - 0 1`)) return null;
      const seen = new Set();
      for (const m of view.moves({ verbose: true })) { seen.add(m.from); seen.add(m.to); }
      for (const sq of SQUARES) if (game.get(sq)?.color === player) seen.add(sq);
      return seen;
    },
    choose: (ms, game, { state }) => {
      state.eyes = SQUARES[Math.floor(Math.random() * 64)]; // may land on a visible square, then it hides
      return { pick: byElo(ms, 1500) };
    },
  },
  freeze: {
    name: 'Die Starre', icon: 'wK', elo: 2000, group: 'Horror',
    desc: 'Vor jedem deiner Züge erstarrt eine deiner Figuren und kann nicht ziehen.',
    onTurn: (game, { state }) => {
      const movers = [...new Set(game.moves({ verbose: true }).map(m => m.from))];
      state.frozen = movers.length > 1 ? movers[Math.floor(Math.random() * movers.length)] : null; // never freeze your only option
      if (!state.frozen) return 'Diesmal erstarrt nichts';
      return `Erstarrt: ${NAME[game.get(state.frozen).type]} auf ${state.frozen}`;
    },
    choose: ms => ({ pick: byElo(ms, 2000) }),
  },
  scp173: {
    name: 'SCP-173', icon: 'scp173', elo: 2000, group: 'Horror', tag: '',
    desc: 'Die Statue steht auf dem Brett. Sie bewegt sich nur, wenn keine Figur sie ansieht, und beim Blinzeln.',
    choose: ms => ({ pick: byElo(ms, 2000) }),
    // SCP-173 (SCP Wiki, Moto42, CC BY-SA 3.0): cannot move while in anyone's line of sight,
    // so staff warn each other before blinking. It kills by snapping the neck.
    monster: {
      name: 'SCP-173',
      init: (game, state) => {
        state.mon = { img: 'scp173', sq: pick(SQUARES.filter(s => !game.get(s) && rank(s) >= 4 && rank(s) <= 5)), blink: 3 };
      },
      act: (game, state) => {
        const m = state.mon;
        const watchers = DIRS.map(d => firstPiece(game, m.sq, d)).filter(Boolean);
        const blink = --m.blink <= 0;
        if (blink) m.blink = 3;
        if (watchers.length && !blink)
          return { note: `${watchers.length} ${watchers.length === 1 ? 'Figur sieht' : 'Figuren sehen'} SCP-173 an. Blinzeln in ${m.blink} ${m.blink === 1 ? 'Zug' : 'Zügen'}.` };
        const why = blink ? 'Alle blinzeln.' : 'Niemand sieht hin.';
        const from = m.sq;
        // Neck snap: the closest piece within 3 squares (kings are spared, the game needs them).
        const near = SQUARES.filter(s => game.get(s) && game.get(s).type !== 'k' && cheb(s, from) <= 3)
          .sort((a, b) => cheb(a, from) - cheb(b, from) || Math.random() - 0.5);
        for (const v of near) {
          const g = withoutPiece(game, v);
          if (!g) continue;
          const note = `${why} SCP-173 hat ein Genick gebrochen. Opfer: ${pieceAt(game, v)}.`;
          m.sq = v;
          return { game: g, note };
        }
        const prey = SQUARES.filter(s => game.get(s) && game.get(s).type !== 'k').sort((a, b) => cheb(a, from) - cheb(b, from))[0];
        if (prey) m.sq = stepToward(game, from, prey, 3);
        return { note: `${why} Ein kratzendes Geräusch. SCP-173 hat sich bewegt.` };
      },
    },
  },
  scp096: {
    name: 'SCP-096', icon: 'scp096', elo: 2000, group: 'Horror', tag: '',
    desc: 'Läuft an der Wand auf und ab. Wer sein Gesicht sieht, wird gejagt und stirbt, auch ein König.',
    choose: ms => ({ pick: byElo(ms, 2000) }),
    // SCP-096 (SCP Wiki, Dr Dan, CC BY-SA 3.0): docile, paces along the east wall of its cell.
    // Whoever views its face is hunted down after a short delay, nothing stops it. Afterwards it sits for a while.
    monster: {
      name: 'SCP-096',
      init: (game, state) => {
        state.mon = { img: 'scp096', sq: pick(['h3', 'h4', 'h5', 'h6'].filter(s => !game.get(s))), mode: 'calm', dir: 1 };
      },
      face: m => file(m.sq) >= 101 ? [-1, 0] : [1, 0], // looks across the board, away from the nearer wall
      onMove: (state, move) => {
        const m = state.mon;
        if (!m.target) return;
        if (move.to === m.target) { m.target = null; m.mode = 'calm'; m.cls = ''; } // someone else got the viewer first
        else if (move.from === m.target) m.target = move.to; // it always knows where the viewer is
      },
      marks: (game, state) => {
        const m = state.mon, out = {};
        if (m.mode === 'calm') for (const s of ray(game, m.sq, MODES.scp096.monster.face(m))) out[s] = 'gaze';
        if (m.target) out[m.target] = 'hunted';
        return out;
      },
      act: (game, state, player) => {
        const m = state.mon, from = m.sq;
        if (m.mode === 'sit') {
          if (--m.timer <= 0) m.mode = 'calm';
          return { note: 'SCP-096 sitzt still da.' };
        }
        if (m.mode === 'scream') {
          m.mode = 'chase';
          return { note: `SCP-096 schreit und hält sich die Hände vors Gesicht. Gleich rennt es los. Ziel: ${pieceAt(game, m.target)}.` };
        }
        if (m.mode === 'chase') {
          const t = m.target, victim = t && game.get(t);
          if (!victim) { m.mode = 'calm'; m.target = null; m.cls = ''; return { note: 'SCP-096 beruhigt sich.' }; }
          if (cheb(from, t) > 4) {
            m.sq = stepToward(game, from, t, 4);
            return { note: `SCP-096 rennt. Ziel: ${pieceAt(game, t)}.` };
          }
          const what = pieceAt(game, t);
          m.target = null; m.cls = ''; m.mode = 'sit'; m.timer = 2;
          if (victim.type === 'k') {
            m.sq = t;
            return { over: victim.color === player ? 'SCP-096 hat deinen König getötet. Du hast verloren.' : 'SCP-096 hat Stockfishs König getötet. Du hast gewonnen.' };
          }
          const g = withoutPiece(game, t);
          if (!g) { m.mode = 'chase'; m.target = t; m.cls = 'rage'; return { note: 'SCP-096 steht direkt neben seinem Opfer.' }; }
          m.sq = t;
          return { game: g, note: `SCP-096 hat getötet: ${what}. Jetzt sitzt es still.` };
        }
        // Calm: one step along its wall, turning at the ends of ranks 3 to 6.
        let next = toSq(file(from) - 97, rank(from) - 1 + m.dir);
        if (!next || rank(next) < 3 || rank(next) > 6 || game.get(next)) {
          m.dir = -m.dir;
          next = toSq(file(from) - 97, rank(from) - 1 + m.dir);
        }
        if (next && rank(next) >= 3 && rank(next) <= 6 && !game.get(next)) m.sq = next;
        const viewer = firstPiece(game, m.sq, MODES.scp096.monster.face(m));
        if (!viewer) return { note: 'SCP-096 läuft ruhig an der Wand auf und ab.' };
        m.mode = 'scream'; m.target = viewer; m.cls = 'rage';
        return { note: `Sein Gesicht wurde gesehen von: ${pieceAt(game, viewer)}. SCP-096 fängt an zu schreien.` };
      },
    },
  },
  pawnarmy: {
    name: 'Bauernarmee', icon: 'wP', elo: 2500, tag: '16 B', group: 'Herausforderungen',
    desc: 'Du hast 16 Bauern statt 8. Stockfish spielt mit voller Stärke.',
    start: startFor('rnbqkbnr/pppppppp/8/8/8/PPPPPPPP/PPPPPPPP/RNBQKBNR', 'KQkq'),
    choose: ms => ({ pick: best(ms) }),
  },
  noqueen: {
    name: 'Ohne Dame', icon: 'bQ', elo: 2500, tag: '-D', group: 'Herausforderungen',
    desc: 'Stockfish spielt ohne Dame, aber mit voller Stärke.',
    start: startFor('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', 'KQkq'),
    choose: ms => ({ pick: best(ms) }),
  },
  knightsonly: {
    name: 'Nur Springer', icon: 'bN', elo: 2500, tag: '4 S', group: 'Herausforderungen',
    desc: 'Stockfish hat nur König, Bauern und vier Springer. Du hast alles.',
    start: startFor('nn2k1nn/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', 'KQ'),
    choose: ms => ({ pick: best(ms) }),
  },
};
