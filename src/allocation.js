/*
 * Tambola Toolkit — booking allocation logic (v0.2)
 *
 * Pure, dependency-free functions for turning a booking list into
 * player-wise tickets with free-ticket offers applied. Works in the
 * browser (global `TambolaAllocation`, using the global `Tambola`
 * from src/tambola.js) and in Node (`require('./src/allocation.js')`)
 * so the same code that powers the web app is covered by tests.
 *
 * Offer semantics: only the HIGHEST matching tier applies. With the
 * default ClubSakhi preset (book 4 -> 1 free, 5 -> 2 free, 6 -> 3
 * free), booking 7 matches the "6" tier, so 3 free tickets are
 * added and 10 tickets are sent. Tiers never stack.
 *
 * Allocation guarantees:
 *   - every ticket grid is valid (per Tambola.validateTicket) and
 *     unique within one allocation (no duplicate grids)
 *   - tickets are numbered TT-001, TT-002, ... and shuffled
 *   - no player receives consecutive ticket numbers, whenever the
 *     booking sizes make that possible; otherwise it is best-effort
 *     and a note in the result says so
 */
(function (global) {
  'use strict';

  var Tambola = (typeof module !== 'undefined' && module.exports)
    ? require('./tambola.js')
    : global.Tambola;

  var DEFAULT_OFFER_RULES = [
    { minBooked: 4, free: 1 },
    { minBooked: 5, free: 2 },
    { minBooked: 6, free: 3 }
  ];

  // Safety cap so a typo (e.g. "Player 1, 4000") cannot hang the page.
  var MAX_TOTAL_TICKETS = 500;

  /*
   * Parse a booking list, one player per line:
   *   Player 1, 4      (comma)
   *   Player 2<TAB>3   (tab, e.g. pasted from a spreadsheet)
   *   Player 3 - 5     (dash)
   *   Player 4: 6      (colon)
   * Blank lines are ignored. Duplicate names (case-insensitive) are
   * merged into one booking and reported in `warnings`.
   * Returns { bookings: [{name, booked}], errors: [{line, message}],
   *           warnings: [string] }.
   */
  function parseBookings(text) {
    var bookings = [];
    var errors = [];
    var warnings = [];
    var byName = {};

    var lines = String(text || '').split(/\r?\n/);
    lines.forEach(function (rawLine, idx) {
      var lineNo = idx + 1;
      var line = rawLine.trim();
      if (!line) return;

      var name = null;
      var countText = null;
      var match = line.match(/^(.*?)\s*[,\t:]\s*(.*?)\s*$/);
      if (!match) match = line.match(/^(.*?)\s+-\s*(.*?)\s*$/);
      if (match) {
        name = match[1].trim();
        countText = match[2].trim();
      }

      if (match === null || countText === '') {
        errors.push({
          line: lineNo,
          message: 'Line ' + lineNo + ': "' + line + '" is missing a booked ' +
            'ticket count. Use the form "Name, 4".'
        });
        return;
      }
      if (!name) {
        errors.push({
          line: lineNo,
          message: 'Line ' + lineNo + ': the player name is empty. ' +
            'Use the form "Name, 4".'
        });
        return;
      }
      if (!/^\d+$/.test(countText) || parseInt(countText, 10) < 1) {
        errors.push({
          line: lineNo,
          message: 'Line ' + lineNo + ': "' + countText + '" is not a valid ' +
            'booked count for ' + name + '. It must be a positive whole number.'
        });
        return;
      }

      var booked = parseInt(countText, 10);
      var key = name.toLowerCase();
      if (byName[key]) {
        byName[key].booked += booked;
        warnings.push('Duplicate name "' + byName[key].name + '" on line ' +
          lineNo + ' was merged into the earlier booking (now ' +
          byName[key].booked + ' booked).');
      } else {
        var entry = { name: name, booked: booked };
        byName[key] = entry;
        bookings.push(entry);
      }
    });

    return { bookings: bookings, errors: errors, warnings: warnings };
  }

  // Keep only usable rules: whole numbers, minBooked >= 1, free >= 0.
  function normalizeRules(rules) {
    if (!Array.isArray(rules)) return [];
    return rules.filter(function (rule) {
      return rule &&
        Math.floor(rule.minBooked) === rule.minBooked && rule.minBooked >= 1 &&
        Math.floor(rule.free) === rule.free && rule.free >= 0;
    }).map(function (rule) {
      return { minBooked: rule.minBooked, free: rule.free };
    });
  }

  /*
   * Free tickets for one booking. Only the highest matching tier
   * applies (largest minBooked that is <= booked; ties take the
   * larger free count). Returns 0 when offers are off or no tier
   * matches.
   */
  function freeTicketsFor(booked, rules, offersEnabled) {
    if (offersEnabled === false) return 0;
    var best = null;
    normalizeRules(rules).forEach(function (rule) {
      if (booked >= rule.minBooked &&
          (best === null || rule.minBooked > best.minBooked ||
           (rule.minBooked === best.minBooked && rule.free > best.free))) {
        best = rule;
      }
    });
    return best ? best.free : 0;
  }

  function ticketLabel(number) {
    var s = String(number);
    while (s.length < 3) s = '0' + s;
    return 'TT-' + s;
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /*
   * Decide which player gets each ticket number 1..total so that no
   * player holds consecutive numbers: walk the numbers in order and
   * always hand the next number to the player who still needs the
   * most tickets (never the same player twice in a row if anyone
   * else still needs tickets). This succeeds whenever the largest
   * booking is at most half the total (rounded up); otherwise the
   * tail is best-effort and `consecutive` lists the players who
   * ended up with consecutive numbers.
   */
  function assignNumbers(players, rng) {
    var remaining = players.map(function (p) { return p.total; });
    var total = remaining.reduce(function (a, b) { return a + b; }, 0);
    var numbers = players.map(function () { return []; });
    var previous = -1;

    for (var number = 1; number <= total; number++) {
      // Candidates: players who still need tickets, largest need
      // first; ties broken randomly so allocations vary.
      var candidates = [];
      remaining.forEach(function (need, i) {
        if (need > 0) candidates.push(i);
      });
      candidates = shuffle(candidates, rng).sort(function (a, b) {
        return remaining[b] - remaining[a];
      });
      var pick = candidates[0];
      if (pick === previous && candidates.length > 1) pick = candidates[1];
      numbers[pick].push(number);
      remaining[pick]--;
      previous = pick;
    }

    var consecutive = [];
    numbers.forEach(function (list, i) {
      for (var k = 1; k < list.length; k++) {
        if (list[k] === list[k - 1] + 1) {
          consecutive.push(players[i].name);
          break;
        }
      }
    });
    return { numbers: numbers, consecutive: consecutive };
  }

  /*
   * Allocate tickets for parsed bookings.
   * bookings: [{name, booked}]
   * options: { rules, offersEnabled, rng }
   * Returns {
   *   players: [{name, booked, free, total,
   *              tickets: [{number, label, grid}]}],
   *   totals: {players, booked, free, total},
   *   notes: [string]
   * }
   */
  function allocateTickets(bookings, options) {
    options = options || {};
    var rules = options.rules || DEFAULT_OFFER_RULES;
    var offersEnabled = options.offersEnabled !== false;
    var rng = options.rng || Math.random;

    if (!Array.isArray(bookings) || bookings.length === 0) {
      throw new Error('Add at least one booking, e.g. "Player 1, 4".');
    }

    var players = bookings.map(function (booking) {
      var free = freeTicketsFor(booking.booked, rules, offersEnabled);
      return {
        name: booking.name,
        booked: booking.booked,
        free: free,
        total: booking.booked + free,
        tickets: []
      };
    });

    var totals = {
      players: players.length,
      booked: players.reduce(function (a, p) { return a + p.booked; }, 0),
      free: players.reduce(function (a, p) { return a + p.free; }, 0),
      total: players.reduce(function (a, p) { return a + p.total; }, 0)
    };

    if (totals.total > MAX_TOTAL_TICKETS) {
      throw new Error('That is ' + totals.total + ' tickets in total; ' +
        'the limit for one allocation is ' + MAX_TOTAL_TICKETS +
        '. Please check the booked counts.');
    }

    // Generate the pool of unique, valid ticket grids.
    var pool = [];
    var seen = {};
    var guard = 0;
    while (pool.length < totals.total) {
      if (++guard > totals.total * 200 + 1000) {
        throw new Error('Could not generate enough unique tickets. Please try again.');
      }
      var grid = Tambola.generateTicket(rng);
      var key = JSON.stringify(grid);
      if (seen[key]) continue;
      seen[key] = true;
      pool.push(grid);
    }
    pool = shuffle(pool, rng);

    var assignment = assignNumbers(players, rng);
    players.forEach(function (player, i) {
      player.tickets = assignment.numbers[i].map(function (number) {
        return {
          number: number,
          label: ticketLabel(number),
          grid: pool[number - 1]
        };
      });
    });

    var notes = [];
    if (assignment.consecutive.length) {
      notes.push('Note: ' + assignment.consecutive.join(', ') +
        ' received consecutive ticket numbers because one booking is ' +
        'more than half of all tickets, so fully spreading them out ' +
        'is not possible. All tickets are still unique and valid.');
    }

    return { players: players, totals: totals, notes: notes };
  }

  function csvCell(value) {
    var s = String(value);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // CSV: player,booked,free,total,ticket_numbers (space separated).
  function allocationToCSV(result) {
    var lines = ['player,booked,free,total,ticket_numbers'];
    result.players.forEach(function (player) {
      lines.push([
        csvCell(player.name),
        player.booked,
        player.free,
        player.total,
        csvCell(player.tickets.map(function (t) { return t.label; }).join(' '))
      ].join(','));
    });
    return lines.join('\n') + '\n';
  }

  // WhatsApp-ready text for one player: name, counts, ticket grids.
  function playerToWhatsAppText(player) {
    var heading = player.name + ' — ' + player.total +
      (player.total === 1 ? ' ticket' : ' tickets') +
      ' (booked ' + player.booked +
      (player.free ? ' + ' + player.free + ' free' : '') + ')';
    var blocks = player.tickets.map(function (ticket) {
      return ticket.label + '\n' + Tambola.ticketToText(ticket.grid);
    });
    return heading + '\n\n' + blocks.join('\n\n');
  }

  function allocationToWhatsAppText(result) {
    return result.players.map(playerToWhatsAppText).join('\n\n——————\n\n');
  }

  var api = {
    DEFAULT_OFFER_RULES: DEFAULT_OFFER_RULES,
    MAX_TOTAL_TICKETS: MAX_TOTAL_TICKETS,
    parseBookings: parseBookings,
    normalizeRules: normalizeRules,
    freeTicketsFor: freeTicketsFor,
    ticketLabel: ticketLabel,
    allocateTickets: allocateTickets,
    allocationToCSV: allocationToCSV,
    playerToWhatsAppText: playerToWhatsAppText,
    allocationToWhatsAppText: allocationToWhatsAppText
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.TambolaAllocation = api;
  }
})(typeof window !== 'undefined' ? window : this);
