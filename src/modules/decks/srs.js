// modules/decks/srs.js — a light spaced-repetition schedule for cards. Not a
// full SM-2: just enough that a card you know keeps quiet for a while and a
// shaky one keeps coming back. The level (0..5, from model.applyResult) drives
// the interval; the Study order and the "fällig" counts read from here.
import { statFor } from './model.js';

const DAY = 24 * 60 * 60 * 1000;

// Days a card rests after being answered, by its level. Level 0 (missed back to
// the floor, or never truly learnt) is due at once; each level up roughly
// doubles the gap. Index = level.
const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35];

export function intervalMs(level) {
  const i = Math.max(0, Math.min(INTERVAL_DAYS.length - 1, level | 0));
  return INTERVAL_DAYS[i] * DAY;
}

// When a card next falls due. An unseen card is due now (0).
export function dueAt(stat) {
  if (!stat || !stat.seen || !stat.last) return 0;
  return stat.last + intervalMs(stat.level);
}

export function isDue(stat, now = Date.now()) {
  return dueAt(stat) <= now;
}

// How many cards of a deck are due (unseen counts as due) — for the tile badge
// and the deck view.
export function countDue(stats, deck, now = Date.now()) {
  let n = 0;
  for (const card of deck.cards) {
    if (isDue(statFor(stats, deck.id, card), now)) n++;
  }
  return n;
}

// A sort key for study order: smaller = study sooner. Unseen first, then the
// most overdue, then by how shaky the card is; not-yet-due cards sink to the
// back so a session front-loads what actually needs the work. Deterministic,
// so the caller can add its own shuffle among ties if it wants.
export function studyPriority(stat, now = Date.now()) {
  if (!stat || !stat.seen) return -1e15;           // unseen: always first
  const due = dueAt(stat);
  const overdue = now - due;                        // >0 overdue, <0 not yet due
  // Overdue cards: more overdue → earlier. A lower level (shakier) pulls it a
  // little further forward. Not-due cards get a large positive key (later).
  if (overdue >= 0) return -overdue - (5 - stat.level) * DAY;
  return overdue + 1e12;                             // not due yet: after all due ones
}

// Order a deck's cards for a study session: due/weak/new first, the rest after.
export function orderForStudy(cards, stats, deckId, now = Date.now()) {
  return [...cards].sort((a, b) =>
    studyPriority(statForId(stats, deckId, a), now) -
    studyPriority(statForId(stats, deckId, b), now));
}

function statForId(stats, deckId, card) {
  return statFor(stats, deckId, card);
}
