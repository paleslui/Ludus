// modules/chess/Progress.jsx — the trainer's own small ledger: what you solved
// today, your running total, the clean-solve rate, how many puzzles are due,
// and how far you have worked into each difficulty band. Pure aggregation over
// the same two records the trainer writes.
import { useEffect, useState } from 'react';
import PUZZLES from './data/puzzles.json';
import { SRS_KEY, STATS_KEY, isDue, todayKey, streakOf } from './srs.js';

const BANDS = [['easy', 'leicht'], ['medium', 'mittel'], ['hard', 'schwer']];

export default function Progress({ ctx }) {
  const [srs, setSrs] = useState(null);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const s = (await ctx.storage.get(SRS_KEY)) || {};
      const st = (await ctx.storage.get(STATS_KEY)) || { solvedTotal: 0, attempts: 0, firstTry: 0, byDay: {} };
      if (!live) return;
      setSrs(s); setStats(st);
    })();
    return () => { live = false; };
  }, []);

  if (!srs || !stats) return <div className="chess-loading">…</div>;

  const today = todayKey();
  const solvedToday = stats.byDay?.[today] || 0;
  const due = PUZZLES.filter((p) => srs[p.id] && isDue(srs[p.id], today)).length;
  const clean = stats.attempts ? Math.round((stats.firstTry / stats.attempts) * 100) : 0;
  const streak = streakOf(stats);

  const tiles = [
    ['Heute gelöst', solvedToday],
    ['Gesamt', stats.solvedTotal],
    ['Serie', streak + (streak === 1 ? ' Tag' : ' Tage')],
    ['Fällig', due],
    ['Sauber', clean + ' %']
  ];

  const byBand = BANDS.map(([id, label]) => {
    const all = PUZZLES.filter((p) => p.band === id);
    const seen = all.filter((p) => srs[p.id]).length;
    return { label, seen, total: all.length };
  });

  return (
    <div className="chess-progress">
      <div className="chess-tiles">
        {tiles.map(([label, value]) => (
          <div className="chess-tile">
            <span className="chess-tile-label">{label}</span>
            <span className="chess-tile-value">{value}</span>
          </div>
        ))}
      </div>
      <div className="chess-bands">
        <span className="chess-kicker">Nach Schwierigkeit</span>
        {byBand.map((b) => (
          <div className="chess-band-row">
            <span className="chess-band-name">{b.label}</span>
            <div className="chess-band-track"><div className="chess-band-fill" style={{ width: `${b.total ? (b.seen / b.total) * 100 : 0}%` }} /></div>
            <span className="chess-band-count">{b.seen}/{b.total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
