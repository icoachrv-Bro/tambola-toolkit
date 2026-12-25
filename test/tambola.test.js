'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Tambola = require('../src/tambola.js');

// A known-valid ticket used across validator tests.
const VALID = [
  [3, null, 22, null, 45, null, 63, null, 84],
  [null, 14, null, 36, null, 55, null, 74, 88],
  [7, 18, null, 39, 49, null, null, 79, null]
];

function clone(grid) {
  return grid.map((row) => row.slice());
}

function assertTicketShape(grid) {
  assert.equal(grid.length, 3, 'ticket has 3 rows');
  const seen = new Set();
  let total = 0;
  grid.forEach((row, r) => {
    assert.equal(row.length, 9, 'row has 9 cells');
    const numbers = row.filter((c) => c !== null);
    assert.equal(numbers.length, 5, `row ${r + 1} has exactly 5 numbers`);
    total += numbers.length;
    numbers.forEach((n) => {
      assert.ok(!seen.has(n), `no duplicate ${n}`);
      seen.add(n);
    });
  });
  assert.equal(total, 15, 'ticket has exactly 15 numbers');
  for (let c = 0; c < 9; c++) {
    const [min, max] = Tambola.columnRange(c);
    const values = grid.map((row) => row[c]).filter((v) => v !== null);
    assert.ok(values.length >= 1 && values.length <= 3,
      `column ${c + 1} has 1-3 numbers (got ${values.length})`);
    values.forEach((v) => {
      assert.ok(v >= min && v <= max,
        `${v} is inside column ${c + 1} range ${min}-${max}`);
    });
    const sorted = values.slice().sort((a, b) => a - b);
    assert.deepEqual(values, sorted, `column ${c + 1} ascends`);
  }
}

test('generateTicket produces valid tickets (1000 iterations)', () => {
  for (let i = 0; i < 1000; i++) {
    const ticket = Tambola.generateTicket();
    assertTicketShape(ticket);
    const result = Tambola.validateTicket(ticket);
    assert.equal(result.valid, true, result.errors.join('; '));
  }
});

test('generateTickets honours count and rejects out-of-range counts', () => {
  assert.equal(Tambola.generateTickets(1).length, 1);
  assert.equal(Tambola.generateTickets(90).length, 90);
  assert.throws(() => Tambola.generateTickets(0), /between 1 and 90/);
  assert.throws(() => Tambola.generateTickets(91), /between 1 and 90/);
});

test('generateStrip covers 1-90 exactly once, each ticket valid (50 strips)', () => {
  for (let s = 0; s < 50; s++) {
    const strip = Tambola.generateStrip();
    assert.equal(strip.length, 6, 'strip has 6 tickets');
    const all = [];
    strip.forEach((ticket) => {
      assertTicketShape(ticket);
      assert.equal(Tambola.validateTicket(ticket).valid, true);
      ticket.flat().forEach((cell) => { if (cell !== null) all.push(cell); });
    });
    assert.equal(all.length, 90);
    assert.deepEqual(
      all.slice().sort((a, b) => a - b),
      Array.from({ length: 90 }, (_, i) => i + 1),
      'strip contains every number 1-90 exactly once'
    );
  }
});

test('validator accepts a known-valid ticket', () => {
  const result = Tambola.validateTicket(clone(VALID));
  assert.equal(result.valid, true, result.errors.join('; '));
  assert.deepEqual(result.errors, []);
});

test('validator rejects a number in the wrong column (70 in the 60s column)', () => {
  const grid = clone(VALID);
  grid[0][6] = 70; // 70 belongs in column 8 (70-79), not column 7 (60-69)
  const result = Tambola.validateTicket(grid);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /70 is in column 7/.test(e) && /column 8/.test(e)),
    result.errors.join('; '));
});

test('validator rejects duplicate numbers', () => {
  const grid = clone(VALID);
  grid[2][0] = 3; // duplicates the 3 in row 1
  const result = Tambola.validateTicket(grid);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /3 appears more than once/.test(e)),
    result.errors.join('; '));
});

test('validator rejects the wrong number of rows', () => {
  const result = Tambola.validateTicket(clone(VALID).slice(0, 2));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /exactly 3 rows/.test(e)));
});

test('validator rejects a row without exactly 5 numbers', () => {
  const grid = clone(VALID);
  grid[0][1] = 11; // row 1 now has 6 numbers, ticket has 16
  const result = Tambola.validateTicket(grid);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /Row 1 has 6 numbers/.test(e)),
    result.errors.join('; '));
  assert.ok(result.errors.some((e) => /exactly 15/.test(e)));
});

test('validator rejects an empty column and a non-ascending column', () => {
  const emptyCol = clone(VALID);
  emptyCol[1][5] = null; // column 6 becomes empty, row 2 drops to 4
  let result = Tambola.validateTicket(emptyCol);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /Column 6 .* is empty/.test(e)),
    result.errors.join('; '));

  const descending = clone(VALID);
  descending[0][0] = 7;
  descending[2][0] = 3;
  result = Tambola.validateTicket(descending);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => /Column 1 is not in ascending order/.test(e)),
    result.errors.join('; '));
});

test('parseTicket + validateTicketText handle pasted comma format', () => {
  const text = [
    '3,,22,,45,,63,,84',
    ',14,,36,,55,,74,88',
    '7,18,,39,49,,,79,'
  ].join('\n');
  const result = Tambola.validateTicketText(text);
  assert.equal(result.valid, true, result.errors.join('; '));
  assert.deepEqual(result.grid, VALID);
});

test('parseTicket accepts - and 0 as blank cells, spaces as separators', () => {
  const text = [
    '3 - 22 - 45 - 63 - 84',
    '0 14 0 36 0 55 0 74 88',
    '7 18 - 39 49 - - 79 -'
  ].join('\n');
  const result = Tambola.validateTicketText(text);
  assert.equal(result.valid, true, result.errors.join('; '));
});

test('validateTicketText reports parse problems clearly', () => {
  const twoLines = Tambola.validateTicketText('1,2,3\n4,5,6');
  assert.equal(twoLines.valid, false);
  assert.ok(twoLines.errors.some((e) => /Expected 3 lines/.test(e)));

  const badCell = Tambola.validateTicketText(
    '3,,22,,45,,63,,84\n,14,,36,,55,,74,88\n7,18,,39,49,,,x,'
  );
  assert.equal(badCell.valid, false);
  assert.ok(badCell.errors.some((e) => /"x" is not a number/.test(e)),
    badCell.errors.join('; '));
});

test('text and CSV export contain the ticket numbers', () => {
  const text = Tambola.ticketsToText([VALID]);
  assert.match(text, /Ticket 1/);
  assert.match(text, /63/);
  const csv = Tambola.ticketsToCSV([VALID]);
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'ticket,row,c1,c2,c3,c4,c5,c6,c7,c8,c9');
  assert.equal(lines.length, 4);
  assert.equal(lines[1], '1,1,3,,22,,45,,63,,84');
});
