import { useMemo, useState } from 'preact/compat';
import { storage } from './store.js';
import { scheduler } from './services/scheduler.js';
import Vocab from './modules/vocab/index.jsx';
import Chess from './modules/chess/index.jsx';
import Decks from './modules/decks/index.jsx';

// The host shell. Ludus began as the lifted vocabulary module and IS the app;
// chess is the second subject, so the shell now switches between them at the
// top and hands whichever is current the same local-only ctx (storage,
// scheduler, a refresh that re-renders, a no-op navigate). ctx identity changes
// on each refresh so a Screen re-pulls from storage — the effect Cadence's
// dataVersion has.
const SUBJECTS = [
  { id: 'vocab', label: 'Wörter', mod: Vocab },
  { id: 'chess', label: 'Schach', mod: Chess },
  { id: 'decks', label: 'Karten', mod: Decks }
];

export function App() {
  const [tick, setTick] = useState(0);
  const [subject, setSubject] = useState('vocab');
  const ctx = useMemo(() => ({
    storage,
    scheduler,
    refresh: () => setTick((t) => t + 1),
    navigate: () => {},
    dataVersion: tick,
    modules: []
  }), [tick]);

  const current = SUBJECTS.find((s) => s.id === subject) || SUBJECTS[0];
  const Screen = current.mod.Screen;

  return (
    <div className="app">
      <nav className="subjects" aria-label="Fach">
        {SUBJECTS.map((s) => (
          <button
            className={'subject' + (s.id === subject ? ' on' : '')}
            style={{ '--accent': s.mod.accent }}
            aria-pressed={s.id === subject}
            onClick={() => setSubject(s.id)}
          >{s.label}</button>
        ))}
      </nav>
      <Screen ctx={ctx} params={null} onParamsUsed={() => {}} />
    </div>
  );
}
