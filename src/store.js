// The async key-value store handed to the module as ctx.storage. Cadence backs
// this with an end-to-end-encrypted, synced store; Ludus is local-only, so it's
// plain localStorage wrapped in promises — the same get/set surface the module
// expects. Every access is guarded, so a private window or blocked storage
// returns null / no-ops instead of throwing.
const PREFIX = 'ludus.';

export const storage = {
  async get(key) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw == null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  },
  async set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage unavailable — this viewer just won't persist */
    }
  }
};
