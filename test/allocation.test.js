/*
 * Tambola Toolkit — booking allocation tests (v0.2).
 * Run with: npm test   (Node's built-in test runner, no dependencies)
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const Tambola = require('../src/tambola.js');
const Allocation = require('../src/allocation.js');

// Deterministic RNG so allocation tests are stable.
function seededRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------- Booking parsing ---------- */

test('parseBookings accepts comma, tab, dash and colon forms', () => {
  const text = [
    'Player 1, 4',
    'Player 2\t3',
    'Player 3 - 5',
    'Player 4: 6',
    '',
    '   ',
    'Player 5,3'
  ].join('\n');
  const { bookings, errors, warnings } = Allocation.parseBookings(text);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.deepEqual(bookings, [
    { name: 'Player 1', booked: 4 },
    { name: 'Player 2', booked: 3 },
    { name: 'Player 3', booked: 5 },
    { name: 'Player 4', booked: 6 },
    { name: 'Player 5', booked: 3 }
  ]);
});

test('parseBookings reports clear per-line errors and keeps good lines', () => {
  const text = [
    'Player 1, 4',      // ok
    'Player 2',         // missing count
    ', 3',              // empty name
    'Player 4, 0',      // zero
    'Player 5, -2',     // negative
    'Player 6, 2.5',    // not whole
    'Player 7, many'    // not a number
  ].join('\n');
  const { bookings, errors } = Allocation.parseBookings(text);
  assert.deepEqual(bookings, [{ name: 'Player 1', booked: 4 }]);
  assert.equal(errors.length, 6);
  assert.match(errors[0].message, /Line 2:.*missing a booked ticket count/);
  assert.match(errors[1].message, /Line 3:.*name is empty/);
  assert.match(errors[2].message, /Line 4: "0" is not a valid booked count/);
  assert.match(errors[3].message, /Line 5: "-2" is not a valid booked count/);
  assert.match(errors[4].message, /Line 6: "2\.5" is not a valid booked count/);
  assert.match(errors[5].message, /Line 7: "many" is not a valid booked count/);
});

test('parseBookings merges duplicate names (case-insensitive) with a warning', () => {
  const { bookings, errors, warnings } = Allocation.parseBookings(
    'Player 1, 3\nPlayer 2, 4\nplayer 1, 2');
  assert.deepEqual(errors, []);
  assert.deepEqual(bookings, [
    { name: 'Player 1', booked: 5 },
    { name: 'Player 2', booked: 4 }
  ]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /Duplicate name "Player 1" on line 3 was merged/);
});

/* ---------- Offer calculation ---------- */

test('default ClubSakhi offers: 3->3, 4->5, 5->7, 6->9, 7->10', () => {
  const rules = Allocation.DEFAULT_OFFER_RULES;
  const sent = (booked) => booked + Allocation.freeTicketsFor(booked, rules, true);
  assert.equal(sent(1), 1);
  assert.equal(sent(3), 3);
  assert.equal(sent(4), 5);
  assert.equal(sent(5), 7);
  assert.equal(sent(6), 9);
  // Highest matching tier only: 7 booked matches the "6" tier -> 3 free.
  assert.equal(sent(7), 10);
  assert.equal(sent(12), 15);
});

test('offers off means no free tickets', () => {
  assert.equal(
    Allocation.freeTicketsFor(6, Allocation.DEFAULT_OFFER_RULES, false), 0);
});

test('custom offer rules apply the highest matching tier only', () => {
  const rules = [
    { minBooked: 2, free: 1 },
    { minBooked: 10, free: 5 }
  ];
  assert.equal(Allocation.freeTicketsFor(1, rules, true), 0);
  assert.equal(Allocation.freeTicketsFor(2, rules, true), 1);
  assert.equal(Allocation.freeTicketsFor(9, rules, true), 1);
  assert.equal(Allocation.freeTicketsFor(10, rules, true), 5);
  assert.equal(Allocation.freeTicketsFor(20, rules, true), 5);
  // Broken rules are ignored rather than crashing.
  assert.equal(Allocation.freeTicketsFor(5, [
    { minBooked: 0, free: 9 },
    { minBooked: 3, free: -1 },
    { minBooked: 'x', free: 2 }
  ], true), 0);
});

/* ---------- Allocation ---------- */

const TWELVE_PLAYERS = [
  ['Player 1', 3], ['Player 2', 4], ['Player 3', 5], ['Player 4', 6],
  ['Player 5', 3], ['Player 6', 4], ['Player 7', 3], ['Player 8', 5],
  ['Player 9', 4], ['Player 10', 3], ['Player 11', 6], ['Player 12', 4]
].map(([name, booked]) => ({ name, booked }));

