// modules/chess/Library.jsx — every exercise at a glance. Filter by difficulty,
// motif and whether you have solved it, then tap one to open it in the trainer.
// Read-only over the puzzle set and the same spaced-repetition record the
// trainer writes, so a tick here means you have already worked it.
import { useEffect, useMemo, useState } from 'react';
import PUZZLES from './data/puzzles.json';
import { MOTIF, BAND } from './labels.js';
import { SRS_KEY } from './srs.js';

const BANDS = ['easy', 'medium', 'hard'];

export default function Library({ ctx, onOpen }) {
  const [srs, setSrs] = useState(null);
  const [band, setBand] = useState('all');
  const [motif, setMotif] = useState('all');
  const [status, setStatus] = useState('all');

  useEffect(() => {
    let live = true;
    (async () => { const s = (await ctx.storage.get(SRS_KEY)) || {}; if (live) setSrs(s); })();
    return () => { live = false; };
  }, []);

  const motifs = useMemo(() => {
    const set = new Set(PUZZLES.map((p) => p.motif));
    return [...set].sort((a, b) => (MOTIF[a] || a).localeCompare(MOTIF[b] || b));
  }, []);

  if (!srs) return <div className="chess-loading">…</div>;

  const list = PUZZLES.filter((p) => {
    if (band !== 'all' && p.band !== band) return false;
    if (motif !== 'all' && p.motif !== motif) return false;
    const done = !!srs[p.id];
    if (status === 'open' && done) return false;
    if (status === 'done' && !done) return false;
    return true;
  }).sort((a, b) => a.rating - b.rating);

  return (
    <div className="chess-lib">
      <div className="chess-lib-filters">
        <div className="chess-chips">
          {[['all', 'alle'], ...BANDS.map((b) => [b, BAND[b]])].map(([id, lbl]) => (
            <button className={'chess-chip' + (band === id ? ' on' : '')} aria-pressed={band === id} onClick={() => setBand(id)}>{lbl}</button>
          ))}
        </div>
        <div className="chess-lib-row2">
          <select className="chess-select" value={motif} onChange={(e) => setMotif(e.target.value)} aria-label="Motiv">
            <option value="all">alle Motive</option>
            {motifs.map((m) => <option value={m}>{MOTIF[m] || m}</option>)}
          </select>
          <div className="chess-chips">
            {[['all', 'alle'], ['open', 'offen'], ['done', 'gelöst']].map(([id, lbl]) => (
              <button className={'chess-chip' + (status === id ? ' on' : '')} aria-pressed={status === id} onClick={() => setStatus(id)}>{lbl}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="chess-lib-count">{list.length} Aufgaben</div>

      <div className="chess-lib-list">
        {list.map((p) => (
          <button className="chess-lib-item" onClick={() => onOpen(p.id)}>
            <span className={'chess-lib-dot ' + p.band} aria-hidden="true" />
            <span className="chess-lib-motif">{MOTIF[p.motif] || 'Taktik'}</span>
            <span className="chess-lib-meta">{BAND[p.band]} · {p.rating}</span>
            {srs[p.id] && <span className="chess-lib-tick" aria-label="gelöst">✓</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
