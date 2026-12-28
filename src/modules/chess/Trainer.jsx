// modules/chess/Trainer.jsx — the tactics trainer. It hands the board one
// puzzle at a time, checks each move against the solution, plays the replies,
// and when a puzzle is done folds the result into the little spaced-repetition
// record so it comes back on its own schedule — the same idea as the daily
// words, on a board. Help used (a hint or the revealed line) means the puzzle
// is not counted as clean and returns sooner. A puzzle opened from the library
// is shown directly; "Nächste" then returns to the scheduled queue.
//
// "Lösung" doesn't jump to the end: it plays the remaining line move by move,
// sliding each piece and lighting the file and rank it touches (on the board's
// edges and in a readout below it), first the from-square, then the to-square.
import { useEffect, useMemo, useRef, useState } from 'react';
import Board from './Board.jsx';
import { createSession } from './engine.js';
import PUZZLES from './data/puzzles.json';
import { MOTIF, BAND } from './labels.js';
import { SRS_KEY, STATS_KEY, schedule, isDue, todayKey, tallyStats } from './srs.js';

const BAND_ORDER = { easy: 0, medium: 1, hard: 2 };
const FILES = 'abcdefgh';
const BY_ID = Object.fromEntries(PUZZLES.map((p) => [p.id, p]));

// How long each beat of the reveal lasts: the from-square lit, then the slide
// to the to-square.
const FROM_MS = 440;
const TO_MS = 660;

function kingSquare(board, color) {
  for (let ri = 0; ri < 8; ri++) for (let fi = 0; fi < 8; fi++) {
    const c = board[ri][fi];
    if (c && c.type === 'k' && c.color === color) return FILES[fi] + (8 - ri);
  }
  return null;
}

function buildQueue(srs, today) {
  const due = PUZZLES.filter((p) => srs[p.id] && isDue(srs[p.id], today)).sort((a, b) => a.rating - b.rating);
  const fresh = PUZZLES.filter((p) => !srs[p.id]).sort((a, b) => (BAND_ORDER[a.band] - BAND_ORDER[b.band]) || (a.rating - b.rating));
  const q = [...due, ...fresh];
  if (q.length) return q;
  return [...PUZZLES].sort((a, b) => (srs[a.id]?.due || '').localeCompare(srs[b.id]?.due || '') || a.rating - b.rating);
}

