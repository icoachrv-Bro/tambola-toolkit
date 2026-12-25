/*
 * Tambola Toolkit — core logic
 *
 * Pure, dependency-free functions for generating and validating
 * Tambola / Housie tickets. Works in the browser (global `Tambola`)
 * and in Node (`require('./src/tambola.js')`) so the same code that
 * powers the web app is covered by the automated tests.
 *
 * A ticket is a 3x9 grid: an array of 3 rows, each row an array of
 * 9 cells, where a cell is either a number or null (blank).
 *
 * Ticket rules enforced here:
 *   - exactly 15 numbers, exactly 5 in each row
 *   - 1 to 3 numbers in each column (no empty column)
 *   - column ranges: 1-9, 10-19, 20-29, ..., 70-79, 80-90
 *   - numbers ascend top-to-bottom within each column
 *   - no duplicate numbers
 */
(function (global) {
  'use strict';

  var ROWS = 3;
  var COLS = 9;
  var NUMBERS_PER_TICKET = 15;
  var NUMBERS_PER_ROW = 5;

  // Inclusive [min, max] range for each of the 9 columns.
  var COLUMN_RANGES = [
    [1, 9],
    [10, 19],
    [20, 29],
    [30, 39],
    [40, 49],
    [50, 59],
    [60, 69],
    [70, 79],
    [80, 90]
  ];

  function columnRange(col) {
    return COLUMN_RANGES[col].slice();
  }

  // Which column (0-8) a number belongs to, or -1 if outside 1-90.
  function columnForNumber(n) {
    for (var c = 0; c < COLS; c++) {
      if (n >= COLUMN_RANGES[c][0] && n <= COLUMN_RANGES[c][1]) return c;
    }
    return -1;
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function range(min, max) {
    var out = [];
    for (var n = min; n <= max; n++) out.push(n);
    return out;
  }

  /*
   * Decide how many numbers each column of one ticket holds:
   * every column starts with 1 (9 total), then 6 extra numbers are
   * distributed at random, at most 2 extra per column (max 3 each).
   */
  function randomColumnCounts(rng) {
    var counts = [1, 1, 1, 1, 1, 1, 1, 1, 1];
    var extra = NUMBERS_PER_TICKET - COLS; // 6
    var order = shuffle(range(0, COLS - 1), rng);
    var i = 0;
    while (extra > 0) {
      var c = order[i % COLS];
      if (counts[c] < ROWS) {
        counts[c]++;
        extra--;
      }
      i++;
    }
    return counts;
  }

  // All row-subsets of a given size, e.g. size 2 -> [[0,1],[0,2],[1,2]].
  function rowSubsets(size) {
    if (size === 1) return [[0], [1], [2]];
    if (size === 2) return [[0, 1], [0, 2], [1, 2]];
    return [[0, 1, 2]];
  }

  /*
   * Given per-column counts, choose which rows hold a number in each
   * column so that every row ends up with exactly 5 numbers.
   * Randomized backtracking over the 9 columns; always succeeds for
   * counts produced by randomColumnCounts / the strip builder.
   */
  function assignRows(counts, rng) {
    var columns = shuffle(range(0, COLS - 1), rng);
    var rowRemaining = [NUMBERS_PER_ROW, NUMBERS_PER_ROW, NUMBERS_PER_ROW];
    var assignment = new Array(COLS);

    function solve(idx) {
      if (idx === COLS) {
        return rowRemaining[0] === 0 && rowRemaining[1] === 0 && rowRemaining[2] === 0;
      }
      var col = columns[idx];
      var subsets = shuffle(rowSubsets(counts[col]), rng);
      for (var s = 0; s < subsets.length; s++) {
        var rows = subsets[s];
        var fits = true;
        for (var k = 0; k < rows.length; k++) {
          if (rowRemaining[rows[k]] <= 0) { fits = false; break; }
        }
        if (!fits) continue;
        for (var a = 0; a < rows.length; a++) rowRemaining[rows[a]]--;
        assignment[col] = rows;
        if (solve(idx + 1)) return true;
        for (var b = 0; b < rows.length; b++) rowRemaining[rows[b]]++;
        assignment[col] = undefined;
      }
      return false;
    }

    if (!solve(0)) {
      throw new Error('Could not lay out a ticket for column counts ' + counts.join(','));
    }
    return assignment;
  }

  function emptyGrid() {
    var grid = [];
    for (var r = 0; r < ROWS; r++) {
      grid.push([null, null, null, null, null, null, null, null, null]);
    }
    return grid;
  }

  /*
   * Build one ticket from per-column counts and the exact numbers to
   * place in each column (numbersPerColumn[c] must have counts[c]
   * numbers, all inside column c's range). Numbers are sorted and
   * placed top-to-bottom so each column ascends.
   */
  function buildTicket(counts, numbersPerColumn, rng) {
    var assignment = assignRows(counts, rng);
    var grid = emptyGrid();
    for (var c = 0; c < COLS; c++) {
      var numbers = numbersPerColumn[c].slice().sort(function (a, b) { return a - b; });
      var rows = assignment[c].slice().sort(function (a, b) { return a - b; });
      for (var i = 0; i < rows.length; i++) {
        grid[rows[i]][c] = numbers[i];
      }
    }
    return grid;
  }

  function generateTicket(rng) {
    rng = rng || Math.random;
    var counts = randomColumnCounts(rng);
    var numbersPerColumn = counts.map(function (count, c) {
      var pool = shuffle(range(COLUMN_RANGES[c][0], COLUMN_RANGES[c][1]), rng);
      return pool.slice(0, count);
    });
    return buildTicket(counts, numbersPerColumn, rng);
  }

  function generateTickets(count, rng) {
    rng = rng || Math.random;
    var n = Math.floor(Number(count));
    if (!isFinite(n) || n < 1 || n > 90) {
      throw new Error('Ticket count must be between 1 and 90.');
    }
    var tickets = [];
    for (var i = 0; i < n; i++) tickets.push(generateTicket(rng));
    return tickets;
  }

  /*
   * A strip set: 6 tickets that together contain every number 1-90
   * exactly once. Column totals across the strip are forced by the
   * column ranges: 9 numbers in column 1, 10 in columns 2-8 and 11
   * in column 9. Each ticket still holds 15 numbers with 1-3 per
   * column, so first we build a 6x9 count matrix (rows sum to 15,
   * columns sum to those totals, entries 1-3), then deal each
   * column's shuffled numbers out to the tickets.
   */
  function stripColumnCounts(rng) {
    // Start from a known-good layout of "extra" numbers beyond the
    // 1-per-column base: each ticket needs 6 extra (row sums), and
    // the columns need [3,4,4,4,4,4,4,4,5] extra to reach their
    // totals of 9 / 10 / 11 numbers across the strip.
    var extra = [
      [2, 2, 2, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 2, 2, 2, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 2, 2, 2],
      [1, 1, 1, 1, 1, 1, 0, 0, 0],
      [0, 1, 1, 0, 0, 1, 1, 1, 1],
      [0, 0, 0, 1, 1, 0, 1, 1, 2]
    ];

    // Shuffle ticket order, and shuffle the seven middle columns
    // among themselves (they share the same column total; columns
    // 1 and 9 have unique totals and stay put).
    extra = shuffle(extra, rng);
    var middle = shuffle([1, 2, 3, 4, 5, 6, 7], rng);
    extra = extra.map(function (row) {
      var out = [row[0]];
      middle.forEach(function (c) { out.push(row[c]); });
      out.push(row[8]);
      return out;
    });

    // Random rectangle swaps (+1/-1 on opposite corners) keep every
    // row and column sum unchanged while varying the layout.
    for (var i = 0; i < 200; i++) {
      var t1 = Math.floor(rng() * 6);
      var t2 = Math.floor(rng() * 6);
      var c1 = Math.floor(rng() * COLS);
      var c2 = Math.floor(rng() * COLS);
      if (t1 === t2 || c1 === c2) continue;
      if (extra[t1][c1] < 2 && extra[t2][c2] < 2 &&
          extra[t1][c2] > 0 && extra[t2][c1] > 0) {
        extra[t1][c1]++; extra[t2][c2]++;
        extra[t1][c2]--; extra[t2][c1]--;
      }
    }

    return extra.map(function (row) {
      return row.map(function (v) { return v + 1; });
    });
  }

  function generateStrip(rng) {
    rng = rng || Math.random;
    var counts = stripColumnCounts(rng);
    // Deal each column's numbers to the 6 tickets.
    var numbers = counts.map(function () { return []; });
    for (var c = 0; c < COLS; c++) {
      var pool = shuffle(range(COLUMN_RANGES[c][0], COLUMN_RANGES[c][1]), rng);
      var pos = 0;
      for (var t = 0; t < counts.length; t++) {
        numbers[t][c] = pool.slice(pos, pos + counts[t][c]);
        pos += counts[t][c];
      }
    }
    return counts.map(function (ticketCounts, t) {
      return buildTicket(ticketCounts, numbers[t], rng);
    });
  }

  /*
   * Validate a 3x9 grid. Returns { valid: boolean, errors: [string] }
   * with a specific, human-readable message for every problem found.
   */
  function validateTicket(grid) {
    var errors = [];

    if (!Array.isArray(grid) || grid.length !== ROWS) {
      errors.push('Ticket must have exactly 3 rows (found ' +
        (Array.isArray(grid) ? grid.length : 0) + ').');
      return { valid: false, errors: errors };
    }
    for (var r = 0; r < ROWS; r++) {
      if (!Array.isArray(grid[r]) || grid[r].length !== COLS) {
        errors.push('Row ' + (r + 1) + ' must have exactly 9 cells (found ' +
          (Array.isArray(grid[r]) ? grid[r].length : 0) + ').');
      }
    }
    if (errors.length) return { valid: false, errors: errors };

    var seen = {};
    var total = 0;
    for (var row = 0; row < ROWS; row++) {
      var rowCount = 0;
      for (var col = 0; col < COLS; col++) {
        var value = grid[row][col];
        if (value === null || value === undefined || value === '') continue;
        if (typeof value !== 'number' || !isFinite(value) || Math.floor(value) !== value) {
          errors.push('Row ' + (row + 1) + ', column ' + (col + 1) +
            ': "' + value + '" is not a whole number.');
          continue;
        }
        rowCount++;
        total++;
        if (value < 1 || value > 90) {
          errors.push('Row ' + (row + 1) + ', column ' + (col + 1) + ': ' +
            value + ' is outside 1-90.');
          continue;
        }
        var correctCol = columnForNumber(value);
        if (correctCol !== col) {
          errors.push(value + ' is in column ' + (col + 1) + ' (' +
            COLUMN_RANGES[col][0] + '-' + COLUMN_RANGES[col][1] +
            ') but it belongs in column ' + (correctCol + 1) + ' (' +
            COLUMN_RANGES[correctCol][0] + '-' + COLUMN_RANGES[correctCol][1] + ').');
        }
        if (seen[value]) {
          errors.push('Number ' + value + ' appears more than once.');
        }
        seen[value] = true;
      }
      if (rowCount !== NUMBERS_PER_ROW) {
        errors.push('Row ' + (row + 1) + ' has ' + rowCount +
          ' numbers; every row must have exactly 5.');
      }
    }

    if (total !== NUMBERS_PER_TICKET) {
      errors.push('Ticket has ' + total + ' numbers; it must have exactly 15.');
    }

    for (var c = 0; c < COLS; c++) {
      var columnValues = [];
      for (var rr = 0; rr < ROWS; rr++) {
        var v = grid[rr][c];
        if (typeof v === 'number') columnValues.push(v);
      }
      if (columnValues.length === 0) {
        errors.push('Column ' + (c + 1) + ' (' + COLUMN_RANGES[c][0] + '-' +
          COLUMN_RANGES[c][1] + ') is empty; every column must have 1 to 3 numbers.');
      }
      for (var i = 1; i < columnValues.length; i++) {
        if (columnValues[i] <= columnValues[i - 1]) {
          errors.push('Column ' + (c + 1) + ' is not in ascending order (' +
            columnValues.join(', ') + ').');
          break;
        }
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  /*
   * Parse a pasted ticket: 3 lines, 9 cells per line. Cells may be
   * separated by commas, tabs, semicolons, pipes or spaces. Use
   * commas (or - / 0) for blank cells when a row starts or ends
   * with a blank, because spaces alone cannot show empty cells.
   * Blank, "-", "." and 0 all mean an empty cell.
   * Returns { grid, errors } — grid is null if parsing failed badly.
   */
  function parseTicket(text) {
    var errors = [];
    var lines = String(text || '')
      .split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(function (line) { return line.length > 0; });

    if (lines.length !== ROWS) {
      errors.push('Expected 3 lines (one per row), found ' + lines.length + '.');
    }

    var grid = lines.map(function (line, rowIdx) {
      var cells;
      if (/[,;\t|]/.test(line)) {
        cells = line.split(/[,;\t|]/).map(function (s) { return s.trim(); });
      } else {
        cells = line.split(/\s+/);
      }
      if (cells.length !== COLS) {
        errors.push('Row ' + (rowIdx + 1) + ' has ' + cells.length +
          ' cells; expected 9. Tip: separate cells with commas and ' +
          'leave blanks empty, or use - for a blank cell.');
      }
      return cells.map(function (token, colIdx) {
        if (token === '' || token === '-' || token === '.' || token === '0') return null;
        var n = Number(token);
        if (!isFinite(n) || Math.floor(n) !== n) {
          errors.push('Row ' + (rowIdx + 1) + ', column ' + (colIdx + 1) +
            ': "' + token + '" is not a number. Use - or leave blank for an empty cell.');
          return null;
        }
        return n;
      });
    });

    return { grid: grid, errors: errors };
  }

  function validateTicketText(text) {
    var parsed = parseTicket(text);
    if (parsed.errors.length) {
      return { valid: false, errors: parsed.errors, grid: parsed.grid };
    }
    var result = validateTicket(parsed.grid);
    return { valid: result.valid, errors: result.errors, grid: parsed.grid };
  }

  // Plain-text rendering, e.g. for WhatsApp messages or notes.
  function ticketToText(grid) {
    return grid.map(function (row) {
      return row.map(function (cell) {
        if (cell === null || cell === undefined) return '  .';
        return (cell < 10 ? '  ' : ' ') + cell;
      }).join(' ');
    }).join('\n');
  }

  function ticketsToText(tickets) {
    return tickets.map(function (ticket, i) {
      return 'Ticket ' + (i + 1) + '\n' + ticketToText(ticket);
    }).join('\n\n');
  }

  // CSV: one row per ticket row — ticket,row, then the 9 cells.
  function ticketsToCSV(tickets) {
    var lines = ['ticket,row,c1,c2,c3,c4,c5,c6,c7,c8,c9'];
    tickets.forEach(function (ticket, t) {
      ticket.forEach(function (row, r) {
        lines.push([t + 1, r + 1].concat(row.map(function (cell) {
          return cell === null || cell === undefined ? '' : cell;
        })).join(','));
      });
    });
    return lines.join('\n') + '\n';
  }

  var api = {
    ROWS: ROWS,
    COLS: COLS,
    COLUMN_RANGES: COLUMN_RANGES,
    columnRange: columnRange,
    columnForNumber: columnForNumber,
    generateTicket: generateTicket,
    generateTickets: generateTickets,
    generateStrip: generateStrip,
    validateTicket: validateTicket,
    parseTicket: parseTicket,
    validateTicketText: validateTicketText,
    ticketToText: ticketToText,
    ticketsToText: ticketsToText,
    ticketsToCSV: ticketsToCSV
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.Tambola = api;
  }
})(typeof window !== 'undefined' ? window : this);
