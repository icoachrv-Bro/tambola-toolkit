# Tambola Toolkit

A free, open-source organizer toolkit for online Tambola / Housie hosts.

Running a Tambola game on WhatsApp or Google Meet means juggling bookings, free-ticket offers, ticket allocation, winner checking and dividend calculations by hand. Tambola Toolkit is being built to do that work in one place — in your browser, with no login and no player data leaving your device.

> **Status:** v0.2 is here — booking allocation with free-ticket offers joins the ticket generator, strip sets, validator and caller board. Winner checking and dividend calculation are next (see [Roadmap](#roadmap)).

## Try it

- **Online:** https://icoachrv-bro.github.io/tambola-toolkit/
- **On your computer:** download this repository and open `index.html` in any browser. No build step, no installation, works offline.

## Features (v0.2)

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
- v0.3 — Winner checker (Quick 5, lines, corners, houses) and dividend calculator
- v1.0 — Full Hindi + English UI, offline PWA, public launch

## For developers

The ticket logic lives in [`src/tambola.js`](src/tambola.js) and the booking
allocation logic in [`src/allocation.js`](src/allocation.js) — dependency-free,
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
```

Run the tests (Node's built-in test runner, no dependencies to install):

```bash
npm test
# or directly:
node --test
```

The test suite generates 1,000 tickets and 50 strip sets and checks every ticket rule, plus validator accept/reject cases, booking parsing, offer calculation, and allocation guarantees (unique valid tickets, correct counts, no consecutive ticket numbers per player).

## Maintainer

Built and maintained by [Ravi Parscha](https://github.com/icoachrv-Bro), founder of ClubSakhi, who runs online Tambola games daily. Development is AI-assisted; product decisions, testing with real games, and releases are the maintainer's.

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). If you host Tambola/Housie games, tell us which part of running a game takes you the longest — that feedback shapes the roadmap.

## License

MIT — see [LICENSE](LICENSE).

*Tambola Toolkit is an organizer utility only. It does not handle payments or prizes. Please follow the laws that apply in your area.*
