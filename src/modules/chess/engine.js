// modules/chess/engine.js — a pure puzzle session over chess.js.
//
// A Lichess puzzle is a FEN plus a line of UCI moves. The FIRST move is the
// opponent's setup move (played automatically); from the resulting position the
// solver plays the odd-indexed moves, with the even-indexed replies played back
// automatically. createSession() wraps one puzzle and exposes just what the
// board and the trainer need: the current position, whose move it is, which
// squares a piece may go to, whether a tried move is the solution's, and a way
// to reveal the rest of the line.
import { Chess } from 'chess.js';

const uciObj = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u.length > 4 ? u[4] : undefined });

export function createSession(puzzle) {
  const game = new Chess(puzzle.fen);
  const moves = puzzle.moves;
  const setup = uciObj(moves[0]);
  game.move(setup);                         // opponent's setup move
  const solverColor = game.turn();          // the side the solver plays
  let ply = 1;
  let last = { from: setup.from, to: setup.to };
  let status = 'playing';                    // 'playing' | 'solved'
  let mistakes = 0;
  const san = [];                            // SAN of the solution as it is played

  const expected = () => moves[ply];

  // Play the expected solver move, then its automatic reply.
  function advance() {
    const want = expected();
    san.push(game.move(uciObj(want)).san);
    last = { from: want.slice(0, 2), to: want.slice(2, 4) };
    ply++;
    let reply = null;
    if (ply < moves.length) {
      const opp = moves[ply];
      san.push(game.move(uciObj(opp)).san);
      reply = { from: opp.slice(0, 2), to: opp.slice(2, 4) };
      last = reply;
      ply++;
    }
    if (ply >= moves.length) status = 'solved';
    return reply;
  }

  function targets(square) {
    try { return game.moves({ square, verbose: true }).map((m) => m.to); }
    catch { return []; }
  }

  function tryMove(from, to, promotion) {
    if (status !== 'playing') return { correct: false, ignored: true };
    const uci = from + to + (promotion || '');
    if (uci !== expected()) { mistakes++; return { correct: false }; }
    const reply = advance();
    return { correct: true, done: status === 'solved', reply };
  }

  function reveal() {
    while (status === 'playing') advance();
    return san.slice();
  }

  // The remaining line as discrete plies, each with the board AFTER it and who
  // played it — for an animated reveal. Computed on a clone so it never disturbs
  // the live session (reveal() still drives the real state to solved).
  function plan() {
    const clone = new Chess(game.fen());
    const steps = [];
    for (let p = ply; p < moves.length; p++) {
      const u = moves[p];
      const mv = clone.move(uciObj(u));
      steps.push({
        from: u.slice(0, 2), to: u.slice(2, 4), san: mv.san,
        board: clone.board(), solver: (p - ply) % 2 === 0
      });
    }
    return steps;
  }

  function state() {
    return {
      board: game.board(),
      turn: game.turn(),
      solverColor,
      inCheck: game.isCheck(),
      last,
      status,
      mistakes,
      san: san.slice(),
      solverToMove: status === 'playing' && game.turn() === solverColor
    };
  }

  return {
    state, targets, tryMove, reveal, plan,
    hintFrom: () => (status === 'playing' ? expected().slice(0, 2) : null),
    solverColor, solverMoves: Math.ceil((moves.length - 1) / 2)
  };
}
