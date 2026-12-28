// modules/chess/Game.jsx — one running game for all three Arena modes.
//
// It hands the board one puzzle at a time (the trainer's engine, untouched),
// checks each move against the solution, and keeps the mode's running state:
// a clock for Storm, lives for Survival, a bare streak for Serie. A wrong move
// fails the current puzzle — no retries, it is a game — and the correct move is
// shown for a beat before the next puzzle. Solving plays the automatic replies
// exactly as the trainer does. The spaced-repetition record is never touched:
// this is practice, and the best run is all that is kept (by the Arena shell).
import { useEffect, useMemo, useRef, useState } from 'react';
import Board from './Board.jsx';
import { createSession } from './engine.js';
import {
  buildDeck, comboBonus, STURM_MS, STURM_WRONG_PENALTY_MS, SURVIVAL_LIVES
} from './games.js';

const FILES = 'abcdefgh';
function kingSquare(board, color) {
  for (let ri = 0; ri < 8; ri++) for (let fi = 0; fi < 8; fi++) {
    const c = board[ri][fi];
    if (c && c.type === 'k' && c.color === color) return FILES[fi] + (8 - ri);
  }
  return null;
}

const TICK = 100;      // storm clock resolution (ms)
const MISS_MS = 1000;  // how long the correct move is shown after a miss
const SOLVE_MS = 520;  // how long the solved position holds before the next

