import { useState } from 'react';
import { cleanCard, newId } from './model.js';
import { parseBulk } from './cards.js';

// Deck erstellen oder bearbeiten: Name, Beschreibung, Karten (Vorder-/Rückseite
// + optionaler Tipp), plus ein Bulk-Import (Quizlet-Stil: eine Karte pro Zeile).
export function Editor({ deck, onSave, onDelete, onCancel }) {
  const isNew = !deck;
  const [name, setName] = useState(deck ? deck.name : '');
  const [desc, setDesc] = useState(deck ? deck.desc : '');
  const [cards, setCards] = useState(() =>
    (deck ? deck.cards.map(cleanCard) : [blank(), blank()]));
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulk, setBulk] = useState('');
  const [sep, setSep] = useState('auto');

  function setCard(i, patch) {
    setCards(cs => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  }
  function addCard() { setCards(cs => [...cs, blank()]); }
  function removeCard(i) { setCards(cs => cs.filter((_, j) => j !== i)); }

  function applyBulk() {
    const parsed = parseBulk(bulk, sep).filter(p => p.front);
    if (!parsed.length) return;
    setCards(cs => {
      // Drop the leading empty placeholders so a fresh deck doesn't keep them.
      const kept = cs.filter(c => c.front.trim() || c.back.trim());
      return [...kept, ...parsed.map(p => cleanCard({ ...p, id: newId('c') }))];
    });
    setBulk('');
    setBulkOpen(false);
  }

  function save() {
    const kept = cards
      .map(cleanCard)
      .filter(c => c.front.trim() || c.back.trim());
    onSave({
      id: deck ? deck.id : newId('deck'),
      name: name.trim() || 'Neues Deck',
      desc: desc.trim(),
      createdAt: deck && deck.createdAt ? deck.createdAt : Date.now(),
      cards: kept
    });
  }

  const filled = cards.filter(c => c.front.trim() && c.back.trim()).length;

  return (
    <div className="deck-editor">
      <div className="editor-head">
        <input className="search deck-name-input" value={name}
          onInput={e => setName(e.target.value)} placeholder="Deck-Name" />
        <input className="search deck-desc-input" value={desc}
          onInput={e => setDesc(e.target.value)} placeholder="Kurzbeschreibung (optional)" />
      </div>

      <div className="editor-tools">
        <button className="btn ghost tiny" onClick={() => setBulkOpen(o => !o)}>
          {bulkOpen ? 'Import schließen' : 'Mehrere einfügen'}
        </button>
        <span className="hint">{filled} fertige Karte{filled === 1 ? '' : 'n'}</span>
      </div>

      {bulkOpen && (
        <div className="bulk-box">
          <p className="hint">
            Eine Karte pro Zeile. Vorder- und Rückseite getrennt durch Tab, „ - " oder „: ".
            Aus einer Tabelle (zwei Spalten) kopiert wird automatisch per Tab getrennt.
          </p>
          <textarea className="bulk-area" rows={6} value={bulk}
            onInput={e => setBulk(e.target.value)}
            placeholder={'PCA - Dimensionsreduktion auf Achsen maximaler Varianz\nO(n) - lineare Laufzeit'} />
          <div className="row-btns">
            <select className="bulk-sep" value={sep} onChange={e => setSep(e.target.value)}>
              <option value="auto">Trenner: automatisch</option>
              <option value="tab">Tab</option>
              <option value="dash">„ - "</option>
              <option value="colon">„: "</option>
              <option value="comma">Komma</option>
            </select>
            <button className="btn primary" onClick={applyBulk} disabled={!bulk.trim()}>Hinzufügen</button>
          </div>
        </div>
      )}

      <div className="card-rows">
        {cards.map((c, i) => (
          <div className="card-row" key={c.id}>
            <div className="card-row-head">
              <span className="card-row-n">{i + 1}</span>
              <button className="icon-btn del" title="Karte löschen" onClick={() => removeCard(i)}>✕</button>
            </div>
            <input className="search card-f" value={c.front}
              onInput={e => setCard(i, { front: e.target.value })} placeholder="Vorderseite (Frage / Begriff)" />
            <textarea className="search card-b" rows={2} value={c.back}
              onInput={e => setCard(i, { back: e.target.value })} placeholder="Rückseite (Antwort)" />
            <input className="search card-h" value={c.hint}
              onInput={e => setCard(i, { hint: e.target.value })} placeholder="Tipp (optional)" />
          </div>
        ))}
      </div>

      <button className="btn ghost wide" onClick={addCard}>+ Karte</button>

      <div className="row-btns editor-actions">
        <button className="btn ghost" onClick={onCancel}>Abbrechen</button>
        <button className="btn primary" onClick={save} disabled={!name.trim() && !filled}>Speichern</button>
      </div>
      {!isNew && onDelete && (
        <button className="btn ghost danger wide del-deck" onClick={() => onDelete(deck.id)}>
          Dieses Deck löschen
        </button>
      )}
    </div>
  );
}

function blank() { return { id: newId('c'), front: '', back: '', hint: '' }; }
