/*
 * Tambola Toolkit — winner checker + dividend calculator tests (v0.3).
 * Run with: npm test   (Node's built-in test runner, no dependencies)
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const Tambola = require('../src/tambola.js');
const Winners = require('../src/winners.js');

// A known-valid ticket (same example as the validator UI):
//   top:    3, 22, 45, 63, 84
//   middle: 14, 36, 55, 74, 88
//   bottom: 7, 18, 39, 49, 79
// Corners are therefore 3, 84, 7, 79.
const TICKET = [
  [3, null, 22, null, 45, null, 63, null, 84],
  [null, 14, null, 36, null, 55, null, 74, 88],
  [7, 18, null, 39, 49, null, null, 79, null]
];

function pattern(result, id) {
  return result.patterns.find((p) => p.id === id);
}

/* ---------- Called-number parsing ---------- */

test('parseCalledNumbers accepts comma, space and semicolon lists', () => {
  const { numbers, errors } = Winners.parseCalledNumbers('3, 22,45 63;84\n14');
  assert.deepEqual(errors, []);
  assert.deepEqual(numbers, [3, 22, 45, 63, 84, 14]);
  assert.deepEqual(Winners.parseCalledNumbers(''), { numbers: [], errors: [] });
  assert.deepEqual(Winners.parseCalledNumbers('  '), { numbers: [], errors: [] });
});

test('parseCalledNumbers reports duplicates, out-of-range and junk', () => {
  const { numbers, errors } = Winners.parseCalledNumbers('5, 5, 0, 91, -3, abc, 2.5, 12');
  assert.deepEqual(numbers, [5, 12]);
  assert.equal(errors.length, 6);
  assert.match(errors[0], /5 is listed more than once/);
  assert.match(errors[1], /0 is outside 1-90/);
  assert.match(errors[2], /91 is outside 1-90/);
  assert.match(errors[3], /-3 is outside 1-90/);
  assert.match(errors[4], /"abc" is not a whole number/);
  assert.match(errors[5], /"2\.5" is not a whole number/);
});

/* ---------- Pattern checking ---------- */

test('checkTicket: nothing called yet', () => {
  const result = Winners.checkTicket(TICKET, []);
  assert.equal(result.matchedCount, 0);
  assert.equal(result.totalNumbers, 15);
  assert.deepEqual(result.matched, []);
  for (const p of result.patterns) assert.equal(p.done, false, p.id);
  assert.equal(pattern(result, 'quick5').remainingCount, 5);
  assert.deepEqual(pattern(result, 'corners').remaining, [3, 7, 79, 84]);
  assert.deepEqual(pattern(result, 'fullhouse').remainingCount, 15);
});

test('checkTicket: Quick 5 done with any 5 matches, lines not done', () => {
  // One or two numbers from each row, no line complete.
  const result = Winners.checkTicket(TICKET, [3, 22, 14, 36, 7]);
  assert.equal(result.matchedCount, 5);
  assert.deepEqual(result.matched, [3, 7, 14, 22, 36]);
  const quick5 = pattern(result, 'quick5');
  assert.equal(quick5.done, true);
  assert.equal(quick5.remainingCount, 0);
  assert.equal(pattern(result, 'topline').done, false);
  assert.deepEqual(pattern(result, 'topline').remaining, [45, 63, 84]);
  assert.equal(pattern(result, 'topline').remainingCount, 3);
});

test('checkTicket: Quick 5 needs exactly the shortfall', () => {
  const result = Winners.checkTicket(TICKET, [3, 14, 7, 90, 1]);
  assert.equal(result.matchedCount, 3); // 90 and 1 are not on the ticket
  const quick5 = pattern(result, 'quick5');
  assert.equal(quick5.done, false);
  assert.equal(quick5.remainingCount, 2);
  // Any unmatched ticket number can complete it.
  assert.ok(quick5.remaining.includes(84));
  assert.ok(quick5.remaining.includes(79));
});

