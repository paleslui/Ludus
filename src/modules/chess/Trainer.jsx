// modules/chess/Trainer.jsx — the tactics trainer. It hands the board one
// puzzle at a time, checks each move against the solution, plays the replies,
// and when a puzzle is done folds the result into the little spaced-repetition
// record so it comes back on its own schedule — the same idea as the daily
// words, on a board. Help used (a hint or the revealed line) means the puzzle
// is not counted as clean and returns sooner.
import { useEffect, useMemo, useState } from 'react';
import Board from './Board.jsx';
import { createSession } from './engine.js';
import PUZZLES from './data/puzzles.json';
import { SRS_KEY, STATS_KEY, schedule, isDue, todayKey, tallyStats } from './srs.js';

const MOTIF = {
  mateIn1: 'Matt in 1', mateIn2: 'Matt in 2', mateIn3: 'Matt in 3', fork: 'Gabel',
  pin: 'Fesselung', skewer: 'Spieß', hangingPiece: 'Hängende Figur',
  discoveredAttack: 'Abzug', doubleCheck: 'Doppelschach', backRankMate: 'Grundreihenmatt',
  deflection: 'Ablenkung', sacrifice: 'Opfer', trappedPiece: 'Gefangene Figur',
  interference: 'Unterbrechung', clearance: 'Räumung', attraction: 'Hinlenkung',
  xRayAttack: 'Röntgenangriff', smotheredMate: 'Ersticktes Matt', promotion: 'Umwandlung',
  intermezzo: 'Zwischenzug', capturingDefender: 'Verteidiger schlagen', promotion2: 'Umwandlung'
};
const BAND = { easy: 'leicht', medium: 'mittel', hard: 'schwer' };
const BAND_ORDER = { easy: 0, medium: 1, hard: 2 };
const FILES = 'abcdefgh';

function kingSquare(board, color) {
  for (let ri = 0; ri < 8; ri++) for (let fi = 0; fi < 8; fi++) {
    const c = board[ri][fi];
    if (c && c.type === 'k' && c.color === color) return FILES[fi] + (8 - ri);
  }
  return null;
}

function buildQueue(srs, today) {
  const due = PUZZLES.filter((p) => srs[p.id] && isDue(srs[p.id], today))
    .sort((a, b) => a.rating - b.rating);
  const fresh = PUZZLES.filter((p) => !srs[p.id])
    .sort((a, b) => (BAND_ORDER[a.band] - BAND_ORDER[b.band]) || (a.rating - b.rating));
  const q = [...due, ...fresh];
  if (q.length) return q;
  return [...PUZZLES].sort((a, b) => (srs[a.id]?.due || '').localeCompare(srs[b.id]?.due || '') || a.rating - b.rating);
}

