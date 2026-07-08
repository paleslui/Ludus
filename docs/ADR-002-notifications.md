# ADR-002: On-device daily notification; Capacitor as the exact-timing upgrade
Date: 2026-07-09   Status: accepted

## Context
Core feature: a daily reminder that also *carries* the day's words, and nudges the
user if they haven't studied. Non-functional constraints: privacy (the phone runs
GrapheneOS, so avoiding Google's push service is preferred), no backend, offline.

## Decision
Do it entirely on-device. The word bank is bundled, so the service worker can
build the notification locally. Use the `periodicsync` background hook to wake the
worker ~daily; it reads settings + last-completed day from IndexedDB and shows a
notification with the day's words unless already studied. No FCM, no push server.

## Alternatives considered
- **Web Push (VAPID + backend cron).** Needs an always-on server and routes through
  Google's FCM — worse on privacy for a de-Googled phone, and more infrastructure.
- **Capacitor local notifications (native).** Exact-time, guaranteed scheduling,
  still server-less and offline. Requires building/sideloading an APK.

## Consequences
Zero infrastructure and maximal privacy, at the cost of **best-effort timing**: on
a website the browser decides when the background wake-up runs, and may throttle
it. Accepted for v1. Because the word logic lives in a shared, DOM-free module
(`engine.js`), the Capacitor wrap reuses it verbatim — the reminder layer is the
only thing swapped. This is the documented upgrade path if loose timing chafes.