export default function Trainer({ ctx, picked, onConsumePicked }) {
  const [ready, setReady] = useState(false);
  const [srs, setSrs] = useState({});
  const [stats, setStats] = useState(null);
  const [queue, setQueue] = useState([]);
  const [pos, setPos] = useState(0);

  const [tick, setTick] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [hint, setHint] = useState(null);
  const [usedHelp, setUsedHelp] = useState(false);
  const [solvedLine, setSolvedLine] = useState(null);
  const [play, setPlay] = useState(null);        // active reveal frame, or null
  const [replay, setReplay] = useState(0);        // bump to re-start the same puzzle
  const [practice, setPractice] = useState(false); // a repeat: don't touch the SRS again
  const timerRef = useRef(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const s = (await ctx.storage.get(SRS_KEY)) || {};
      const st = (await ctx.storage.get(STATS_KEY)) || null;
      if (!live) return;
      setSrs(s); setStats(st); setQueue(buildQueue(s, todayKey())); setReady(true);
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const puzzle = picked ? BY_ID[picked] : (queue[pos] || null);
  const session = useMemo(() => (puzzle ? createSession(puzzle) : null), [puzzle && puzzle.id, replay]);

  useEffect(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    setPlay(null); setFeedback(null); setHint(null); setUsedHelp(false); setSolvedLine(null); setTick(0);
  }, [puzzle && puzzle.id, replay]);
  // A genuinely new puzzle leaves practice mode; a repeat (replay bump) keeps it.
  useEffect(() => { setPractice(false); }, [puzzle && puzzle.id]);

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
    if (practice) return;   // a repeat is just practice — the record already stands
    const entry = schedule(srs[puzzle.id], good);
    persist({ ...srs, [puzzle.id]: entry }, tallyStats(stats, good));
  }

  // Re-start the very same puzzle from the top (practice; the SRS stays put).
  function repeat() {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    setPractice(true); setReplay((r) => r + 1);
  }

  function onPick(from, to, promo) {
    if (solved || play) return;
    const r = session.tryMove(from, to, promo);
    setHint(null);
    if (!r.correct) { setFeedback({ tone: 'bad', text: 'Nicht ganz — versuch einen anderen Zug.' }); return; }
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
    if (solved || play) return;
    setUsedHelp(true); setHint(session.hintFrom());
    setFeedback({ tone: 'neutral', text: 'Diese Figur zieht.' });
  }

  // Play the remaining line move by move. Each move is two beats: the from-square
  // and its file/rank lit, then the piece slides to the to-square with its own
  // file/rank lit. When the line is done, the real session is driven to solved.
  function reveal() {
    if (solved || play) return;
    setUsedHelp(true);
    const steps = session.plan();
    if (!steps.length) {
      const line = session.reveal(); finish(false);
      setSolvedLine(line); setTick((t) => t + 1);
      setFeedback({ tone: 'neutral', text: 'Lösung gezeigt.' });
      return;
    }

    const frames = [];
    let prev = st.board, ak = 1;
    for (const s of steps) {
      frames.push({ board: prev, last: null, glow: { file: s.from[0], rank: s.from[1] }, mark: s.from, sq: s.from, animKey: ak++ });
      frames.push({ board: s.board, last: { from: s.from, to: s.to }, glow: { file: s.to[0], rank: s.to[1] }, mark: s.to, sq: s.to, animKey: ak++ });
      prev = s.board;
    }

    let i = 0;
    setFeedback({ tone: 'neutral', text: 'Lösung …' });
    const run = () => {
      if (i >= frames.length) {
        timerRef.current = null;
        session.reveal(); finish(false);
        setSolvedLine(steps.map((s) => s.san));
        setPlay(null); setTick((t) => t + 1);
        setFeedback({ tone: 'neutral', text: 'Lösung gezeigt.' });
        return;
      }
      const f = frames[i]; const isFrom = (i % 2 === 0); i++;
      setPlay(f);
      timerRef.current = setTimeout(run, isFrom ? FROM_MS : TO_MS);
    };
    run();
  }

  function next() {
    if (picked) { onConsumePicked(); return; }
    if (pos + 1 < queue.length) { setPos(pos + 1); return; }
    setQueue(buildQueue(srs, todayKey())); setPos(0);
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
        board={play ? play.board : st.board}
        orientation={session.solverColor}
        last={play ? play.last : st.last}
        check={play ? null : check}
        hint={hint}
        mark={play ? play.mark : null}
        glow={play ? play.glow : null}
        anim={play ? play.animKey : tick}
        interactive={!play && !solved && st.solverToMove}
        getTargets={(sq) => session.targets(sq)}
        onPick={onPick}
      />

      <div className={'chess-readout' + (play ? ' on' : '')} aria-hidden={!play}>
        {play && <span className="chess-readout-sq">{play.sq}</span>}
      </div>

      <div className={'chess-feedback ' + (feedback ? feedback.tone : '')} aria-live="polite" aria-atomic="true">
        {feedback ? feedback.text : (session.solverMoves > 1 ? 'Finde die stärkste Fortsetzung.' : 'Finde den besten Zug.')}
        {solvedLine && <span className="chess-line"> {solvedLine.join(' ')}</span>}
      </div>

      <div className="chess-controls">
        {!solved && !play && <button className="chess-btn" onClick={showHint}>Hinweis</button>}
        {!solved && !play && <button className="chess-btn" onClick={reveal}>Lösung</button>}
        {play && <button className="chess-btn" disabled>Lösung …</button>}
        {solved && <button className="chess-btn" onClick={repeat}>Wiederholen</button>}
        {solved && <button className="chess-btn primary" onClick={next}>Nächste</button>}
        <span className="chess-due">{picked ? 'aus Bibliothek' : (dueCount > 0 ? `${dueCount} fällig` : 'alles frisch')}</span>
      </div>
    </div>
  );
}
