// modules/chess/Board.jsx — the board, in the Ludus hand. It renders the matrix
// it is handed (chess.js board()), never moving a piece on its own: a click
// selects one of the solver's pieces and shows where it may go; a click on a
// target calls onPick. Wrong moves are the parent's business — here the piece
// simply stays put. Warm dark squares, two-tone outlined pieces, red as the
// accent: last move tinted, legal moves as dots, a capture as a ring, check as
// a glow. The piece that just arrived on `last.to` slides in from `last.from`
// (keyed by `anim`), and the file/rank the move touches can be lit via `glow`.
import { useState } from 'react';

// Outline glyphs for White, solid glyphs for Black — the two read apart at a
// glance, the way a printed board does.
const WHITE = { k: '\u2654', q: '\u2655', r: '\u2656', b: '\u2657', n: '\u2658', p: '\u2659' };
const BLACK = { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' };
const glyph = (cell) => (cell.color === 'w' ? WHITE : BLACK)[cell.type];
const FILES = 'abcdefgh';

export default function Board({
  board, orientation = 'w', last, check, hint, mark, glow, anim,
  interactive, getTargets, onPick,
}) {
  const [sel, setSel] = useState(null);
  const [promo, setPromo] = useState(null);

  const cellAt = (name) => {
    const fi = FILES.indexOf(name[0]);
    const ri = 8 - Number(name[1]);
    return board[ri] ? board[ri][fi] : null;
  };
  const targets = sel ? new Set(getTargets(sel)) : new Set();

  const rowOrder = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const colOrder = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  // Display column/row of a file/row index, honouring orientation — for the
  // slide delta (how many cells, and which way, the piece travels on screen).
  const dCol = (fi) => (orientation === 'w' ? fi : 7 - fi);
  const dRow = (ri) => (orientation === 'w' ? ri : 7 - ri);

  function pick(name) {
    if (!interactive) return;
    const cell = cellAt(name);
    if (sel && sel !== name) {
      if (targets.has(name)) {
        const from = cellAt(sel);
        if (from && from.type === 'p' && (name[1] === '8' || name[1] === '1')) {
          setPromo({ from: sel, to: name, color: from.color });
          return;
        }
        onPick(sel, name);
        setSel(null);
        return;
      }
    }
    if (cell && cell.color === orientation) setSel(name === sel ? null : name);
    else setSel(null);
  }

  function choosePromo(piece) {
    const p = promo;
    setPromo(null);
    setSel(null);
    onPick(p.from, p.to, piece);
  }

  return (
    <div className="chess-wrap">
      <div className="chess-board" role="group" aria-label="Schachbrett">
        {rowOrder.map((ri) => (
          <>
            <div className={'chess-coord chess-rank' + (glow && glow.rank === String(8 - ri) ? ' on' : '')}>{8 - ri}</div>
            {colOrder.map((fi) => {
              const name = FILES[fi] + (8 - ri);
              const cell = board[ri][fi];
              const lightSq = (fi + (8 - ri)) % 2 === 1;
              const isTarget = targets.has(name);
              const classes = ['chess-sq', lightSq ? 'l' : 'd'];
              if (last && (last.from === name || last.to === name)) classes.push('last');
              if (name === sel) classes.push('sel');
              if (name === hint) classes.push('hint');
              if (name === mark) classes.push('marked');
              if (check === name) classes.push('check');

              // The piece that just landed on last.to slides in from last.from.
              let pcClass = 'chess-pc ' + (cell && cell.color === 'w' ? 'w' : 'b');
              let pcStyle, pcKey = 'pc';
              if (cell && last && last.to === name && last.from) {
                const ff = FILES.indexOf(last.from[0]), fr = 8 - Number(last.from[1]);
                const tf = FILES.indexOf(last.to[0]), tr = 8 - Number(last.to[1]);
                const dx = dCol(ff) - dCol(tf), dy = dRow(fr) - dRow(tr);
                if (dx || dy) { pcClass += ' mv'; pcStyle = { '--dx': dx, '--dy': dy }; pcKey = 'mv' + anim; }
              }

              return (
                <div
                  className={classes.join(' ')}
                  role={interactive ? 'button' : undefined}
                  tabIndex={interactive ? 0 : undefined}
                  aria-label={name}
                  onClick={() => pick(name)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(name); } }}
                >
                  {cell && <span key={pcKey} className={pcClass} style={pcStyle}>{glyph(cell)}</span>}
                  {isTarget && (cell ? <span className="chess-ring" /> : <span className="chess-dot" />)}
                </div>
              );
            })}
          </>
        ))}
        <div className="chess-coord chess-corner" />
        {colOrder.map((fi) => (
          <div className={'chess-coord chess-file' + (glow && glow.file === FILES[fi] ? ' on' : '')}>{FILES[fi]}</div>
        ))}
      </div>
      {promo && (
        <div className="chess-promo" role="dialog" aria-label="Umwandlung wählen">
          {['q', 'r', 'b', 'n'].map((pc) => (
            <button className="chess-promo-btn" onClick={() => choosePromo(pc)} aria-label={'Umwandeln in ' + pc}>
              <span className={'chess-pc ' + (promo.color === 'w' ? 'w' : 'b')}>{(promo.color === 'w' ? WHITE : BLACK)[pc]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
