# ADR-001: Static hosting on GitHub Pages behind a Hostpoint subdomain
Date: 2026-07-09   Status: accepted

## Context
Single-user vocabulary app. The owner wanted simple, version-controlled changes
(GitHub) and already owns domains on Hostpoint. The app needs HTTPS (a hard
requirement for PWA install + notifications) and has no server-side logic.

## Decision
Serve the app as static files from GitHub Pages. Point `vocab.novus-opus.ch` at
Pages with a single Hostpoint DNS **CNAME** (`vocab` → `paleslui.github.io`) and a
`CNAME` file in the repo. Deploy from the `main` branch root; edits are `git push`.

## Alternatives considered
- **Serve from Hostpoint webspace via SFTP + GitHub Action.** Keeps everything on
  Hostpoint but adds a deploy pipeline and stored SFTP credentials. More moving
  parts for no benefit to a static site.
- **Hostpoint "Create a website" subdomain.** Provisions Hostpoint-hosted space and
  its own A-records, which conflict with pointing the name at GitHub. Rejected;
  we use a plain DNS CNAME instead.

## Consequences
Free, automatic HTTPS, push-to-deploy, zero servers. Repo must be public (Pages
on private repos needs a paid plan); acceptable, as the word list isn't sensitive.
Migrating to Hostpoint hosting later is just a DNS change plus an upload step.
