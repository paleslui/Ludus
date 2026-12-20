# Ludus

[![Live](https://img.shields.io/badge/live-vocab.novus--opus.ch-7E9B6A?style=flat-square)](https://vocab.novus-opus.ch) [![PWA](https://img.shields.io/badge/PWA-installable-7E9B6A?style=flat-square)](https://vocab.novus-opus.ch) [![License](https://img.shields.io/badge/license-AGPL--3.0-5B84B1?style=flat-square)](LICENSE)

<p align="center"><img src="docs/screenshot-today.png" alt="Ludus — today’s words in the week’s language, glossed in the other three" width="330"></p>

A learn-by-playing vocabulary PWA. Four advanced words a day in **Italian,
German, English and French** — each glossed in the other three — plus active
study modes to make them stick: flashcards, an arcade of quick games (match,
speed, type, survival, cloze) and spaced-repetition review. Runs fully offline,
no login, no server.

**Live:** https://vocab.novus-opus.ch

## What's inside

- **Today** — the day's words in the week's language, with the day's writing topic.
- **Language weeks** — each week belongs to one of the four languages, in an order you set.
- **Cards & Arcade** — flashcards and quick games over the whole bank.
- **Review** — spaced repetition schedules what's due.
- **Browse & Progress** — the whole word bank, filters, streak and stats.
- **Chess** — a tactics trainer on the same spaced-repetition schedule (see below).
- Everything is kept on-device; nothing leaves your phone.

## Chess

A second subject, in the same spirit: a tactics trainer on real puzzles from the open [Lichess puzzle database](https://database.lichess.org/) (CC0). You play the solution on a board drawn in Ludus's own hand — dark squares, tonal pieces, green only as the accent — and each solve feeds the same spaced-repetition schedule as the words: a clean solve comes back later, a stumble returns today.

## Run locally

```bash
npm install
npm run dev      # Vite dev server
npm run build    # static build into dist/
```

## Deploy

`npm run build` produces a static `dist/` that serves from any host. GitHub
Actions (`.github/workflows/deploy.yml`) builds and publishes it to GitHub Pages
on every push to `main`; `public/CNAME` keeps the custom domain. Moving to
Cloudflare Pages later is swapping that one deploy job for a `wrangler` deploy
of `dist/`.

## Built with

Preact + Vite, a service worker (vite-plugin-pwa) for offline caching, and the
word bank in JSON. No backend.

## License

Copyright © 2026 Luigi Palese.

Licensed under the GNU Affero General Public License, version 3 ([LICENSE](LICENSE)).
You may use, study and change this software. If you distribute it, or run a
modified version as a network service, you must publish your source under the
same license.

Versions published before 20 December 2026 were dual-licensed MIT or Apache-2.0.

For other licensing terms, write to info@novus-opus.ch.
