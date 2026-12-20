// Web shim of Cadence's scheduler, at the same path the vocab module imports.
// It exports makeId (used directly by the module) and a `scheduler` object with
// the exact surface the module calls on ctx.scheduler: permission,
// requestPermission, schedule, cancel — backed by the browser Notification API.
//
// The web can't fire an exact-time notification while closed the way Capacitor
// can, so schedule() records the intent and a best-effort daily nudge is shown
// by the service worker (added later). Every method resolves and never throws,
// so the lifted module runs unchanged.

const NAMESPACE_SIZE = 2000000;
let counter = Math.floor(Math.random() * NAMESPACE_SIZE);

// Copied verbatim from Cadence's scheduler.js so ids match the module's expectations.
export function makeId(moduleId) {
  const base = Array.from(String(moduleId))
    .reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000, 7);
  counter = (counter + 1) % NAMESPACE_SIZE;
  return base * NAMESPACE_SIZE + counter + 1;
}

function hasNotif() {
  return typeof Notification !== 'undefined';
}

export const scheduler = {
  async permission() {
    return hasNotif() ? Notification.permission : 'denied';
  },
  async requestPermission() {
    if (!hasNotif()) return false;
    try { return (await Notification.requestPermission()) === 'granted'; }
    catch { return false; }
  },
  async schedule(trigger) {
    try {
      const all = JSON.parse(localStorage.getItem('ludus.scheduled') || '{}');
      const at = trigger.at || (trigger.schedule && trigger.schedule.at) || null;
      all[trigger.id] = {
        title: trigger.title,
        body: trigger.body || '',
        at: at ? new Date(at).toISOString() : null,
        extra: trigger.extra || {}
      };
      localStorage.setItem('ludus.scheduled', JSON.stringify(all));
    } catch { /* storage blocked — the nudge just won't persist */ }
    return trigger.id;
  },
  async cancel(id) {
    try {
      const all = JSON.parse(localStorage.getItem('ludus.scheduled') || '{}');
      delete all[id];
      localStorage.setItem('ludus.scheduled', JSON.stringify(all));
    } catch { /* ignore */ }
  }
};
