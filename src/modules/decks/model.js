// modules/decks/model.js — decks of flashcards: the data model, storage and
// per-card statistics. Pure except for the storage helpers, so the study logic
// can be reasoned about on its own.
//
// A deck is { id, name, desc, builtin?, cards: [{ id, front, back, hint? }] }.
// Built-in decks ship as JSON (the Bioinformatics starter). User decks live in
// ctx.storage under DECKS_USER as { [id]: deck }; a built-in can be hidden but
// never destroyed. Everything is local to this device, like the rest of Ludus.
import bioinformatik from './data/bioinformatik.json';
import machineLearning from './data/machine-learning.json';
import dsSkills from './data/ds-skills.json';

// The built-in starter decks, split by theme (Quizlet-style sets): the study
// plan's content as three focused decks rather than one big one.
export const BUILTINS = [bioinformatik, machineLearning, dsSkills];

export const DECKS_USER = 'decks.user';     // { [id]: deck } — the user's own decks
export const DECKS_STATS = 'decks.stats';   // { 'deckId:cardId': stat } — per-card confidence
export const DECKS_HIDDEN = 'decks.hidden'; // { [builtinId]: true } — built-ins the user archived

export const MAX_LEVEL = 5;

// A short, collision-unlikely id. Not cryptographic — just unique enough among
// a person's handful of decks and cards.
export function newId(prefix = 'd') {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Guard a card read from storage (an older build or a hand edit could write
// anything). Always returns a usable {id, front, back, hint}.
export function cleanCard(c) {
  const o = c || {};
  return {
    id: o.id || newId('c'),
    front: String(o.front == null ? '' : o.front),
    back: String(o.back == null ? '' : o.back),
    hint: o.hint ? String(o.hint) : ''
  };
}

// Guard a whole deck the same way. `builtin` is preserved so the UI can mark it.
export function cleanDeck(d) {
  const o = d || {};
  return {
    id: o.id || newId('deck'),
    name: String(o.name || 'Untitled deck'),
    desc: o.desc ? String(o.desc) : '',
    builtin: !!o.builtin,
    cards: Array.isArray(o.cards) ? o.cards.map(cleanCard) : []
  };
}

// The decks to show: the built-ins the user hasn't archived, then their own,
// newest first. Built-ins are always cleaned fresh from JSON so a new app
// version's edits to them show; user decks come straight from storage.
export function listDecks(userMap, hidden = {}) {
  const builtins = BUILTINS
    .filter(b => !hidden[b.id])
    .map(b => ({ ...cleanDeck(b), builtin: true }));
  const user = Object.values(userMap || {})
    .map(cleanDeck)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return [...builtins, ...user];
}

// --- statistics ------------------------------------------------------------

export const statKey = (deckId, card) => `${deckId}:${card.id}`;

export function statFor(stats, deckId, card) {
  const cur = (stats || {})[statKey(deckId, card)];
  return { seen: 0, correct: 0, wrong: 0, level: 0, last: null, ...(cur || {}) };
}

// Record one answer. Knew → level up (capped); missed → down one (floor 0), so
// a shaky card keeps coming back. Counters and level move together, never half.
export function applyResult(stats, deckId, card, knew) {
  const key = statKey(deckId, card);
  const s = statFor(stats, deckId, card);
  const level = knew ? Math.min(MAX_LEVEL, s.level + 1) : Math.max(0, s.level - 1);
  return {
    ...(stats || {}),
    [key]: {
      seen: s.seen + 1,
      correct: s.correct + (knew ? 1 : 0),
      wrong: s.wrong + (knew ? 0 : 1),
      level,
      last: Date.now()
    }
  };
}

// A coarse confidence tag for a card, for the Browse view and the card face.
export function mastery(stats, deckId, card) {
  const s = statFor(stats, deckId, card);
  if (!s.seen) return { level: 'new', label: 'neu', ratio: 0 };
  const ratio = s.correct / s.seen;
  if (s.level >= 3 && ratio >= 0.8) return { level: 'strong', label: 'sitzt', ratio };
  if (ratio >= 0.5) return { level: 'ok', label: 'fast', ratio };
  return { level: 'weak', label: 'wackelig', ratio };
}

// Deck-level progress for the list: how many cards seen, and how many "known"
// (level ≥ 3). Cheap enough to compute on render.
export function deckProgress(stats, deck) {
  let seen = 0, known = 0;
  for (const card of deck.cards) {
    const s = statFor(stats, deck.id, card);
    if (s.seen) seen++;
    if (s.level >= 3) known++;
  }
  return { seen, known, total: deck.cards.length };
}
