import { useEffect, useState } from 'react';
import { shuffle } from './cards.js';
import { applyResult, mastery, statFor } from './model.js';
import { orderForStudy } from './srs.js';

// Karteikarten für ein Deck. Umdrehen, dann sagen ob man es wusste. Die
// Reihenfolge ist nicht rein zufällig: fällige, wackelige und neue Karten
// kommen zuerst (spaced repetition, srs.js). Die "nochmal"-Karten kommen am
// Rundenende zurück, statt verloren zu gehen.
//
// Tastatur (Desktop): Leertaste / ↑ / ↓ dreht um; danach ← = Nochmal, → =
// Gewusst; h zeigt den Tipp.
export function Study({ deck, stats, onStats, onExit }) {
  const cards = deck.cards;
  // Erst mischen, dann nach Fälligkeit sortieren: gleiche Priorität (z.B. alle
  // neuen) bleibt in zufälliger Reihenfolge, der Rest wird fällig-zuerst.
  const [queue, setQueue] = useState(() => orderForStudy(shuffle(cards), stats, deck.id));
  const [again, setAgain] = useState([]);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [done, setDone] = useState(0);
  const [round, setRound] = useState(1);

  const card = queue[0];
  const total = cards.length;

  function answer(knew) {
    if (!card) return;
    onStats(applyResult(stats, deck.id, card, knew));
    const rest = queue.slice(1);
    const pile = knew ? again : [...again, card];
    setDone(d => d + (knew ? 1 : 0));
    setFlipped(false);
    setShowHint(false);
    if (rest.length) { setQueue(rest); setAgain(pile); return; }
    if (pile.length) { setQueue(shuffle(pile)); setAgain([]); setRound(r => r + 1); return; }
    setQueue([]); setAgain([]);
  }

  function restart() {
    setQueue(orderForStudy(shuffle(cards), stats, deck.id)); setAgain([]);
    setFlipped(false); setShowHint(false); setDone(0); setRound(1);
  }

  // Keyboard shortcuts. Rebound each render so they always see the live card
  // and flip state; a no-op when there is no card or focus is in a field.
  useEffect(() => {
    function onKey(e) {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (!card) return;
      const k = e.key;
      if (!flipped) {
        if (k === ' ' || k === 'Enter' || k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); setFlipped(true); }
        else if ((k === 'h' || k === 'H') && card.hint) { e.preventDefault(); setShowHint(true); }
        return;
      }
      if (k === 'ArrowRight' || k === '2') { e.preventDefault(); answer(true); }
      else if (k === 'ArrowLeft' || k === '1') { e.preventDefault(); answer(false); }
      else if (k === ' ' || k === 'Enter' || k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); setFlipped(false); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!total) return <p className="empty">Dieses Deck hat noch keine Karten.</p>;

  if (!card) {
    return (
      <div className="study-done">
        <div className="study-score">Alle {total} Karten durch</div>
        <p className="hint">
          {round > 1
            ? `${round} Durchgänge — die verpassten kamen zurück, bis sie saßen.`
            : 'Glatt durch, erster Durchgang.'}
        </p>
        <div className="row-btns">
          <button className="btn primary" onClick={restart}>Nochmal</button>
          <button className="btn ghost" onClick={onExit}>Fertig</button>
        </div>
      </div>
    );
  }

  const seen = statFor(stats, deck.id, card);
  const m = mastery(stats, deck.id, card);

  return (
    <div className="study">
      <div className="study-bar">
        <span>{done}/{total}</span>
        <span className="study-mid">{again.length ? `${again.length} nochmal` : ''}</span>
        <span>{round > 1 ? `Durchgang ${round}` : ''}</span>
      </div>
      <div className="progress"><span style={{ width: `${(done / total) * 100}%` }} /></div>

      <button
        className={'flashcard deck-card' + (flipped ? ' flipped' : '')}
        onClick={() => setFlipped(f => !f)}
      >
        {!flipped ? (
          <>
            <span className="fc-word deck-front">{card.front}</span>
            <span className="fc-hint">umdrehen</span>
          </>
        ) : (
          <span className="fc-def deck-back">{card.back}</span>
        )}
        {seen.seen > 0 && <span className={'fc-mastery ' + m.level}>{m.label}</span>}
      </button>

      {!flipped && card.hint && (
        showHint
          ? <p className="hint centred deck-hint">💡 {card.hint}</p>
          : <button className="btn ghost tiny deck-hint-btn" onClick={() => setShowHint(true)}>Tipp zeigen</button>
      )}

      {flipped ? (
        <div className="row-btns study-answer">
          <button className="btn ghost wide" onClick={() => answer(false)}>Nochmal</button>
          <button className="btn primary wide" onClick={() => answer(true)}>Gewusst</button>
        </div>
      ) : (
        <p className="hint centred">Erst umdrehen, dann urteilen.</p>
      )}
    </div>
  );
}