test('checkTicket: Corners uses first/last of top and bottom rows only', () => {
  assert.deepEqual(Winners.cornerNumbers(TICKET), [3, 84, 7, 79]);
  // Middle-row ends (14, 88) and inner numbers do not count.
  const almost = Winners.checkTicket(TICKET, [3, 84, 7, 14, 88, 22, 18]);
  const corners = pattern(almost, 'corners');
  assert.equal(corners.done, false);
  assert.equal(corners.matchedCount, 3);
  assert.deepEqual(corners.remaining, [79]);

  const done = Winners.checkTicket(TICKET, [3, 84, 7, 79]);
  assert.equal(pattern(done, 'corners').done, true);
  assert.deepEqual(pattern(done, 'corners').remaining, []);
});

test('checkTicket: each line needs all 5 of its row', () => {
  const top = Winners.checkTicket(TICKET, [3, 22, 45, 63, 84]);
  assert.equal(pattern(top, 'topline').done, true);
  assert.equal(pattern(top, 'middleline').done, false);
  assert.deepEqual(pattern(top, 'middleline').remaining, [14, 36, 55, 74, 88]);
  assert.equal(pattern(top, 'bottomline').done, false);

  const middle = Winners.checkTicket(TICKET, [14, 36, 55, 74]);
  assert.deepEqual(pattern(middle, 'middleline').remaining, [88]);

  const bottom = Winners.checkTicket(TICKET, [7, 18, 39, 49, 79]);
  assert.equal(pattern(bottom, 'bottomline').done, true);
});

test('checkTicket: Full House needs all 15, remaining listed', () => {
  const all = Winners.ticketNumbers(TICKET);
  assert.equal(all.length, 15);
  const done = Winners.checkTicket(TICKET, all.concat([1, 2, 90]));
  assert.equal(done.matchedCount, 15);
  for (const p of done.patterns) assert.equal(p.done, true, p.id);

  const almost = Winners.checkTicket(TICKET, all.filter((n) => n !== 49));
  const house = pattern(almost, 'fullhouse');
  assert.equal(house.done, false);
  assert.deepEqual(house.remaining, [49]);
  assert.equal(pattern(almost, 'bottomline').done, false);
});

test('checkTicket works on generated tickets with a full 1-90 call', () => {
  const ticket = Tambola.generateTicket();
  const called = [];
  for (let n = 1; n <= 90; n++) called.push(n);
  const result = Winners.checkTicket(ticket, called);
  assert.equal(result.matchedCount, 15);
  for (const p of result.patterns) assert.equal(p.done, true, p.id);
});

/* ---------- Presets ---------- */

test('dividend names are the 16 in announcement order', () => {
  assert.deepEqual(Winners.DIVIDEND_NAMES, [
    'Quick 5', 'Corners', 'Bamboo', 'Topline', 'Middleline',
    'Bottomline', 'Junior', 'Senior', 'Breakfast', 'Lunch', 'Dinner',
    'Aprilfool', 'House 1', 'House 2', 'House 3', 'Lucky Draw'
  ]);
});

test('daily preset: Rs 40 each, houses Rs 100 divided, Lucky Draw Rs 20 divided', () => {
  const daily = Winners.PRESETS.daily.dividends;
  assert.equal(daily.length, 16);
  for (let i = 0; i < 12; i++) {
    assert.equal(daily[i].amount, 40, daily[i].name);
    assert.equal(daily[i].divide, false, daily[i].name);
  }
  for (let i = 12; i < 15; i++) {
    assert.equal(daily[i].amount, 100, daily[i].name);
    assert.equal(daily[i].divide, true, daily[i].name);
  }
  assert.deepEqual(daily[15], { name: 'Lucky Draw', amount: 20, divide: true });
});

