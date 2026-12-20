// modules/chess/srs.js — a tiny spaced-repetition scheduler for puzzles, in the
// spirit of the vocabulary review: a puzzle you solve cleanly comes back later
// and later; one you stumble on comes back today. Pure functions over a plain
// record kept in ctx.storage, so nothing here touches the DOM or the clock
// except through the date passed in.

export const SRS_KEY = 'chess.srs';       // { [id]: { reps, interval, ease, due, last } }
export const STATS_KEY = 'chess.stats';   // { solvedTotal, attempts, firstTry, byDay: {date:count} }

const DAY = 86400000;

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Next schedule for a card given whether it was solved cleanly.
export function schedule(prev, good, now = new Date()) {
  let reps = prev?.reps || 0;
  let interval = prev?.interval || 0;
  let ease = prev?.ease || 2.3;
  if (good) {
    reps += 1;
    interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.max(1, Math.round(interval * ease));
    ease = Math.min(2.7, ease + 0.05);
  } else {
    reps = 0;
    interval = 0;                          // due again today
    ease = Math.max(1.3, ease - 0.2);
  }
  const due = todayKey(new Date(now.getTime() + interval * DAY));
  return { reps, interval, ease, due, last: todayKey(now) };
}

export function isDue(entry, today) {
  return !entry || entry.due <= today;
}

// Fold one solved attempt into the stats record.
export function tallyStats(stats, firstTry, now = new Date()) {
  const s = stats || { solvedTotal: 0, attempts: 0, firstTry: 0, byDay: {} };
  const t = todayKey(now);
  s.solvedTotal += 1;
  s.attempts += 1;
  if (firstTry) s.firstTry += 1;
  s.byDay = { ...s.byDay, [t]: (s.byDay[t] || 0) + 1 };
  return s;
}

// Current-day solved count and a simple streak of consecutive days with a solve.
export function streakOf(stats, now = new Date()) {
  const by = stats?.byDay || {};
  let n = 0;
  for (let i = 0; ; i++) {
    const k = todayKey(new Date(now.getTime() - i * DAY));
    if (by[k]) n += 1;
    else if (i === 0) continue;            // today may be empty but streak can still stand from yesterday
    else break;
  }
  return n;
}
