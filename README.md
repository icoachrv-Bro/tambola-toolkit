# Tambola Toolkit

A free, open-source organizer toolkit for online Tambola / Housie hosts.

Running a Tambola game on WhatsApp or Google Meet means juggling bookings, free-ticket offers, ticket allocation, winner checking and dividend calculations by hand. Tambola Toolkit is being built to do that work in one place — in your browser, with no login and no player data leaving your device.

> **Status:** v0.3 is here — winner checking and dividend calculation join booking allocation, the ticket generator, strip sets, validator and caller board. The full game-night flow now runs in one page (see [Roadmap](#roadmap)).

## Try it

- **Online:** https://icoachrv-bro.github.io/tambola-toolkit/
- **On your computer:** download this repository and open `index.html` in any browser. No build step, no installation, works offline.

## Features (v0.3)

- **Winner checker** — paste a player's ticket and the called numbers (or import them from the caller board) and see matched numbers highlighted, the matched count out of 15, and the status of Quick 5, Corners, Topline, Middleline, Bottomline and Full House — done, or exactly which numbers are still needed. Only these standard patterns are checked; other dividends (Bamboo, Junior, Senior, Breakfast, Lunch, Dinner, Aprilfool, …) are judged by the host and settled in the calculator.
- **Dividend calculator** — all 16 dividends in announcement order (Quick 5 … Aprilfool, House 1/2/3, Lucky Draw) with Daily and Bumper presets, editable amounts, divide-equally / full-amount-each modes, and a "not kept" skip per dividend. Type winner names (the same name twice = won on two tickets, paid per ticket) and get a per-dividend breakdown, per-person totals with the top winner highlighted, WhatsApp-ready result text and a CSV download. Divided shares are rounded to the nearest rupee with the first winner adjusted by the difference, so shares always add up to the full amount (₹100 among 3 = 34 + 33 + 33).
  - **Daily preset:** Quick 5–Aprilfool ₹40 to *each* winning ticket (no division); House 1/2/3 ₹100 divided; Lucky Draw ₹20 divided.
  - **Bumper preset:** Quick 5–Aprilfool ₹100 divided; House 1 ₹200, House 2 ₹250, House 3 ₹300 divided; Lucky Draw ₹50 divided.
- **Booking allocation** — paste one player per line (`Name, booked`; tab, `Name - 4` and `Name: 4` also work), set your free-ticket offers, and get shuffled, unique tickets for every player, numbered `TT-001`, `TT-002`, … No player receives consecutive ticket numbers. Copy one player's tickets (or everyone's) as WhatsApp-ready text, download the allocation as CSV, or print player-wise. Duplicate names are merged into one booking; bad lines get clear per-line errors.
  - **Offer rules:** three editable tiers, prefilled with the ClubSakhi preset — book 4 get 1 free (send 5), book 5 get 2 free (send 7), book 6 get 3 free (send 9); other counts send exactly what was booked. Only the **highest matching tier** applies — offers never stack. Booking 7 matches the "book 6" tier, so 3 free tickets are added and 10 are sent. Offers can be switched off entirely.

- **Ticket generator** — generate 1–90 valid 3×9 tickets: 15 numbers, 5 per row, every number in its correct decade column (1–9, 10–19, …, 80–90), ascending within each column. Copy as text, download as CSV, or print.
- **Strip set** — one set of 6 tickets that together contain every number 1–90 exactly once.
- **Ticket validator** — paste any ticket (3 lines of 9 cells, commas between cells, blank/`-`/`0` for empty) and get a clear pass/fail with specific errors: wrong row count, a number in the wrong column, duplicates, empty columns, and more.
- **Caller board** — 1–90 board for calling the game: tap numbers as they are called, draw a random uncalled number, undo, reset, and see the called count and history.
- **Print-friendly** — tickets print cleanly, two per row, without the rest of the page.
- **Hindi + English labels**, mobile-first design.

## Privacy

No accounts, no tracking, no uploads. Player names and numbers stay in your browser.

## Roadmap

- ✅ v0.1 — Ticket generator, validator, 6-ticket strip sets, caller board
- ✅ v0.2 — Booking list import, free-ticket offer rules, shuffled player-wise allocation (WhatsApp text, CSV, print)
- ✅ v0.3 — Winner checker (Quick 5, corners, lines, full house) and dividend calculator (Daily/Bumper presets)
- v1.0 — Full Hindi + English UI, offline PWA, public launch

## For developers

The ticket logic lives in [`src/tambola.js`](src/tambola.js), the booking
allocation logic in [`src/allocation.js`](src/allocation.js) and the winner /
dividend logic in [`src/winners.js`](src/winners.js) — dependency-free,
and usable both in the browser and from Node:

```js
const Tambola = require('./src/tambola.js');
const Allocation = require('./src/allocation.js');

const ticket = Tambola.generateTicket();   // one valid 3x9 ticket
const strip  = Tambola.generateStrip();    // 6 tickets covering 1-90
const check  = Tambola.validateTicket(ticket); // { valid: true, errors: [] }

const { bookings } = Allocation.parseBookings('Player 1, 4\nPlayer 2, 3');
const result = Allocation.allocateTickets(bookings); // offers applied,
                                     // unique tickets, no consecutive numbers

const Winners = require('./src/winners.js');
const check2 = Winners.checkTicket(ticket, [3, 22, 45, 63, 84]);
                                     // matched count + pattern status
const money = Winners.calculateDividends(
  Winners.PRESETS.daily.dividends.map(d => ({
    ...d, winners: d.name === 'House 1' ? ['Player 1', 'Player 2'] : []
  })));                              // per-person totals, top winner
```

Run the tests (Node's built-in test runner, no dependencies to install):

```bash
npm test
# or directly:
node --test
```

The test suite generates 1,000 tickets and 50 strip sets and checks every ticket rule, plus validator accept/reject cases, booking parsing, offer calculation, allocation guarantees (unique valid tickets, correct counts, no consecutive ticket numbers per player), winner-pattern checking, and dividend math (presets, division rounding that reconciles exactly, per-ticket double wins, not-kept dividends).

## Maintainer

Built and maintained by [Ravi Parscha](https://github.com/icoachrv-Bro), founder of ClubSakhi, who runs online Tambola games daily. Development is AI-assisted; product decisions, testing with real games, and releases are the maintainer's.

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). If you host Tambola/Housie games, tell us which part of running a game takes you the longest — that feedback shapes the roadmap.

## License

MIT — see [LICENSE](LICENSE).

*Tambola Toolkit is an organizer utility only. It does not handle payments or prizes. Please follow the laws that apply in your area.*