test('bumper preset: Rs 100 divided, houses 200/250/300, Lucky Draw Rs 50', () => {
  const bumper = Winners.PRESETS.bumper.dividends;
  for (let i = 0; i < 12; i++) {
    assert.equal(bumper[i].amount, 100, bumper[i].name);
    assert.equal(bumper[i].divide, true, bumper[i].name);
  }
  assert.deepEqual(bumper.slice(12, 15).map((d) => d.amount), [200, 250, 300]);
  assert.deepEqual(bumper[15], { name: 'Lucky Draw', amount: 50, divide: true });
});

/* ---------- Dividend math ---------- */

function rowsFromPreset(preset, winnersByName) {
  return preset.dividends.map((d) => ({
    name: d.name,
    amount: d.amount,
    divide: d.divide,
    winners: winnersByName[d.name] || [],
    notKept: false
  }));
}

test('daily no-division: every winning ticket gets the full Rs 40', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    { 'Quick 5': ['Player 1', 'Player 2', 'Player 3'] }
  ));
  const quick5 = result.dividends[0];
  assert.deepEqual(quick5.winners.map((w) => w.share), [40, 40, 40]);
  assert.equal(quick5.total, 120);
  assert.equal(result.grandTotal, 120);
});

test('house division: Rs 100 between 2 winners is 50 each', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    { 'House 1': ['Player 1', 'Player 2'] }
  ));
  assert.deepEqual(result.dividends[12].winners.map((w) => w.share), [50, 50]);
  assert.equal(result.dividends[12].total, 100);
});

test('rounding reconciles exactly: Rs 100 among 3 is 34+33+33', () => {
  assert.deepEqual(Winners.dividendShares(100, true, 3), [34, 33, 33]);
  assert.deepEqual(Winners.dividendShares(100, true, 6),
    [15, 17, 17, 17, 17, 17]);
  for (const [amount, count] of [[20, 3], [50, 3], [250, 7], [40, 9], [1, 2], [2, 5]]) {
    const shares = Winners.dividendShares(amount, true, count);
    assert.equal(shares.reduce((a, b) => a + b, 0), amount,
      amount + ' among ' + count);
    assert.ok(shares.every((s) => s >= 0), 'no negative shares');
  }
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    { 'House 2': ['Player 1', 'Player 2', 'Player 3'] }
  ));
  assert.equal(result.dividends[13].total, 100);
  assert.equal(result.grandTotal, 100);
});

test('bumper division: Rs 100 Quick 5 split, Rs 300 House 3 split', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.bumper,
    {
      'Quick 5': ['Player 1', 'Player 2'],
      'House 3': ['Player 1', 'Player 2', 'Player 3', 'Player 4']
    }
  ));
  assert.deepEqual(result.dividends[0].winners.map((w) => w.share), [50, 50]);
  assert.deepEqual(result.dividends[14].winners.map((w) => w.share),
    [75, 75, 75, 75]);
  assert.equal(result.grandTotal, 400);
});

test('same name twice is paid per ticket', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    { Topline: ['Player 1', 'Player 1'], 'House 1': ['Player 1', 'Player 1'] }
  ));
  // Topline: 40 + 40 (each mode). House 1: 100 split between the
  // same person's two tickets = 50 + 50.
  assert.deepEqual(result.totals, [
    { name: 'Player 1', total: 180, winningTickets: 4 }
  ]);
  assert.equal(result.grandTotal, 180);
});

test('not-kept dividends are skipped even with winners listed', () => {
  const rows = rowsFromPreset(Winners.PRESETS.daily, {
    Junior: ['Player 1'],
    Senior: ['Player 2']
  });
  rows[6].notKept = true; // Junior
  const result = Winners.calculateDividends(rows);
  assert.equal(result.dividends[6].total, 0);
  assert.deepEqual(result.dividends[6].winners, []);
  assert.deepEqual(result.totals, [
    { name: 'Player 2', total: 40, winningTickets: 1 }
  ]);
  assert.equal(result.grandTotal, 40);
});

