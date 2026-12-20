# Lexicon — four words a day

A private, single-user vocabulary PWA. Every day it shows four advanced words —
one each in **Italian, German, English, French** — and each entry glosses itself
in the other three languages, so the four cross-teach.

- **No backend.** The word bank and all logic live on-device.
- **No tracking, no accounts, no data leaves your phone.**
- **Works offline** once installed.
- Served as a static site from **GitHub Pages** at `vocab.novus-opus.ch`.

---

## 1. Deploy (one-time)

The Hostpoint DNS record is already in place:
`vocab` → CNAME → `paleslui.github.io`.

Now publish the code:

1. **Create the repo.** On GitHub, create a new **public** repository (Pages needs
   a paid plan for private repos). Name it whatever you like, e.g. `lexicon`.
2. **Push these files** to the `main` branch, at the repo **root** (so `index.html`
   and `sw.js` sit at the top level — the service worker must be at the root to
   control the whole site).
   ```bash
   git init
   git add .
   git commit -m "Lexicon: initial deploy"
   git branch -M main
   git remote add origin https://github.com/paleslui/lexicon.git
   git push -u origin main
   ```
3. **Turn on Pages.** Repo → **Settings** → **Pages** →
   *Build and deployment* → **Deploy from a branch** → Branch: **main**, folder **/ (root)** → Save.
4. **Custom domain.** Still on the Pages screen, the **Custom domain** field should
   already read `vocab.novus-opus.ch` (it's carried by the `CNAME` file in this repo).
   Once DNS has propagated, tick **Enforce HTTPS**. HTTPS is mandatory for a PWA —
   without it, install and notifications won't work.

Give DNS + the first certificate a few minutes. Then open
`https://vocab.novus-opus.ch` on your phone.

## 2. Install on your phone (GrapheneOS)

Open the site in a Chromium browser (Vanadium works; if background reminders
misbehave, see §4), then **menu → Add to Home screen / Install**. Launch it from
the home-screen icon so it runs standalone. In the app: **Settings → Daily
notification** to grant permission and pick a preferred hour, and **Send a test
notification** to confirm it fires.

## 3. Add or edit words

All content is in **`data/words.json`**. To add a word, append an object to the
relevant language array — same shape as the rest:

```json
{
  "w": "headword",
  "pos": "adj.",
  "def": "a short definition written in that same language",
  "ex": "one natural example sentence in that language",
  "tr": { "en": "short equivalent", "de": "short equivalent", "fr": "short equivalent" }
}
```

Rules:
- `tr` holds the **other three** languages (an Italian entry has `en`, `de`, `fr`).
- The bank can be any size; the app cycles through every word once before repeating.
- Commit and push — that's the whole deploy. Bump `CACHE` in `sw.js` (e.g. `vocab-v2`)
  whenever you change cached files so installed copies pick up the update.

## 4. How the daily notification works (and its one limit)

Everything is on-device. A background hook (`periodicsync`) wakes the service
worker roughly once a day; it checks whether you've already studied and, if not,
shows a notification carrying the day's four words. Tapping it opens the app.

The honest caveat: on a **website**, the browser — not us — decides *when* that
wake-up runs. It's best-effort and roughly-timed, and can be throttled if the
phone is dozing or the app hasn't been opened in a while. For a daily nudge that's
usually fine. If you want **exact-time, guaranteed** reminders, take the upgrade
path below. Nothing in this repo is wasted by doing so.

### Upgrade path — exact reminders via Capacitor (optional, later)

Wrap this *same* site in a thin Android shell and let the OS fire reminders
natively at a set time, still offline and server-less:

```bash
npm i -g @capacitor/cli
npx cap init Lexicon ch.novusopus.lexicon --web-dir .
npm i @capacitor/android @capacitor/local-notifications
npx cap add android
npx cap sync
# schedule LocalNotifications at your chosen time; rebuild the APK and sideload it
```

The web app is a strict subset of the wrapped app — the reminder layer is the only
thing that changes. See `docs/ADR-002-notifications.md` for the reasoning.

## 5. Project layout

```
index.html               app shell
css/style.css            styling (slate theme, per-language accents)
js/engine.js             day → word selection (shared by page + worker)
js/idb.js                tiny IndexedDB helper (worker reads settings here)
js/app.js                UI, state, notifications
sw.js                    offline cache + daily background notification
data/words.json          the word bank (edit this to add words)
manifest.webmanifest     PWA metadata
icons/                   app icons
CNAME                    custom domain for GitHub Pages
.nojekyll                serve files verbatim (don't run Jekyll)
docs/                    architecture decision records
```

## 6. Definition of Done (this build)

Meets its goal (four cross-glossed advanced words/day) · works offline after
install · installable PWA · daily on-device notification carrying the words +
"haven't studied yet" nudge · progress and streak persist locally · keyboard
focus visible, reduced-motion respected · no backend, no data leaves the device ·
decisions recorded in `docs/`.

## License

Copyright © 2026 Luigi Palese.

Licensed under the GNU Affero General Public License, version 3 ([LICENSE](LICENSE)).
You may use, study and change this software. If you distribute it, or run a
modified version as a network service, you must publish your source under the
same license.

Versions published before 20 December 2026 were dual-licensed MIT or Apache-2.0.

For other licensing terms, write to info@novus-opus.ch.
