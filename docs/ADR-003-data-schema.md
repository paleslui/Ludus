# ADR-003: Versioned JSON word bank, one entry anchored per language
Date: 2026-07-09   Status: accepted

## Context
Content must be trivially editable by the owner and safe to grow to hundreds of
words per language, and it must teach across four languages at once.

## Decision
A single versioned `data/words.json` (`schemaVersion: 1`). Four independent banks
(it/de/en/fr). Each entry is one advanced headword in its own language with
`pos`, an in-language `def` and `ex`, and `tr` = short equivalents in the other
three languages. Each day the engine picks one entry per bank via a deterministic
seeded permutation, so every word is shown once before any repeat and the four
languages don't align.

## Alternatives considered
- **One concept shown in all four languages per day.** Simpler interlinking but
  teaches fewer distinct words; rejected in favour of four independent headwords.
- **Per-language files.** More files to manage for no real gain at this scale.
- **A database / API.** Contradicts the no-backend decision (ADR-001).

## Consequences
Adding words is a JSON append + push. Cross-glosses are authored by hand, which
keeps quality high but means the seed set is curated, not exhaustive (30 per
language at launch). Schema is versioned so future shape changes are explicit.
