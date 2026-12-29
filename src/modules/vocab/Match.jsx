import { useEffect, useRef, useState } from 'react';
import { ACCENTS, LABELS } from './deck.js';
import { MATCH_PENALTY, TICK, buildMatch, matchTime, normaliseMatchPairs } from './games.js';
import { NotEnough } from './GameSummary.jsx';

// Words on the left, meanings on the right, and a clock. Tap one of each to
// pair them. How many is the hall's knob, not this screen's: four, six or
// eight, chosen before the run starts, because a grid that resized mid-round
// would be a different game halfway through.
//
// In Joker this is the best thing in the Arcade: the two sides are in
// different languages, chosen per pair, so a grid reads Fernweh ↔ wanderlust,
// sprezzatura ↔ nonchalance étudiée. A grid at once, none of it in the
// language you're thinking in.
//
// A wrong pairing costs three seconds and counts against the word you were
// trying to place. Running out counts every unpaired word as a miss, which is
// what it is.
// `calm` is the untimed study variant (the "Match · Calm" game): no clock, no
// time penalty, and no scoring at all — it never reports a result, so no word's
// level moves and no best is kept. Everything else is the same grid, so it's
// the same thing to learn, just without the pressure.
export function Match({ deck, joker, pairs, best, report, recordBest, onEnd, onExit, calm }) {
  const timed = !calm;
  const [grid] = useState(() => buildMatch(deck, { joker, size: normaliseMatchPairs(pairs) }));
  const [solved, setSolved] = useState([]);
  const [left, setLeft] = useState(null);
  const [right, setRight] = useState(null);
  const [wrong, setWrong] = useState(null);
  const [misses, setMisses] = useState(0);
  const [remaining, setRemaining] = useState(() => (calm ? 0 : matchTime(grid.size)));
  const over = useRef(false);

  useEffect(() => {
    if (calm || over.current || !grid.size) return undefined;
    const id = setInterval(() => setRemaining(r => Math.max(0, r - TICK)), TICK);
    return () => clearInterval(id);
  }, [grid.size]);

  useEffect(() => {
    if (calm || remaining > 0 || over.current || !grid.size) return;
    for (const p of grid.pairs) if (!solved.includes(p.id)) report(p.entry, false);
    finish('Out of time');
  }, [remaining]);

  if (!grid.size) {
    return <NotEnough why="Too few words here to fill a grid — try another filter." onExit={onExit} />;
  }

  const byId = id => grid.pairs.find(p => p.id === id);
  const limit = matchTime(grid.size);
  const share = Math.max(0, Math.min(1, remaining / limit));

  function finish(why, cleared = solved.length) {
    if (over.current) return;
    over.current = true;
    if (calm) {
      // No score, no best, no levels moved — just a quiet close with a way to
      // go again. (Calm only ever finishes by clearing the whole grid.)
      onEnd({
        practice: true,
        title: 'All paired',
        detail: misses > 0
          ? `${misses} wrong pairing${misses === 1 ? '' : 's'} along the way`
          : 'Cleared with none wrong'
      });
      return;
    }
    const spare = cleared === grid.size ? Math.round(remaining / 1000) : 0;
    const beaten = recordBest(spare);
    onEnd({
      title: 'Match',
      score: `${cleared}/${grid.size}`,
      tone: cleared === grid.size ? 'win' : 'loss',
      detail: `${why} · ${misses} wrong pairing${misses === 1 ? '' : 's'}`,
      best: beaten && spare > 0
        ? (best ? `New best — ${spare}s to spare beats ${best}s` : `First on the board: ${spare}s to spare`)
        : (best ? `Best so far: ${best}s to spare` : null)
    });
  }

  // Either column can be tapped first: forcing an order would be a rule you
  // have to learn before you can play.
  function pick(side, id) {
    if (over.current || solved.includes(id)) return;
    const other = side === 'left' ? right : left;
    if (side === 'left') setLeft(id); else setRight(id);
    setWrong(null);
    if (other == null) return;

    if (other === id) {                       // the two halves of one word
      const next = [...solved, id];
      setSolved(next);
      setLeft(null);
      setRight(null);
      if (!calm) report(byId(id).entry, true);   // calm keeps no score
      if (next.length === grid.size) finish('Grid cleared', next.length);
      return;
    }

    const attempted = side === 'left' ? id : other;   // the word being placed
    if (!calm) report(byId(attempted).entry, false);  // calm keeps no score
    setMisses(m => m + 1);                             // still flags the slip, gently
    setWrong(side === 'left' ? [id, other] : [other, id]);
    if (!calm) setRemaining(r => Math.max(0, r - MATCH_PENALTY));
    setLeft(null);
    setRight(null);
  }

  const cell = (side, id) => {
    const p = byId(id);
    const done = solved.includes(id);
    const chosen = (side === 'left' ? left : right) === id;
    const missed = wrong && wrong[side === 'left' ? 0 : 1] === id;
    return (
      <button
        key={id}
        className={'match-cell' + (done ? ' done' : '') + (chosen ? ' on' : '') + (missed ? ' miss' : '')}
        style={{ '--accent': ACCENTS[side === 'left' ? p.leftLang : p.rightLang] }}
        disabled={done}
        lang={side === 'left' ? p.leftLang : p.rightLang}
        onClick={() => pick(side, id)}
      >
        {side === 'left' ? p.left : p.right}
        {joker && (
          <span className="match-lang">{LABELS[side === 'left' ? p.leftLang : p.rightLang]}</span>
        )}
      </button>
    );
  };

  return (
    <div className="study">
      <div className="study-bar">
        <span>{solved.length}/{grid.size} paired</span>
        <span className="study-mid">{misses > 0 ? `${misses} wrong` : ''}</span>
        <span>{timed ? `${(remaining / 1000).toFixed(1)}s` : 'calm'}</span>
      </div>

      {timed ? (
        <>
          <div className={'clock' + (share < 0.25 ? ' urgent' : '')}>
            <span style={{ width: `${share * 100}%` }} />
          </div>
          <p className="hint clock-note">
            {joker ? 'Each pair crosses two languages' : 'Word to meaning'} · a wrong
            pairing costs {MATCH_PENALTY / 1000}s
          </p>
        </>
      ) : (
        <p className="hint clock-note">
          {joker ? 'Each pair crosses two languages' : 'Word to meaning'} · no clock, no scoring — just learn
        </p>
      )}

      {/* the density follows the grid: four pairs get room to breathe, eight
          get tightened so sixteen cells still fit a phone without scrolling */}
      <div className={'match-grid' + (grid.size >= 7 ? ' dense' : grid.size <= 4 ? ' roomy' : '')}>
        <div className="match-col">{grid.leftOrder.map(id => cell('left', id))}</div>
        <div className="match-col">{grid.rightOrder.map(id => cell('right', id))}</div>
      </div>
    </div>
  );
}