test('per-person totals sorted descending, top winner found', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    {
      'Quick 5': ['Player 2'],
      Corners: ['Player 1', 'Player 2'],
      'House 1': ['Player 1'],
      'Lucky Draw': ['Player 3', 'Player 2']
    }
  ));
  // Player 1: 40 + 100 = 140. Player 2: 40 + 40 + 10 = 90.
  // Player 3: 10. Grand total 240.
  assert.deepEqual(result.totals.map((t) => [t.name, t.total]), [
    ['Player 1', 140],
    ['Player 2', 90],
    ['Player 3', 10]
  ]);
  assert.equal(result.grandTotal, 240);
  assert.deepEqual(result.topWinner, result.totals[0]);
  assert.equal(result.topWinners.length, 1);
});

test('tied top winners are all reported', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    { 'Quick 5': ['Player 1'], Corners: ['Player 2'] }
  ));
  assert.equal(result.topWinners.length, 2);
  assert.deepEqual(result.topWinners.map((t) => t.name),
    ['Player 1', 'Player 2']);
});

test('winners can be given as comma text; names merge case-insensitively', () => {
  assert.deepEqual(Winners.parseWinners('Player 1, Player 2,, Player 1'),
    ['Player 1', 'Player 2', 'Player 1']);
  const result = Winners.calculateDividends([
    { name: 'Quick 5', amount: 40, divide: false, winners: 'Player 1' },
    { name: 'Corners', amount: 40, divide: false, winners: 'player 1' }
  ]);
  assert.deepEqual(result.totals, [
    { name: 'Player 1', total: 80, winningTickets: 2 }
  ]);
});

test('empty game: no winners, zero total, no top winner', () => {
  const result = Winners.calculateDividends(
    rowsFromPreset(Winners.PRESETS.bumper, {}));
  assert.deepEqual(result.totals, []);
  assert.equal(result.grandTotal, 0);
  assert.equal(result.topWinner, null);
  assert.deepEqual(result.topWinners, []);
});

test('bad amounts throw a clear error', () => {
  assert.throws(
    () => Winners.calculateDividends([
      { name: 'Quick 5', amount: -40, divide: false, winners: ['Player 1'] }
    ]),
    /Quick 5: amount must be a whole number/);
  assert.throws(
    () => Winners.calculateDividends([
      { name: 'House 1', amount: 'lots', divide: true, winners: [] }
    ]),
    /House 1: amount must be a whole number/);
  assert.throws(
    () => Winners.calculateDividends([
      { name: 'Corners', amount: 40.5, divide: false, winners: [] }
    ]),
    /Corners: amount must be a whole number/);
});

/* ---------- Exports ---------- */

test('WhatsApp text lists totals, grand total and top winner', () => {
  const result = Winners.calculateDividends(rowsFromPreset(
    Winners.PRESETS.daily,
    { 'Quick 5': ['Player 2'], 'House 1': ['Player 1'] }
  ));
  const text = Winners.dividendsToWhatsAppText(result);
  assert.match(text, /1\. Player 1 — ₹100/);
  assert.match(text, /2\. Player 2 — ₹40/);
  assert.match(text, /Total dividends: ₹140/);
  assert.match(text, /Top winner: Player 1 \(₹100\)/);
});

test('CSV has person totals and dividend breakdown sections', () => {
  const rows = rowsFromPreset(Winners.PRESETS.daily, {
    'Quick 5': ['Player 1', 'Player 2'],
    'House 1': ['Player 1']
  });
  rows[6].notKept = true; // Junior
  const csv = Winners.dividendsToCSV(Winners.calculateDividends(rows));
  assert.match(csv, /^person,total,winning_tickets\n/);
  assert.match(csv, /Player 1,140,2/);
  assert.match(csv, /Player 2,40,1/);
  assert.match(csv, /dividend,person,share,mode,dividend_amount/);
  assert.match(csv, /Quick 5,Player 1,40,each,40/);
  assert.match(csv, /House 1,Player 1,100,divided,100/);
  assert.match(csv, /Junior,,,not kept,40/);
  assert.match(csv, /Corners,,,no winners,40/);
});