test('allocation: counts, totals, unique valid tickets, no consecutive numbers', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const result = Allocation.allocateTickets(TWELVE_PLAYERS, {
      rng: seededRng(seed)
    });

    // Totals: booked 50, free 1+2+3+1+2+1+3+1 = 14, total 64.
    assert.deepEqual(result.totals,
      { players: 12, booked: 50, free: 14, total: 64 });
    assert.deepEqual(result.notes, []);

    const allNumbers = [];
    const allGrids = new Set();
    result.players.forEach((player) => {
      assert.equal(player.total, player.booked + player.free);
      assert.equal(player.tickets.length, player.total);

      const numbers = player.tickets.map((t) => t.number);
      assert.deepEqual(numbers, numbers.slice().sort((a, b) => a - b),
        'ticket numbers sorted for ' + player.name);
      for (let i = 1; i < numbers.length; i++) {
        assert.notEqual(numbers[i], numbers[i - 1] + 1,
          player.name + ' must not get consecutive ticket numbers');
      }

      player.tickets.forEach((ticket) => {
        assert.equal(ticket.label,
          'TT-' + String(ticket.number).padStart(3, '0'));
        const check = Tambola.validateTicket(ticket.grid);
        assert.equal(check.valid, true,
          'ticket ' + ticket.label + ' valid: ' + check.errors.join('; '));
        const key = JSON.stringify(ticket.grid);
        assert.equal(allGrids.has(key), false, 'no duplicate ticket grids');
        allGrids.add(key);
        allNumbers.push(ticket.number);
      });
    });

    // Every number 1..64 used exactly once.
    assert.deepEqual(allNumbers.sort((a, b) => a - b),
      Array.from({ length: 64 }, (_, i) => i + 1));
  }
});

test('allocation with offers off sends exactly the booked counts', () => {
  const result = Allocation.allocateTickets(TWELVE_PLAYERS, {
    offersEnabled: false,
    rng: seededRng(7)
  });
  assert.deepEqual(result.totals,
    { players: 12, booked: 50, free: 0, total: 50 });
  result.players.forEach((player) => {
    assert.equal(player.free, 0);
    assert.equal(player.tickets.length, player.booked);
  });
});

test('allocation is best-effort with a note when one booking dominates', () => {
  const result = Allocation.allocateTickets(
    [{ name: 'Player 1', booked: 6 }, { name: 'Player 2', booked: 3 }],
    { rng: seededRng(3) });
  // Player 1: 6 booked + 3 free = 9 of 12 tickets -> consecutive
  // numbers are unavoidable; allocation still succeeds with a note.
  assert.equal(result.totals.total, 12);
  assert.equal(result.players[0].tickets.length, 9);
  assert.equal(result.players[1].tickets.length, 3);
  assert.equal(result.notes.length, 1);
  assert.match(result.notes[0], /Player 1 received consecutive ticket numbers/);
  const grids = new Set();
  result.players.forEach((p) => p.tickets.forEach((t) => {
    assert.equal(Tambola.validateTicket(t.grid).valid, true);
    grids.add(JSON.stringify(t.grid));
  }));
  assert.equal(grids.size, 12);
});

test('allocation rejects empty bookings and absurd totals', () => {
  assert.throws(() => Allocation.allocateTickets([]), /at least one booking/);
  assert.throws(
    () => Allocation.allocateTickets([{ name: 'Player 1', booked: 600 }]),
    /limit for one allocation is 500/);
});

/* ---------- Exports ---------- */

test('allocation CSV and WhatsApp text contain players and ticket labels', () => {
  const result = Allocation.allocateTickets(
    [{ name: 'Player 1', booked: 4 }, { name: 'Player 2', booked: 3 }],
    { rng: seededRng(11) });

  const csv = Allocation.allocationToCSV(result);
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'player,booked,free,total,ticket_numbers');
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^Player 1,4,1,5,"?TT-\d{3}( TT-\d{3}){4}"?$/);
  assert.match(lines[2], /^Player 2,3,0,3,"?TT-\d{3}( TT-\d{3}){2}"?$/);

  const onePlayer = Allocation.playerToWhatsAppText(result.players[0]);
  assert.match(onePlayer, /^Player 1 — 5 tickets \(booked 4 \+ 1 free\)/);
  result.players[0].tickets.forEach((t) => {
    assert.ok(onePlayer.includes(t.label), 'WhatsApp text has ' + t.label);
  });

  const all = Allocation.allocationToWhatsAppText(result);
  assert.ok(all.includes('Player 1 — 5 tickets'));
  assert.ok(all.includes('Player 2 — 3 tickets'));
});