const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function Game({ mode, onEnd, onExit }) {
  const deck = useMemo(() => buildDeck(), []);
  const [idx, setIdx] = useState(0);
  const [solved, setSolved] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [lives, setLives] = useState(SURVIVAL_LIVES);
  const [timeLeft, setTimeLeft] = useState(STURM_MS);
  const [feedback, setFeedback] = useState(null);   // { tone, text }
  const [miss, setMiss] = useState(null);           // { from } — the right move, shown briefly
  const [paused, setPaused] = useState(false);      // blocks input during a miss/solve beat
  const [tick, setTick] = useState(0);              // re-render after automatic replies
  const [over, setOver] = useState(false);

  // Refs so the clock's end() and the delayed advances read fresh values
  // rather than the render they were scheduled in.
  const solvedRef = useRef(0);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const livesRef = useRef(SURVIVAL_LIVES);
  const endedRef = useRef(false);
  const missT = useRef(null);
  const solveT = useRef(null);
  const clockT = useRef(null);

  const puzzle = deck.length ? deck[idx % deck.length] : null;
  const session = useMemo(() => (puzzle ? createSession(puzzle) : null), [puzzle && puzzle.id, idx]);

  // Storm clock: tick down; a separate effect ends the run when it reaches 0,
  // so no setState is called from inside another setState's updater.
  useEffect(() => {
    if (mode !== 'sturm' || over) return undefined;
    clockT.current = setInterval(() => setTimeLeft((t) => Math.max(0, t - TICK)), TICK);
    return () => clearInterval(clockT.current);
  }, [mode, over]);

  useEffect(() => {
    if (mode === 'sturm' && !over && timeLeft <= 0) end();
  }, [timeLeft, mode, over]);

  useEffect(() => () => {
    clearInterval(clockT.current); clearTimeout(missT.current); clearTimeout(solveT.current);
  }, []);

  if (!session) return <div className="chess-loading">Keine Aufgaben.</div>;

  const st = session.state();
  const check = st.inCheck ? kingSquare(st.board, st.turn) : null;
  const canMove = !over && !paused && st.solverToMove;
  const youAre = session.solverColor === 'w' ? 'Weiss' : 'Schwarz';

  function end() {
    if (endedRef.current) return;
    endedRef.current = true;
    clearInterval(clockT.current); clearTimeout(missT.current); clearTimeout(solveT.current);
    setOver(true);
    const n = solvedRef.current;
    const common = { game: mode, score: n, value: n };
    if (mode === 'sturm') {
      onEnd({ ...common, title: 'Zeit!', unit: 'gelöst',
        detail: `Beste Serie am Stück: ${bestComboRef.current}`, tone: n > 0 ? 'good' : '' });
    } else if (mode === 'ueberleben') {
      onEnd({ ...common, title: 'Vorbei', unit: 'gelöst',
        detail: 'Keine Leben mehr.', tone: n > 0 ? 'good' : '' });
    } else {
      onEnd({ ...common, title: 'Serie beendet', unit: 'in Folge',
        detail: n > 0 ? 'Ein Fehler hat sie beendet.' : 'Gleich der erste daneben.', tone: n > 0 ? 'good' : '' });
    }
  }

  function advance() {
    setPaused(false);
    setMiss(null);
    setFeedback(null);
    setIdx((i) => i + 1);
  }

  function onSolve() {
    const n = solvedRef.current + 1; solvedRef.current = n; setSolved(n);
    let text = 'Gelöst!';
    if (mode === 'sturm') {
      const c = comboRef.current + 1; comboRef.current = c; setCombo(c);
      if (c > bestComboRef.current) { bestComboRef.current = c; setBestCombo(c); }
      const bonus = comboBonus(c);
      if (bonus) { setTimeLeft((t) => t + bonus); text = `Serie ${c} — +${bonus / 1000}s`; }
    }
    setFeedback({ tone: 'good', text });
    setPaused(true);
    solveT.current = setTimeout(advance, SOLVE_MS);
  }

  function onWrong() {
    const plan = session.plan();
    const right = plan[0] || null;
    setMiss(right ? { from: right.from } : null);
    setPaused(true);

    if (mode === 'sturm') {
      comboRef.current = 0; setCombo(0);
      setTimeLeft((t) => Math.max(0, t - STURM_WRONG_PENALTY_MS));
    } else if (mode === 'ueberleben') {
      const l = livesRef.current - 1; livesRef.current = l; setLives(l);
    }
    setFeedback({ tone: 'bad', text: right ? `Daneben — richtig: ${right.san}` : 'Daneben.' });

    missT.current = setTimeout(() => {
      if (mode === 'ueberleben' && livesRef.current <= 0) { end(); return; }
      if (mode === 'serie') { end(); return; }
      advance();
    }, MISS_MS);
  }

  function onPick(from, to, promo) {
    if (!canMove) return;
    const r = session.tryMove(from, to, promo);
    if (!r.correct) { onWrong(); return; }
    setTick((t) => t + 1);
    if (r.done) onSolve();
    else setFeedback({ tone: 'good', text: 'Richtig — weiter.' });
  }

  return (
    <div className="chess-game">
      <div className="arena-playbar">
        <button className="btn-link" onClick={onExit}>← Halle</button>
        <span className="arena-playmode">{youAre} am Zug</span>
      </div>

      <div className={'arena-hud mode-' + mode}>
        {mode === 'sturm' && (
          <>
            <span className={'hud-clock' + (timeLeft <= 15000 ? ' low' : '')}>{fmtClock(timeLeft)}</span>
            <span className="hud-stat"><b>{solved}</b> gelöst</span>
            <span className="hud-stat">Serie <b>{combo}</b></span>
          </>
        )}
        {mode === 'ueberleben' && (
          <>
            <span className="hud-lives" aria-label={`${lives} Leben`}>
              {Array.from({ length: SURVIVAL_LIVES }, (_, i) => (
                <span key={i} className={'heart' + (i < lives ? '' : ' gone')}>♥</span>
              ))}
            </span>
            <span className="hud-stat"><b>{solved}</b> gelöst</span>
          </>
        )}
        {mode === 'serie' && (
          <span className="hud-stat big">Serie <b>{solved}</b></span>
        )}
      </div>

      <Board
        board={st.board}
        orientation={session.solverColor}
        last={st.last}
        check={check}
        mark={miss ? miss.from : null}
        anim={tick}
        interactive={canMove}
        getTargets={(sq) => session.targets(sq)}
        onPick={onPick}
      />

      <div className={'chess-feedback ' + (feedback ? feedback.tone : '')} aria-live="polite" aria-atomic="true">
        {feedback ? feedback.text : (session.solverMoves > 1 ? 'Finde die stärkste Fortsetzung.' : 'Finde den besten Zug.')}
      </div>
    </div>
  );
}
