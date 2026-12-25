/*
 * Tambola Toolkit — winner checking + dividend calculation (v0.3)
 *
 * Pure, dependency-free functions shared by the browser app
 * (global `TambolaWinners`) and Node (`require('./src/winners.js')`)
 * so the same code is covered by the automated tests.
 *
 * Winner checker scope: only the standard patterns whose definition
 * is unambiguous — Quick 5, Corners, Topline, Middleline, Bottomline
 * and Full House. Other dividend names used by hosts (Bamboo, Junior,
 * Senior, Breakfast, Lunch, Dinner, Aprilfool, ...) are NOT defined
 * here; hosts judge those themselves and settle the money in the
 * dividend calculator, which simply takes winner names per dividend.
 *
 * Dividend money rules:
 *   - "divide" mode: the amount is split equally among winning
 *     TICKETS. Shares are rounded to the nearest rupee and the first
 *     winner is adjusted by the rounding difference, so the shares
 *     always add up to exactly the dividend amount.
 *   - "each" mode: every winning ticket gets the full amount
 *     (total = amount x winning tickets).
 *   - The same name listed twice means that person won on two
 *     tickets and is paid per ticket.
 *   - A dividend marked "not kept" is skipped entirely.
 */
(function (global) {
  'use strict';

  /* ---------------- Called numbers ---------------- */

  /*
   * Parse called numbers from text: comma, space, semicolon or
   * newline separated, e.g. "3, 22, 45 63". Returns
   * { numbers: [valid unique numbers in the order given],
   *   errors: [string] } with a clear message for every token that
   * is not a whole number, is outside 1-90, or repeats.
   */
  function parseCalledNumbers(text) {
    var numbers = [];
    var errors = [];
    var seen = {};
    var tokens = String(text || '')
      .split(/[\s,;|]+/)
      .map(function (t) { return t.trim(); })
      .filter(function (t) { return t.length > 0; });

    tokens.forEach(function (token) {
      if (!/^-?\d+$/.test(token)) {
        errors.push('"' + token + '" is not a whole number. ' +
          'Called numbers must be whole numbers from 1 to 90, ' +
          'separated by commas or spaces.');
        return;
      }
      var n = parseInt(token, 10);
      if (n < 1 || n > 90) {
        errors.push(n + ' is outside 1-90. Called numbers must be ' +
          'between 1 and 90.');
        return;
      }
      if (seen[n]) {
        errors.push('Number ' + n + ' is listed more than once. ' +
          'Each called number should appear only once.');
        return;
      }
      seen[n] = true;
      numbers.push(n);
    });

    return { numbers: numbers, errors: errors };
  }

  /* ---------------- Winner checking ---------------- */

  // All numbers on a 3x9 ticket grid, row by row.
  function ticketNumbers(grid) {
    var out = [];
    (grid || []).forEach(function (row) {
      (row || []).forEach(function (cell) {
        if (typeof cell === 'number') out.push(cell);
      });
    });
    return out;
  }

  function rowNumbers(grid, rowIdx) {
    return (grid[rowIdx] || []).filter(function (cell) {
      return typeof cell === 'number';
    });
  }

  /*
   * The four corner numbers: first and last number of the top row,
   * first and last number of the bottom row.
   */
  function cornerNumbers(grid) {
    var top = rowNumbers(grid, 0);
    var bottom = rowNumbers(grid, 2);
    if (!top.length || !bottom.length) return [];
    return [top[0], top[top.length - 1],
            bottom[0], bottom[bottom.length - 1]];
  }

  /*
   * Check a ticket against the called numbers.
   * grid: 3x9 ticket (assumed valid — validate first with
   * Tambola.validateTicketText). calledNumbers: array of numbers.
   * Returns {
   *   matched: [ticket numbers that were called, ascending],
   *   matchedCount, totalNumbers,
   *   patterns: [{ id, name, done, matchedCount, neededCount,
   *                remaining: [numbers still needed],
   *                remainingCount }]
   * }
   * For Quick 5, `remaining` lists every unmatched ticket number
   * (any of them counts) and `remainingCount` is how many more
   * matches are needed.
   */
  function checkTicket(grid, calledNumbers) {
    var called = {};
    (calledNumbers || []).forEach(function (n) { called[n] = true; });

    var all = ticketNumbers(grid);
    var matched = all.filter(function (n) { return called[n]; })
      .sort(function (a, b) { return a - b; });
    var unmatched = all.filter(function (n) { return !called[n]; })
      .sort(function (a, b) { return a - b; });

    function pattern(id, name, numbers, neededCount) {
      var hit = numbers.filter(function (n) { return called[n]; });
      var remaining = numbers.filter(function (n) { return !called[n]; })
        .sort(function (a, b) { return a - b; });
      var needed = neededCount === undefined ? numbers.length : neededCount;
      return {
        id: id,
        name: name,
        done: hit.length >= needed,
        matchedCount: hit.length,
        neededCount: needed,
        remaining: remaining,
        remainingCount: Math.max(0, needed - hit.length)
      };
    }

    var patterns = [
      pattern('quick5', 'Quick 5', all, 5),
      pattern('corners', 'Corners', cornerNumbers(grid)),
      pattern('topline', 'Topline', rowNumbers(grid, 0)),
      pattern('middleline', 'Middleline', rowNumbers(grid, 1)),
      pattern('bottomline', 'Bottomline', rowNumbers(grid, 2)),
      pattern('fullhouse', 'Full House', all)
    ];

    return {
      matched: matched,
      unmatched: unmatched,
      matchedCount: matched.length,
      totalNumbers: all.length,
      patterns: patterns
    };
  }

  /* ---------------- Dividend calculator ---------------- */

  // The 16 dividends, in the order hosts announce them.
  var DIVIDEND_NAMES = [
    'Quick 5', 'Corners', 'Bamboo', 'Topline', 'Middleline',
    'Bottomline', 'Junior', 'Senior', 'Breakfast', 'Lunch', 'Dinner',
    'Aprilfool', 'House 1', 'House 2', 'House 3', 'Lucky Draw'
  ];

  /*
   * Presets. `divide: true` splits the amount equally among winning
   * tickets; `divide: false` pays the full amount to every winning
   * ticket. Hosts can edit every amount and mode in the UI.
   *
   * Daily game: Quick 5 to Aprilfool pay Rs 40 to EACH winning
   * ticket (no division); houses Rs 100 divided; Lucky Draw Rs 20
   * divided. Bumper game: Quick 5 to Aprilfool Rs 100 divided;
   * houses Rs 200 / 250 / 300 divided; Lucky Draw Rs 50 divided.
   */
  function buildPreset(smallAmount, smallDivide, houseAmounts, luckyAmount) {
    return DIVIDEND_NAMES.map(function (name, i) {
      if (i < 12) {
        return { name: name, amount: smallAmount, divide: smallDivide };
      }
      if (i < 15) {
        return { name: name, amount: houseAmounts[i - 12], divide: true };
      }
      return { name: name, amount: luckyAmount, divide: true };
    });
  }

  var PRESETS = {
    daily: {
      id: 'daily',
      label: 'Daily game',
      dividends: buildPreset(40, false, [100, 100, 100], 20)
    },
    bumper: {
      id: 'bumper',
      label: 'Bumper game',
      dividends: buildPreset(100, true, [200, 250, 300], 50)
    }
  };

  /*
   * Parse a winners list: comma, semicolon or newline separated
   * names. The same name twice = won on two tickets (kept twice,
   * paid per ticket). Blank entries are ignored.
   */
  function parseWinners(text) {
    if (Array.isArray(text)) {
      return text.map(function (n) { return String(n).trim(); })
        .filter(function (n) { return n.length > 0; });
    }
    return String(text || '')
      .split(/[,;\n]+/)
      .map(function (n) { return n.trim(); })
      .filter(function (n) { return n.length > 0; });
  }

  /*
   * Shares for one dividend. Divide mode rounds each share to the
   * nearest rupee, then adjusts the FIRST winner by the rounding
   * difference so shares reconcile to the amount exactly
   * (e.g. Rs 100 among 3 -> 34 + 33 + 33 = 100).
   */
  function dividendShares(amount, divide, winnerCount) {
    if (winnerCount <= 0) return [];
    if (!divide) {
      var each = [];
      for (var i = 0; i < winnerCount; i++) each.push(amount);
      return each;
    }
    var share = Math.round(amount / winnerCount);
    var shares = [];
    for (var j = 0; j < winnerCount; j++) shares.push(share);
    shares[0] += amount - share * winnerCount;
    return shares;
  }

  /*
   * Calculate all dividends.
   * rows: [{ name, amount, divide, winners: [names] or "A, B",
   *          notKept: boolean }]
   * Returns {
   *   dividends: [{ name, amount, divide, notKept, winningTickets,
   *                 winners: [{name, share}], total }],
   *   totals: [{ name, total, winningTickets }] sorted by total
   *           descending (ties alphabetical),
   *   grandTotal,
   *   topWinners: [{name, total}] — everyone tied at the top,
   *   topWinner: first of topWinners, or null
   * }
   * Throws a clear Error for a bad amount.
   */
  function calculateDividends(rows) {
    if (!Array.isArray(rows)) {
      throw new Error('Dividend rows must be a list.');
    }

    var dividends = rows.map(function (row) {
      var name = String((row && row.name) || '').trim() || 'Dividend';
      var amount = Number(row && row.amount);
      if (!isFinite(amount) || amount < 0 ||
          Math.floor(amount) !== amount) {
        throw new Error(name + ': amount must be a whole number of ' +
          'rupees, 0 or more (got "' + (row && row.amount) + '").');
      }
      var divide = !row || row.divide !== false;
      var notKept = !!(row && row.notKept);
      var winners = notKept ? [] : parseWinners(row && row.winners);
      var shares = dividendShares(amount, divide, winners.length);
      var paid = winners.map(function (winner, i) {
        return { name: winner, share: shares[i] };
      });
      return {
        name: name,
        amount: amount,
        divide: divide,
        notKept: notKept,
        winningTickets: winners.length,
        winners: paid,
        total: paid.reduce(function (a, w) { return a + w.share; }, 0)
      };
    });

    // Per-person totals; names merge case-insensitively, keeping
    // the first spelling seen.
    var byName = {};
    var totals = [];
    dividends.forEach(function (dividend) {
      dividend.winners.forEach(function (winner) {
        var key = winner.name.toLowerCase();
        if (!byName[key]) {
          byName[key] = { name: winner.name, total: 0, winningTickets: 0 };
          totals.push(byName[key]);
        }
        byName[key].total += winner.share;
        byName[key].winningTickets++;
      });
    });
    totals.sort(function (a, b) {
      if (b.total !== a.total) return b.total - a.total;
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });

    var grandTotal = dividends.reduce(function (a, d) {
      return a + d.total;
    }, 0);
    var topWinners = totals.length
      ? totals.filter(function (t) { return t.total === totals[0].total; })
      : [];

    return {
      dividends: dividends,
      totals: totals,
      grandTotal: grandTotal,
      topWinners: topWinners,
      topWinner: topWinners.length ? topWinners[0] : null
    };
  }

  function formatRupees(amount) {
    return '₹' + Number(amount).toLocaleString('en-IN');
  }

  // WhatsApp-ready result: per-person totals + top winner.
  function dividendsToWhatsAppText(result, heading) {
    var lines = [heading || '🏆 Tambola Results'];
    if (!result.totals.length) {
      lines.push('No winners entered yet.');
      return lines.join('\n');
    }
    result.totals.forEach(function (person, i) {
      lines.push((i + 1) + '. ' + person.name + ' — ' +
        formatRupees(person.total));
    });
    lines.push('Total dividends: ' + formatRupees(result.grandTotal));
    if (result.topWinners.length === 1) {
      lines.push('⭐ Top winner: ' + result.topWinners[0].name +
        ' (' + formatRupees(result.topWinners[0].total) + ')');
    } else if (result.topWinners.length > 1) {
      lines.push('⭐ Top winners: ' +
        result.topWinners.map(function (t) { return t.name; }).join(', ') +
        ' (' + formatRupees(result.topWinners[0].total) + ' each)');
    }
    return lines.join('\n');
  }

  function csvCell(value) {
    var s = String(value);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /*
   * CSV with two sections: per-person totals, then the full
   * dividend breakdown (one row per winning ticket).
   */
  function dividendsToCSV(result) {
    var lines = ['person,total,winning_tickets'];
    result.totals.forEach(function (person) {
      lines.push([csvCell(person.name), person.total,
        person.winningTickets].join(','));
    });
    lines.push('');
    lines.push('dividend,person,share,mode,dividend_amount');
    result.dividends.forEach(function (dividend) {
      if (dividend.notKept) {
        lines.push([csvCell(dividend.name), '', '', 'not kept',
          dividend.amount].join(','));
        return;
      }
      if (!dividend.winners.length) {
        lines.push([csvCell(dividend.name), '', '', 'no winners',
          dividend.amount].join(','));
        return;
      }
      dividend.winners.forEach(function (winner) {
        lines.push([csvCell(dividend.name), csvCell(winner.name),
          winner.share, dividend.divide ? 'divided' : 'each',
          dividend.amount].join(','));
      });
    });
    return lines.join('\n') + '\n';
  }

  var api = {
    parseCalledNumbers: parseCalledNumbers,
    ticketNumbers: ticketNumbers,
    cornerNumbers: cornerNumbers,
    checkTicket: checkTicket,
    DIVIDEND_NAMES: DIVIDEND_NAMES,
    PRESETS: PRESETS,
    parseWinners: parseWinners,
    dividendShares: dividendShares,
    calculateDividends: calculateDividends,
    formatRupees: formatRupees,
    dividendsToWhatsAppText: dividendsToWhatsAppText,
    dividendsToCSV: dividendsToCSV
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.TambolaWinners = api;
  }
})(typeof window !== 'undefined' ? window : this);
