# Changelog

All notable changes to Tambola Toolkit are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).

## [0.2.0] - 2026-12-26

### Added

- **Booking allocation** — paste one player per line (`Name, booked`;
  tab-separated, `Name - 4` and `Name: 4` also accepted). Blank lines
  are ignored, duplicate names are merged into one booking, and bad
  lines get clear per-line error messages.
- **Free-ticket offers** — three editable tiers with an on/off toggle,
  prefilled with the ClubSakhi preset: book 4 get 1 free (send 5),
  book 5 get 2 free (send 7), book 6 get 3 free (send 9). Only the
  highest matching tier applies (booking 7 sends 10); offers never stack.
- **Shuffled player-wise tickets** — unique valid tickets numbered
  `TT-001`, `TT-002`, …, assigned so no player receives consecutive
  ticket numbers (best-effort with an explanatory note when one booking
  is more than half of all tickets).
- **Allocation summary and exports** — per-player table (booked, free,
  total, ticket numbers) with grand totals; copy one player's tickets
  or everyone's as WhatsApp-ready text; download the allocation as CSV;
  print player-wise tickets with name headings.
- Allocation logic in `src/allocation.js`, shared between the browser
  app and Node, with tests for booking parsing, offer calculation and
  allocation guarantees (unique valid tickets, correct counts, no
  consecutive numbers in a 12-player game).

## [0.1.0] - 2026-12-26

First public release.

### Added

- **Ticket generator** — generate 1–90 valid Tambola/Housie tickets
  (3×9 grid, 15 numbers, 5 per row, correct decade columns, ascending
  within each column). Copy as text, download as CSV, print-friendly view.
- **Strip set generator** — 6 tickets that together contain every
  number 1–90 exactly once.
- **Ticket validator** — paste a ticket as 3 lines of 9 cells and get
  specific error messages (wrong row count, number in the wrong column,
  duplicates, empty columns, non-ascending columns, …).
- **Caller board** — 1–90 board with tap-to-mark, random draw of an
  uncalled number, undo, reset, called count and history.
- Core logic in `src/tambola.js`, shared between the browser app and
  Node, with an automated test suite (`node --test`, no dependencies):
  1,000 generated tickets and 50 strip sets checked against every rule.
- Mobile-first Hindi + English UI; no build step, no login, no tracking —
  everything runs in the browser.
