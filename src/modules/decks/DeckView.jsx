import { useState } from 'react';
import { Study } from './Study.jsx';
import { Quiz } from './Quiz.jsx';
import { mastery, statFor } from './model.js';
import { quizableCount } from './cards.js';

// Ein geöffnetes Deck: Kopf mit Zurück + Bearbeiten/Duplizieren, darunter die
// Lernmodi (Karten, Quiz) und eine Durchsehen-Liste.
export function DeckView({ deck, stats, onStats, onBack, onEdit, onDuplicate }) {
  const [tab, setTab] = useState('cards');
  const [result, setResult] = useState(null);
  const canQuiz = quizableCount(deck.cards) >= 1;

  return (
    <div className="deck-view">
      <div className="deck-view-head">
        <button className="btn ghost tiny" onClick={onBack}>← Decks</button>
        <span className="deck-view-name">{deck.name}</span>
        {deck.builtin
          ? <button className="btn ghost tiny" onClick={() => onDuplicate(deck)}>Duplizieren</button>
          : <button className="btn ghost tiny" onClick={() => onEdit(deck)}>Bearbeiten</button>}
      </div>

      <div className="tabs deck-tabs">
        {[['cards', 'Karten'], ['quiz', 'Quiz'], ['browse', 'Durchsehen']].map(([id, label]) => (
          <button key={id} className={'tab' + (tab === id ? ' on' : '')}
            onClick={() => { setTab(id); setResult(null); }}>{label}</button>
        ))}
      </div>

      {tab === 'cards' && (
        <Study deck={deck} stats={stats} onStats={onStats} onExit={onBack} />
      )}

      {tab === 'quiz' && (
        result
          ? (
            <div className="study-done">
              <div className="study-score">{result.right}/{result.total} richtig</div>
              <p className="hint">{scoreLine(result.right, result.total)}</p>
              <div className="row-btns">
                <button className="btn primary" onClick={() => setResult(null)}>Nochmal</button>
                <button className="btn ghost" onClick={onBack}>Fertig</button>
              </div>
            </div>
          )
          : canQuiz
            ? <Quiz key={deck.cards.length} deck={deck} stats={stats} onStats={onStats} onExit={r => r && setResult(r)} />
            : <p className="empty">Für ein Quiz braucht das Deck mindestens vier Karten mit unterschiedlichen Rückseiten. Füge über „Bearbeiten" mehr hinzu.</p>
      )}

      {tab === 'browse' && (
        <div className="browse-list">
          {deck.cards.length === 0 && <p className="empty">Noch keine Karten.</p>}
          {deck.cards.map(card => {
            const m = mastery(stats, deck.id, card);
            const s = statFor(stats, deck.id, card);
            return (
              <div className="browse-card" key={card.id}>
                <div className="browse-front">{card.front}</div>
                <div className="browse-back">{card.back}</div>
                {s.seen > 0 && <span className={'fc-mastery ' + m.level}>{m.label}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function scoreLine(right, total) {
  const pct = total ? Math.round((right / total) * 100) : 0;
  if (pct === 100) return 'Alles richtig.';
  if (pct >= 80) return 'Stark.';
  if (pct >= 50) return 'Geht voran.';
  return 'Noch ein Durchgang lohnt sich.';
}
