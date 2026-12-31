import { deckProgress } from './model.js';
import { countDue } from './srs.js';

// Die Übersicht aller Decks: Built-ins zuerst, dann eigene. Jede Karte zeigt
// Name, Umfang und Fortschritt und öffnet das Deck; unten „Neues Deck".
export function DeckList({ decks, stats, onOpen, onNew }) {
  return (
    <div className="deck-list">
      {decks.map(deck => {
        const p = deckProgress(stats, deck);
        const pct = p.total ? Math.round((p.known / p.total) * 100) : 0;
        const due = countDue(stats, deck);
        return (
          <button className="card deck-tile" key={deck.id} onClick={() => onOpen(deck.id)}>
            <div className="deck-tile-head">
              <span className="deck-tile-name">{deck.name}</span>
              {deck.builtin && <span className="deck-badge">Vorlage</span>}
            </div>
            {deck.desc && <p className="hint deck-tile-desc">{deck.desc}</p>}
            <div className="deck-tile-foot">
              <span>{p.total} Karte{p.total === 1 ? '' : 'n'}</span>
              <span className="deck-tile-foot-right">
                {p.total > 0 && <span>{p.known}/{p.total} sitzt</span>}
                {due > 0 && <span className="deck-due">{due} fällig</span>}
              </span>
            </div>
            <div className="progress deck-tile-bar"><span style={{ width: `${pct}%` }} /></div>
          </button>
        );
      })}
      <button className="btn ghost wide new-deck-btn" onClick={onNew}>+ Neues Deck</button>
    </div>
  );
}
