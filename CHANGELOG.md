# Changelog

All notable changes to Tambola Toolkit are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/).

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
