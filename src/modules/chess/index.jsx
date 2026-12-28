// modules/chess/index.jsx — the chess module: a tactics trainer plus a library
// to browse and pick exercises, reusing the same spaced-repetition idea as the
// vocabulary, on a board. Same module contract as vocab (an id, a title, an
// accent and a Screen), so the Ludus shell shows it as a second subject.
import { useState } from 'react';
import './chess.css';
import Trainer from './Trainer.jsx';
import Arena from './Arena.jsx';
import Library from './Library.jsx';
import Progress from './Progress.jsx';

const ACCENT = '#d6504c';                 // the module's identity red (Ludus = the red book)

const TABS = [
  { id: 'trainer', label: 'Trainer' },
  { id: 'spiel', label: 'Spiel' },
  { id: 'library', label: 'Bibliothek' },
  { id: 'progress', label: 'Fortschritt' }
];

function Screen({ ctx }) {
  const [tab, setTab] = useState('trainer');
  const [picked, setPicked] = useState(null);

  function openPuzzle(id) { setPicked(id); setTab('trainer'); }

  return (
    <div className="chess-screen" style={{ '--accent': ACCENT }}>
      <div className="tabs chess-tabs">
        {TABS.map((t) => (
          <button
            className={'tab' + (tab === t.id ? ' on' : '')}
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
          >{t.label}</button>
        ))}
      </div>
      {tab === 'trainer' && <Trainer ctx={ctx} picked={picked} onConsumePicked={() => setPicked(null)} />}
      {tab === 'spiel' && <Arena ctx={ctx} />}
      {tab === 'library' && <Library ctx={ctx} onOpen={openPuzzle} />}
      {tab === 'progress' && <Progress ctx={ctx} />}
    </div>
  );
}

export default {
  id: 'chess',
  title: 'Schach',
  accent: ACCENT,
  Screen
};
