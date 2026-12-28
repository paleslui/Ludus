// modules/chess/Arena.jsx — the gaming hall for the chess side.
//
// The vocabulary module has its Arcade; this is the board's. One menu of three
// games, a device-local best per game, and a shared end screen — the same shape
// the Arcade uses, so the two subjects feel like one app. The hall hands a mode
// to Game and gets out of the way; when a run ends it records the best (if it
// was beaten) and shows the summary, with a way back to the hall or straight
// into another run.
import { useEffect, useRef, useState } from 'react';
import Game from './Game.jsx';
import { BESTS, GAMES, gameById, isBest } from './games.js';

const ARENA_KEY = 'chess.arena';   // { bests: { sturm, ueberleben, serie } } — device-local

const GLYPH = { sturm: '⚡', ueberleben: '♥', serie: '↝' };

export default function Arena({ ctx }) {
  const [bests, setBests] = useState(null);
  const [game, setGame] = useState(null);   // the active mode id, or null in the hall
  const [run, setRun] = useState(0);         // remount nonce: "Nochmal" restarts the same mode
  const [ended, setEnded] = useState(null);  // the finished run's summary, or null
  const bestsRef = useRef({});

  useEffect(() => {
    let live = true;
    ctx.storage.get(ARENA_KEY).then((v) => {
      if (!live) return;
      const b = (v && v.bests) || {};
      bestsRef.current = b;
      setBests(b);
    });
    return () => { live = false; };
  }, []);

  function play(id) { setEnded(null); setGame(id); setRun((r) => r + 1); }
  function quit() { setGame(null); setEnded(null); }

  async function finish(summary) {
    const cur = bestsRef.current || {};
    const prev = cur[summary.game] || 0;
    const newBest = isBest(summary.game, summary.value, cur);
    if (newBest) {
      const next = { ...cur, [summary.game]: summary.value };
      bestsRef.current = next;
      setBests(next);
      await ctx.storage.set(ARENA_KEY, { bests: next });
    }
    setEnded({ ...summary, newBest, best: Math.max(prev, summary.value) });
  }

  if (!bests) return <div className="chess-loading">…</div>;

  // The end screen — one shape for all three modes, so the number that matters
  // (how far you got) is always in the same place.
  if (ended) {
    const meta = gameById(ended.game);
    return (
      <div className="chess-arena">
        <div className="arena-end">
          <p className="arena-over">{ended.title}</p>
          <div className={'arena-score' + (ended.tone ? ' ' + ended.tone : '')}>{ended.score}</div>
          <p className="arena-scoreunit">{ended.unit}</p>
          {ended.detail && <p className="arena-detail">{ended.detail}</p>}
          <p className={'arena-best' + (ended.newBest ? ' hit' : '')}>
            {ended.newBest ? '★ Neuer Bestwert' : `Bestwert: ${ended.best}`}
          </p>
          <div className="arena-end-btns">
            <button className="chess-btn primary" onClick={() => play(ended.game)}>Nochmal</button>
            <button className="chess-btn" onClick={quit}>Zur Halle</button>
          </div>
          <p className="arena-foot-note">{meta ? meta.blurb : ''}</p>
        </div>
      </div>
    );
  }

  if (game) {
    return (
      <div className="chess-arena">
        <Game key={game + ':' + run} mode={game} onEnd={finish} onExit={quit} />
      </div>
    );
  }

  // The hall.
  return (
    <div className="chess-arena">
      <p className="arena-lede">Dieselben Taktiken wie im Trainer — hier als Spiel. Das SRS bleibt unberührt.</p>
      <div className="arena-cards">
        {GAMES.map((g) => {
          const best = bests[g.id] || 0;
          const b = BESTS[g.id];
          return (
            <button key={g.id} type="button" className="arena-card" onClick={() => play(g.id)}>
              <span className="arena-card-glyph" aria-hidden="true">{GLYPH[g.id] || '◆'}</span>
              <span className="arena-card-body">
                <span className="arena-card-name">{g.label}</span>
                <span className="arena-card-blurb">{g.blurb}</span>
              </span>
              <span className="arena-card-best">
                <span className="k">{b.label}</span>
                <span className={'v' + (best > 0 ? ' good' : '')}>{best > 0 ? best + (b.unit || '') : '—'}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
