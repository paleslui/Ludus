import { useMemo, useState } from 'preact/compat';
import { storage } from './store.js';
import { scheduler } from './services/scheduler.js';
import Vocab from './modules/vocab/index.jsx';

// The host shell for the lifted module. In Cadence the module's Screen is one
// tab among several and receives a rich ctx; here it IS the app and gets the
// same contract, backed by local-only shims: storage (localStorage), scheduler
// (web Notification), a refresh that re-renders, and a no-op navigate (there is
// no other screen to go to). ctx identity changes on each refresh so the
// Screen re-pulls from storage — the same effect Cadence's dataVersion has.
export function App() {
  const [tick, setTick] = useState(0);
  const ctx = useMemo(() => ({
    storage,
    scheduler,
    refresh: () => setTick(t => t + 1),
    navigate: () => {},
    dataVersion: tick,
    modules: []
  }), [tick]);

  const Screen = Vocab.Screen;
  return <Screen ctx={ctx} params={null} onParamsUsed={() => {}} />;
}