export default function Trainer({ ctx }) {
  const [ready, setReady] = useState(false);
  const [srs, setSrs] = useState({});
  const [stats, setStats] = useState(null);
  const [queue, setQueue] = useState([]);
  const [pos, setPos] = useState(0);

  const [tick, setTick] = useState(0);
  const [feedback, setFeedback] = useState(null);     // {tone:'good'|'bad'|'neutral', text}
  const [hint, setHint] = useState(null);
  const [usedHelp, setUsedHelp] = useState(false);
  const [solvedLine, setSolvedLine] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const s = (await ctx.storage.get(SRS_KEY)) || {};
      const st = (await ctx.storage.get(STATS_KEY)) || null;
      if (!live) return;
      setSrs(s);
      setStats(st);
      setQueue(buildQueue(s, todayKey()));
      setReady(true);
    })();
    return () => { live = false; };
  }, []);

  const puzzle = queue[pos] || null;
  const session = useMemo(() => (puzzle ? createSession(puzzle) : null), [puzzle && puzzle.id]);

  // reset the per-puzzle working state whenever the puzzle changes
  useEffect(() => { setFeedback(null); setHint(null); setUsedHelp(false); setSolvedLine(null); setTick(0); }, [puzzle && puzzle.id]);

  if (!ready) return <div className="chess-loading">…</div>;
  if (!puzzle || !session) return <div className="chess-loading">Keine Aufgaben.</div>;

  const st = session.state();
  const check = st.inCheck ? kingSquare(st.board, st.turn) : null;
  const solved = st.status === 'solved';

  function persist(nextSrs, nextStats) {
    setSrs(nextSrs); ctx.storage.set(SRS_KEY, nextSrs);
    if (nextStats) { setStats(nextStats); ctx.storage.set(STATS_KEY, nextStats); }
  }

  function finish(good) {
    const entry = schedule(srs[puzzle.id], good);
    const nextSrs = { ...srs, [puzzle.id]: entry };
    const nextStats = tallyStats(stats, good);
    persist(nextSrs, nextStats);
  }

  function onPick(from, to, promo) {
    if (solved) return;
    const r = session.tryMove(from, to, promo);
    setHint(null);
    if (!r.correct) {
      setFeedback({ tone: 'bad', text: 'Nicht ganz — versuch einen anderen Zug.' });
      return;
    }
    setTick((t) => t + 1);
    if (r.done) {
      const clean = session.state().mistakes === 0 && !usedHelp;
      finish(clean);
      setFeedback({ tone: 'good', text: clean ? 'Gelöst — sauber!' : 'Gelöst.' });
    } else {
      setFeedback({ tone: 'good', text: 'Richtig — weiter.' });
    }
  }

  function showHint() {
    if (solved) return;
    setUsedHelp(true);
    setHint(session.hintFrom());
    setFeedback({ tone: 'neutral', text: 'Diese Figur zieht.' });
  }

  function reveal() {
    if (solved) return;
    const line = session.reveal();
    setUsedHelp(true);
    setTick((t) => t + 1);
    finish(false);
    setSolvedLine(line);
    setFeedback({ tone: 'neutral', text: 'Lösung gezeigt.' });
  }

  function next() {
    if (pos + 1 < queue.length) { setPos(pos + 1); return; }
    const q = buildQueue(srs, todayKey());
    setQueue(q); setPos(0);
  }

  const dueCount = PUZZLES.filter((p) => srs[p.id] && isDue(srs[p.id], todayKey())).length;
  const youAre = session.solverColor === 'w' ? 'Weiss' : 'Schwarz';

  return (
    <div className="chess-trainer">
      <div className="chess-head">
        <div>
          <span className="chess-kicker">{MOTIF[puzzle.motif] || 'Taktik'}</span>
          <span className="chess-sub"> · {BAND[puzzle.band]} · {puzzle.rating}</span>
        </div>
        <span className="chess-sub">{solved ? 'gelöst' : `${youAre} am Zug`}</span>
      </div>

      <Board
        board={st.board}
        orientation={session.solverColor}
        last={st.last}
        check={check}
        hint={hint}
        interactive={!solved && st.solverToMove}
        getTargets={(sq) => session.targets(sq)}
        onPick={onPick}
      />

      <div className={'chess-feedback ' + (feedback ? feedback.tone : '')} aria-live="polite" aria-atomic="true">
        {feedback ? feedback.text : (session.solverMoves > 1 ? 'Finde die stärkste Fortsetzung.' : 'Finde den besten Zug.')}
        {solvedLine && <span className="chess-line"> {solvedLine.join(' ')}</span>}
      </div>

      <div className="chess-controls">
        {!solved && <button className="chess-btn" onClick={showHint}>Hinweis</button>}
        {!solved && <button className="chess-btn" onClick={reveal}>Lösung</button>}
        {solved && <button className="chess-btn primary" onClick={next}>Nächste</button>}
        <span className="chess-due">{dueCount > 0 ? `${dueCount} fällig` : 'alles frisch'}</span>
      </div>
    </div>
  );
}
