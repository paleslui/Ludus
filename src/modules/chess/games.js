// modules/chess/games.js — the Arena's pure logic.
//
// The chess side's answer to the vocabulary Arcade: the same puzzles the
// trainer schedules, played as a game instead of studied. Three modes, no
// React and no storage here, so the rules are testable on their own.
//
//   · sturm      — three minutes, as many as you can; a run of solves hands
//                  time back, a miss costs time. Score: puzzles solved.
//   · ueberleben — three lives, endless, rising difficulty; a miss costs a
//                  life. Score: puzzles solved.
//   · serie      — no clock, no lives; the first miss ends it. Score: streak.
//
// The trainer keeps the spaced-repetition record; the Arena never touches it —
// a game is practice, and practice that moved your schedule would make the
// board a chore. So nothing here writes stats; only a device-local best per
// mode is kept (by the Arena shell, not here).
import PUZZLES from './data/puzzles.json';

export const GAMES = [
  { id: 'sturm', label: 'Puzzle-Sturm', blurb: 'Drei Minuten. So viele Taktiken wie du schaffst — eine Serie bringt Zeit zurück.' },
  { id: 'ueberleben', label: 'Überleben', blurb: 'Drei Leben, kein Ziel. Jeder Fehlzug kostet eins, und es wird härter.' },
  { id: 'serie', label: 'Serie', blurb: 'Keine Uhr, keine Leben. Ein bester Zug nach dem anderen — bis zum ersten Fehler.' }
];

export function gameById(id) {
  return GAMES.find(g => g.id === id) || null;
}

// What a mode's best actually counts — the word under the number on the hall
// card and the end screen. All three are "higher is better", so the compare is
// the same (isBest); only the label differs.
export const BESTS = {
  sturm: { label: 'Bestwert', unit: '', verb: 'gelöst' },
  ueberleben: { label: 'Längste Serie', unit: '', verb: 'gelöst' },
  serie: { label: 'Längste Serie', unit: '', verb: 'in Folge' }
};

// --- the clock and the lives -----------------------------------------------

export const STURM_MS = 180000;            // three minutes on the storm clock
export const STURM_COMBO_EVERY = 3;        // solves in a row per time reward
export const STURM_COMBO_BONUS_MS = 8000;  // handed back when the combo lands
export const STURM_WRONG_PENALTY_MS = 5000;// shaved off for a wrong move
export const SURVIVAL_LIVES = 3;

/**
 * The time a storm hands back for reaching `combo`. Every third solve in a row
 * is worth eight seconds; the solves between are worth the puzzle and nothing
 * else. Zero at combo 0 (a miss just reset it) and at the combos that aren't a
 * multiple of three — the reward is the run, not the single answer.
 */
export function comboBonus(combo) {
  return combo > 0 && combo % STURM_COMBO_EVERY === 0 ? STURM_COMBO_BONUS_MS : 0;
}

/** Whether `value` beats the stored best for `game`. Higher is always better. */
export function isBest(game, value, bests) {
  return Number(value) > ((bests && bests[game]) || 0);
}

// --- the deck --------------------------------------------------------------

/**
 * The run's puzzles, ordered so a game ramps up: sorted by rating, then cut
 * into small tiers that are each shuffled inside. Walking it in order starts
 * you easy and hardens as you go, while the within-tier shuffle keeps two runs
 * from being the same sequence. The runner cycles it (reshuffled) if a long
 * Survival or Storm reaches the end — a short bank is a legitimate deck, it
 * just comes round again.
 *
 * `rnd` is injectable so a test can pin the order; the Arena passes none and
 * gets Math.random.
 */
export function buildDeck(rnd = Math.random, puzzles = PUZZLES) {
  const ranked = puzzles.slice().sort((a, b) => (a.rating || 0) - (b.rating || 0));
  const TIER = 6;
  const out = [];
  for (let i = 0; i < ranked.length; i += TIER) {
    const tier = ranked.slice(i, i + TIER);
    for (let j = tier.length - 1; j > 0; j--) {
      const k = Math.floor(rnd() * (j + 1));
      [tier[j], tier[k]] = [tier[k], tier[j]];
    }
    for (const p of tier) out.push(p);
  }
  return out;
}

// A small deterministic RNG (mulberry32), for tests and for a seeded run.
export function makeRng(seed) {
  if (seed == null) return Math.random;
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
