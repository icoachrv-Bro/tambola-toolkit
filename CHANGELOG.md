# Changelog

All notable changes to Tambola Toolkit are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).

## [0.3.0] - 2026-12-26

### Added

- **Winner checker** — paste a ticket and the called numbers (typed, or
  imported from the caller board with one tap) and see matched numbers
  highlighted on the grid, the matched count out of 15, and the status
  of Quick 5, Corners, Topline, Middleline, Bottomline and Full House —
  done, or exactly which numbers are still needed. Invalid tickets and
  invalid/duplicate/out-of-range called numbers get clear error messages.
  Only these standard patterns are defined; other dividends (Bamboo,
  Junior, Senior, Breakfast, Lunch, Dinner, Aprilfool, …) are judged by
  the host and settled in the calculator.
- **Dividend calculator** — all 16 dividends in announcement order
  (Quick 5, Corners, Bamboo, Topline, Middleline, Bottomline, Junior,
  Senior, Breakfast, Lunch, Dinner, Aprilfool, House 1, House 2,
  House 3, Lucky Draw) with Daily and Bumper presets, editable amounts,
  divide-equally / full-amount-each modes and a "not kept" skip per
  dividend. Winner names are comma-separated; the same name twice means
  that person won on two tickets and is paid per ticket.
  - Daily preset: Quick 5–Aprilfool ₹40 to each winning ticket (no
    division); House 1/2/3 ₹100 divided; Lucky Draw ₹20 divided.
  - Bumper preset: Quick 5–Aprilfool ₹100 divided; House 1 ₹200,
    House 2 ₹250, House 3 ₹300 divided; Lucky Draw ₹50 divided.
  - Divided shares are rounded to the nearest rupee with the first
    winner adjusted by the difference, so shares always reconcile to
    the full amount (₹100 among 3 = 34 + 33 + 33).
  - Results: per-dividend breakdown, per-person totals sorted
    descending with the top winner highlighted, grand total,
    WhatsApp-ready result text and CSV download (person totals +
    dividend breakdown). Sample winners included.
- Winner/dividend logic in `src/winners.js`, shared between the browser
  app and Node, with tests for pattern checking, called-number parsing
  and dividend math.
- Asset cache-busting bumped to `?v=0.3.0` so returning visitors always
  load the new code.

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
