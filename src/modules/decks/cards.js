// modules/decks/cards.js — pure study helpers: shuffling, the multiple-choice
// quiz builder, and the bulk paste parser. No React, no storage.

export function makeRng(seed = null) {
  if (seed === null || seed === undefined) return Math.random;
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}

export function shuffleWith(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function shuffle(list, seed = null) {
  return shuffleWith(list, makeRng(seed));
}

// A multiple-choice round over a deck's cards: the prompt is the front, the
// answer its back, three distractors are other cards' backs. A card with fewer
// than three distinct other backs can't be asked fairly and is skipped — so a
// quiz needs at least four cards with distinct backs.
export function buildQuiz(cards, count = 10, seed = null) {
  const rnd = makeRng(seed);
  const asked = shuffleWith(cards || [], rnd);
  const out = [];
  for (const card of asked) {
    if (out.length >= count) break;
    const q = question(card, cards, rnd);
    if (q) out.push(q);
  }
  return out;
}

function question(card, pool, rnd) {
  const seen = new Set([card.back]);
  const distractors = [];
  for (const c of shuffleWith(pool.filter(x => x.id !== card.id), rnd)) {
    if (seen.has(c.back) || !c.back.trim()) continue;
    seen.add(c.back);
    distractors.push(c);
    if (distractors.length === 3) break;
  }
  if (distractors.length < 3) return null;
  return {
    id: card.id,
    card,
    prompt: card.front,
    answer: card.back,
    options: shuffleWith([card, ...distractors], rnd).map(o => ({
      key: o.id,
      text: o.back,
      correct: o.id === card.id
    }))
  };
}

// Count how many cards of a deck could actually be asked as a fair quiz
// question — so the UI can disable Quiz when there are too few.
export function quizableCount(cards) {
  return buildQuiz(cards, (cards || []).length, 1).length;
}

// Parse pasted text into cards, Quizlet-style. Each non-empty line is one card;
// front and back are split on the first separator found. Auto-detects a TAB
// (what a spreadsheet / Quizlet export pastes as), else " - "/"–"/"—", else the
// first colon or semicolon. A line with no separator becomes a front with an
// empty back, so nothing is silently dropped.
export function parseBulk(text, sep = 'auto') {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    let idx = -1;
    if (sep === 'tab') idx = line.indexOf('\t');
    else if (sep === 'comma') idx = line.indexOf(',');
    else if (sep === 'dash') idx = firstOf(line, [' - ', ' – ', ' — ']);
    else if (sep === 'colon') idx = firstOf(line, [' : ', ': ', ';']);
    else {
      // auto: tab wins, then a spaced dash, then a colon/semicolon.
      idx = line.indexOf('\t');
      if (idx === -1) idx = firstOf(line, [' - ', ' – ', ' — ']);
      if (idx === -1) idx = firstOf(line, [': ', '; ', ':', ';']);
    }
    if (idx === -1) { out.push({ front: line, back: '' }); continue; }
    const sepLen = line[idx] === '\t' ? 1 : matchedLen(line, idx);
    out.push({ front: line.slice(0, idx).trim(), back: line.slice(idx + sepLen).trim() });
  }
  return out;
}

function firstOf(line, seps) {
  let best = -1;
  for (const s of seps) {
    const i = line.indexOf(s);
    if (i !== -1 && (best === -1 || i < best)) best = i;
  }
  return best;
}

// How many chars the separator at `idx` spans, for the auto/dash/colon cases.
function matchedLen(line, idx) {
  for (const s of [' - ', ' – ', ' — ', ': ', '; ']) {
    if (line.startsWith(s, idx)) return s.length;
  }
  return 1; // a bare ':' or ';'
}
