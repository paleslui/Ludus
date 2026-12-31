// modules/decks/index.jsx — Karten: a generic flashcard subject. It carries the
// built-in "Bioinformatik & Code lesen" starter deck and lets you build your own
// decks (Quizlet-style: type cards or paste many at once), then study them as
// flashcards or a multiple-choice quiz. Same module contract as vocab and chess
// (id, title, accent, Screen), so the Ludus shell shows it as a third subject.
import { useEffect, useMemo, useState } from 'react';
import './decks.css';
import {
  DECKS_HIDDEN, DECKS_STATS, DECKS_USER, cleanDeck, listDecks, newId
} from './model.js';
import { DeckList } from './DeckList.jsx';
import { DeckView } from './DeckView.jsx';
import { Editor } from './Editor.jsx';

const ACCENT = '#4C8577';   // the module's identity — a teal, distinct from vocab blue and chess red

function Screen({ ctx }) {
  const [userMap, setUserMap] = useState({});
  const [stats, setStats] = useState({});
  const [hidden, setHidden] = useState({});
  const [ready, setReady] = useState(false);
  const [view, setView] = useState('list');   // 'list' | 'deck' | 'new' | 'edit'
  const [openId, setOpenId] = useState(null);
  const [editDeck, setEditDeck] = useState(null);

  useEffect(() => {
    (async () => {
      setUserMap((await ctx.storage.get(DECKS_USER, {})) || {});
      setStats((await ctx.storage.get(DECKS_STATS, {})) || {});
      setHidden((await ctx.storage.get(DECKS_HIDDEN, {})) || {});
      setReady(true);
    })();
  }, [ctx]);

  const decks = useMemo(() => listDecks(userMap, hidden), [userMap, hidden]);
  const current = decks.find(d => d.id === openId) || null;

  async function saveStats(next) {
    setStats(next);
    await ctx.storage.set(DECKS_STATS, next);
  }

  async function persistUser(nextMap) {
    setUserMap(nextMap);
    await ctx.storage.set(DECKS_USER, nextMap);
  }

  async function saveDeck(deck) {
    const clean = cleanDeck(deck);
    clean.createdAt = deck.createdAt || Date.now();
    const next = { ...userMap, [clean.id]: clean };
    await persistUser(next);
    setOpenId(clean.id);
    setView('deck');
  }

  async function deleteDeck(id) {
    const d = decks.find(x => x.id === id);
    if (d && d.builtin) {
      const nextHidden = { ...hidden, [id]: true };
      setHidden(nextHidden);
      await ctx.storage.set(DECKS_HIDDEN, nextHidden);
    } else {
      const next = { ...userMap };
      delete next[id];
      await persistUser(next);
    }
    setView('list');
    setOpenId(null);
  }

  async function duplicate(deck) {
    const copy = {
      id: newId('deck'),
      name: deck.name + ' (Kopie)',
      desc: deck.desc,
      createdAt: Date.now(),
      cards: deck.cards.map(c => ({ ...c, id: newId('c') }))
    };
    await persistUser({ ...userMap, [copy.id]: copy });
    setEditDeck(copy);
    setView('edit');
  }

  if (!ready) return <p className="empty">Laden…</p>;

  return (
    <div className="decks-screen" style={{ '--accent': ACCENT }}>
      {view === 'list' && (
        <DeckList
          decks={decks} stats={stats}
          onOpen={id => { setOpenId(id); setView('deck'); }}
          onNew={() => { setEditDeck(null); setView('new'); }}
        />
      )}

      {view === 'deck' && current && (
        <DeckView
          deck={current} stats={stats} onStats={saveStats}
          onBack={() => { setView('list'); setOpenId(null); }}
          onEdit={d => { setEditDeck(d); setView('edit'); }}
          onDuplicate={duplicate}
        />
      )}
      {view === 'deck' && !current && (
        <p className="empty">Deck nicht gefunden. <button className="btn ghost tiny" onClick={() => setView('list')}>Zurück</button></p>
      )}

      {(view === 'new' || view === 'edit') && (
        <Editor
          deck={view === 'edit' ? editDeck : null}
          onSave={saveDeck}
          onDelete={deleteDeck}
          onCancel={() => { setView(editDeck ? 'deck' : 'list'); if (editDeck) setOpenId(editDeck.id); }}
        />
      )}
    </div>
  );
}

export default {
  id: 'decks',
  title: 'Karten',
  tagline: 'Eigene Karteikarten und das Bioinfo-Deck',
  accent: ACCENT,
  glyph: 'cards',
  Screen
};
