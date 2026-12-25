/*
 * Tambola Toolkit — web app wiring.
 * Logic lives in src/tambola.js (`Tambola`), src/allocation.js
 * (`TambolaAllocation`) and src/winners.js (`TambolaWinners`);
 * this file only connects them to the page. No data leaves the browser.
 */
(function () {
  'use strict';

  var state = {
    tickets: [],
    strip: [],
    allocation: null, // last TambolaAllocation result
    dividends: null, // last TambolaWinners dividend result
    called: [] // numbers in the order they were called
  };

  function $(id) { return document.getElementById(id); }

  /* ---------- Ticket rendering ---------- */

  function ticketElement(grid, title, subtitle, matched) {
    var wrap = document.createElement('div');
    wrap.className = 'ticket';

    var head = document.createElement('div');
    head.className = 'ticket-title';
    var name = document.createElement('span');
    name.textContent = title;
    head.appendChild(name);
    if (subtitle) {
      var sub = document.createElement('span');
      sub.className = 'ticket-sub';
      sub.textContent = subtitle;
      head.appendChild(sub);
    }
    wrap.appendChild(head);

    var table = document.createElement('table');
    grid.forEach(function (row) {
      var tr = document.createElement('tr');
      row.forEach(function (cell) {
        var td = document.createElement('td');
        if (cell === null || cell === undefined) {
          td.className = 'blank';
          td.setAttribute('aria-label', 'blank');
        } else {
          td.textContent = cell;
          if (matched && matched[cell]) {
            td.className = 'matched';
            td.setAttribute('aria-label', cell + ' (called)');
          }
        }
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });
    wrap.appendChild(table);
    return wrap;
  }

  function renderTickets(container, tickets, label) {
    container.innerHTML = '';
    tickets.forEach(function (ticket, i) {
      container.appendChild(
        ticketElement(ticket, label + ' ' + (i + 1), 'Tambola Toolkit'));
    });
  }

  /* ---------- Copy / download / print helpers ---------- */

  function copyText(text, statusEl, doneMessage) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        statusEl.textContent = doneMessage;
      } catch (e) {
        statusEl.textContent = 'Copy failed — select the tickets and copy manually.';
      }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        statusEl.textContent = doneMessage;
      }, fallback);
    } else {
      fallback();
    }
  }

  function download(filename, text, statusEl) {
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    statusEl.textContent = 'Downloaded ' + filename + '.';
  }

  function printSection(bodyClass) {
    document.body.classList.add(bodyClass);
    window.print();
    setTimeout(function () { document.body.classList.remove(bodyClass); }, 500);
  }

  /* ---------- Generator ---------- */

  function generateTickets() {
    var status = $('generator-status');
    var count = parseInt($('ticket-count').value, 10);
    if (!count || count < 1 || count > 90) {
      status.textContent = 'Please enter a ticket count between 1 and 90.';
      return;
    }
    state.tickets = Tambola.generateTickets(count);
    renderTickets($('tickets-output'), state.tickets, 'Ticket');
    status.textContent = count + (count === 1 ? ' ticket' : ' tickets') +
      ' generated — all valid. Generate again for a fresh set.';
  }

  $('generate-btn').addEventListener('click', generateTickets);
  $('ticket-count').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') generateTickets();
  });
  $('copy-tickets-btn').addEventListener('click', function () {
    if (!state.tickets.length) { generateTickets(); }
    copyText(Tambola.ticketsToText(state.tickets), $('generator-status'),
      'Tickets copied as text — paste them anywhere.');
  });
  $('download-tickets-btn').addEventListener('click', function () {
    if (!state.tickets.length) { generateTickets(); }
    download('tambola-tickets.csv', Tambola.ticketsToCSV(state.tickets),
      $('generator-status'));
  });
  $('print-tickets-btn').addEventListener('click', function () {
    if (!state.tickets.length) { generateTickets(); }
    printSection('print-generator');
  });

  /* ---------- Strip set ---------- */

  function generateStrip() {
    state.strip = Tambola.generateStrip();
    renderTickets($('strip-output'), state.strip, 'Strip ticket');
    $('strip-status').textContent =
      'Strip set ready — 6 tickets covering every number 1–90 exactly once.';
  }

  $('strip-btn').addEventListener('click', generateStrip);
  $('copy-strip-btn').addEventListener('click', function () {
    if (!state.strip.length) { generateStrip(); }
    copyText(Tambola.ticketsToText(state.strip), $('strip-status'),
      'Strip set copied as text.');
  });
  $('download-strip-btn').addEventListener('click', function () {
    if (!state.strip.length) { generateStrip(); }
    download('tambola-strip-set.csv', Tambola.ticketsToCSV(state.strip),
      $('strip-status'));
  });
  $('print-strip-btn').addEventListener('click', function () {
    if (!state.strip.length) { generateStrip(); }
    printSection('print-strip');
  });

  /* ---------- Booking allocation ---------- */

  var SAMPLE_BOOKINGS = [
    'Player 1, 4',
    'Player 2, 3',
    'Player 3, 5',
    'Player 4, 6',
    'Player 5, 3',
    'Player 6, 4'
  ].join('\n');

  function readOfferRules() {
    var mins = document.querySelectorAll('.offer-min');
    var frees = document.querySelectorAll('.offer-free');
    var rules = [];
    for (var i = 0; i < mins.length; i++) {
      var min = Number(mins[i].value);
      var free = Number(frees[i].value);
      if (!Number.isInteger(min) || min < 1 ||
          !Number.isInteger(free) || free < 0) {
        return null;
      }
      rules.push({ minBooked: min, free: free });
    }
    return rules;
  }

  function allocationMessageList(items, className) {
    if (!items.length) return null;
    var list = document.createElement('ul');
    list.className = className;
    items.forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = typeof item === 'string' ? item : item.message;
      list.appendChild(li);
    });
    return list;
  }

  function renderAllocation(result) {
    var summary = $('allocation-summary');
    var output = $('allocation-output');
    summary.innerHTML = '';
    output.innerHTML = '';

    var table = document.createElement('table');
    table.className = 'summary-table';
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    ['Player', 'Booked', 'Free', 'Total', 'Ticket numbers'].forEach(function (h) {
      var th = document.createElement('th');
      th.textContent = h;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    result.players.forEach(function (player) {
      var tr = document.createElement('tr');
      [player.name, player.booked, player.free, player.total,
       player.tickets.map(function (t) { return t.label; }).join(', ')
      ].forEach(function (value) {
        var td = document.createElement('td');
        td.textContent = value;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    var tfoot = document.createElement('tfoot');
    var footRow = document.createElement('tr');
    ['Total (' + result.totals.players + ' players)',
     result.totals.booked, result.totals.free, result.totals.total,
     result.totals.total + ' tickets'
    ].forEach(function (value) {
      var td = document.createElement('td');
      td.textContent = value;
      footRow.appendChild(td);
    });
    tfoot.appendChild(footRow);
    table.appendChild(tfoot);
    summary.appendChild(table);

    result.players.forEach(function (player) {
      var group = document.createElement('div');
      group.className = 'player-group';

      var head = document.createElement('div');
      head.className = 'player-head';
      var title = document.createElement('h3');
      title.textContent = player.name + ' — ' + player.total +
        (player.total === 1 ? ' ticket' : ' tickets') +
        ' (booked ' + player.booked +
        (player.free ? ' + ' + player.free + ' free' : '') + ')';
      head.appendChild(title);

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-small';
      copyBtn.textContent = 'Copy for WhatsApp';
      copyBtn.addEventListener('click', function () {
        copyText(TambolaAllocation.playerToWhatsAppText(player),
          $('allocation-status'),
          player.name + "'s tickets copied — paste them in WhatsApp.");
      });
      head.appendChild(copyBtn);
      group.appendChild(head);

      var grid = document.createElement('div');
      grid.className = 'tickets-grid';
      player.tickets.forEach(function (ticket) {
        grid.appendChild(ticketElement(ticket.grid, ticket.label, player.name));
      });
      group.appendChild(grid);
      output.appendChild(group);
    });
  }

  // Returns true when an allocation was produced.
  function allocate() {
    var status = $('allocation-status');
    var messages = $('allocation-messages');
    messages.innerHTML = '';

    var rules = readOfferRules();
    if (rules === null) {
      status.textContent = 'Please check the offer rows: "book" must be a ' +
        'whole number of 1 or more, and "free" 0 or more.';
      return false;
    }

    var parsed = TambolaAllocation.parseBookings($('bookings-input').value);
    var warnings = allocationMessageList(parsed.warnings, 'message-list message-warn');
    if (warnings) messages.appendChild(warnings);

    if (parsed.errors.length) {
      messages.appendChild(
        allocationMessageList(parsed.errors, 'message-list message-error'));
      status.textContent = 'Please fix the booking lines above, then allocate again.';
      return false;
    }
    if (!parsed.bookings.length) {
      status.textContent = 'Add at least one booking, e.g. "Player 1, 4" — ' +
        'or tap "Fill sample bookings" to try it.';
      return false;
    }

    var result;
    try {
      result = TambolaAllocation.allocateTickets(parsed.bookings, {
        rules: rules,
        offersEnabled: $('offers-enabled').checked
      });
    } catch (e) {
      status.textContent = e.message;
      return false;
    }

    state.allocation = result;
    var notes = allocationMessageList(result.notes, 'message-list message-warn');
    if (notes) messages.appendChild(notes);
    renderAllocation(result);
    status.textContent = 'Allocated ' + result.totals.total + ' tickets to ' +
      result.totals.players + ' players (' + result.totals.booked +
      ' booked + ' + result.totals.free + ' free). ' +
      'Allocate again for a fresh shuffle.';
    return true;
  }

  function ensureAllocation() {
    return state.allocation !== null || allocate();
  }

  $('allocate-btn').addEventListener('click', allocate);
  $('bookings-sample-btn').addEventListener('click', function () {
    $('bookings-input').value = SAMPLE_BOOKINGS;
    allocate();
  });
  $('offers-enabled').addEventListener('change', function () {
    $('offer-rows').classList.toggle('offers-off', !$('offers-enabled').checked);
  });
  $('copy-allocation-btn').addEventListener('click', function () {
    if (!ensureAllocation()) return;
    copyText(TambolaAllocation.allocationToWhatsAppText(state.allocation),
      $('allocation-status'),
      'All players\' tickets copied as WhatsApp-ready text.');
  });
  $('download-allocation-btn').addEventListener('click', function () {
    if (!ensureAllocation()) return;
    download('tambola-allocation.csv',
      TambolaAllocation.allocationToCSV(state.allocation),
      $('allocation-status'));
  });
  $('print-allocation-btn').addEventListener('click', function () {
    if (!ensureAllocation()) return;
    printSection('print-allocation');
  });

  /* ---------- Validator ---------- */

  var EXAMPLE = '3,,22,,45,,63,,84\n,14,,36,,55,,74,88\n7,18,,39,49,,,79,';

  function validate() {
    var result = Tambola.validateTicketText($('validator-input').value);
    var box = $('validator-result');
    box.innerHTML = '';

    var panel = document.createElement('div');
    panel.className = 'result ' + (result.valid ? 'result-ok' : 'result-bad');

    var heading = document.createElement('h3');
    heading.textContent = result.valid
      ? '✓ Valid ticket — this ticket follows all the rules.'
      : '✗ Not a valid ticket — here is what is wrong:';
    panel.appendChild(heading);

    if (!result.valid) {
      var list = document.createElement('ul');
      result.errors.forEach(function (error) {
        var li = document.createElement('li');
        li.textContent = error;
        list.appendChild(li);
      });
      panel.appendChild(list);
    }

    // Show the parsed grid when it is a full 3x9, so the host can
    // see exactly how the pasted ticket was read.
    var grid = result.grid;
    var isFullGrid = Array.isArray(grid) && grid.length === 3 &&
      grid.every(function (row) { return Array.isArray(row) && row.length === 9; });
    if (isFullGrid) {
      panel.appendChild(ticketElement(grid, 'Your ticket', 'as pasted'));
    }

    box.appendChild(panel);
  }

  $('validate-btn').addEventListener('click', validate);
  $('validator-example-btn').addEventListener('click', function () {
    $('validator-input').value = EXAMPLE;
    validate();
  });

  /* ---------- Caller board ---------- */

  var board = $('caller-board');
  var boardButtons = {};

  for (var n = 1; n <= 90; n++) {
    (function (num) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = num;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'Number ' + num);
      btn.addEventListener('click', function () { toggleNumber(num); });
      board.appendChild(btn);
      boardButtons[num] = btn;
    })(n);
  }

  function renderCaller() {
    var last = state.called.length ? state.called[state.called.length - 1] : null;
    for (var num = 1; num <= 90; num++) {
      var btn = boardButtons[num];
      var isCalled = state.called.indexOf(num) !== -1;
      btn.classList.toggle('called', isCalled);
      btn.classList.toggle('last', num === last);
      btn.setAttribute('aria-pressed', isCalled ? 'true' : 'false');
    }
    $('last-called').textContent = last === null ? '–' : last;
    $('called-count').textContent = state.called.length + ' / 90';
    $('called-history').textContent = state.called.length
      ? state.called.join(', ')
      : 'none yet';
    $('undo-btn').disabled = state.called.length === 0;
    $('draw-btn').disabled = state.called.length >= 90;
  }

  function toggleNumber(num) {
    var idx = state.called.indexOf(num);
    if (idx === -1) {
      state.called.push(num);
    } else {
      state.called.splice(idx, 1);
    }
    renderCaller();
  }

  $('draw-btn').addEventListener('click', function () {
    var remaining = [];
    for (var num = 1; num <= 90; num++) {
      if (state.called.indexOf(num) === -1) remaining.push(num);
    }
    if (!remaining.length) return;
    var pick = remaining[Math.floor(Math.random() * remaining.length)];
    state.called.push(pick);
    renderCaller();
  });

  $('undo-btn').addEventListener('click', function () {
    state.called.pop();
    renderCaller();
  });

  $('reset-caller-btn').addEventListener('click', function () {
    if (state.called.length &&
        !window.confirm('Reset the caller board? All called numbers will be cleared.')) {
      return;
    }
    state.called = [];
    renderCaller();
  });

  /* ---------- Winner checker ---------- */

  var WINNER_EXAMPLE_CALLED = '3, 22, 45, 63, 84, 14, 36';

  function checkWinner() {
    var status = $('winner-status');
    var box = $('winner-result');
    box.innerHTML = '';

    var ticket = Tambola.validateTicketText($('winner-ticket-input').value);
    var called = TambolaWinners.parseCalledNumbers($('called-input').value);

    var errors = [];
    if (!ticket.valid) {
      errors = errors.concat(ticket.errors.map(function (e) {
        return 'Ticket: ' + e;
      }));
    }
    errors = errors.concat(called.errors);

    if (errors.length) {
      var panel = document.createElement('div');
      panel.className = 'result result-bad';
      var heading = document.createElement('h3');
      heading.textContent = '✗ Please fix this first:';
      panel.appendChild(heading);
      var list = document.createElement('ul');
      errors.forEach(function (error) {
        var li = document.createElement('li');
        li.textContent = error;
        list.appendChild(li);
      });
      panel.appendChild(list);
      box.appendChild(panel);
      status.textContent = '';
      return false;
    }

    var result = TambolaWinners.checkTicket(ticket.grid, called.numbers);
    var matched = {};
    result.matched.forEach(function (n) { matched[n] = true; });

    var summary = document.createElement('p');
    summary.className = 'winner-summary';
    summary.textContent = result.matchedCount + ' / ' + result.totalNumbers +
      ' numbers matched' +
      (called.numbers.length
        ? ' (' + called.numbers.length + ' numbers called).'
        : ' — no called numbers entered yet.');
    box.appendChild(summary);

    var layout = document.createElement('div');
    layout.className = 'winner-result-grid';
    layout.appendChild(ticketElement(ticket.grid, 'Ticket',
      result.matchedCount + ' matched', matched));

    var patterns = document.createElement('ul');
    patterns.className = 'pattern-list';
    result.patterns.forEach(function (pattern) {
      var li = document.createElement('li');
      if (pattern.done) li.className = 'pattern-done';
      var name = document.createElement('span');
      name.className = 'pattern-name';
      name.textContent = pattern.name + ': ';
      li.appendChild(name);
      var detail;
      if (pattern.done) {
        detail = 'Done ✅';
      } else if (pattern.id === 'quick5') {
        detail = 'needs ' + pattern.remainingCount + ' more match' +
          (pattern.remainingCount === 1 ? '' : 'es') +
          ' (any of: ' + pattern.remaining.join(', ') + ')';
      } else {
        detail = 'needs ' + pattern.remainingCount + ' more: ' +
          pattern.remaining.join(', ');
      }
      li.appendChild(document.createTextNode(detail));
      patterns.appendChild(li);
    });
    layout.appendChild(patterns);
    box.appendChild(layout);

    var doneNames = result.patterns
      .filter(function (pattern) { return pattern.done; })
      .map(function (pattern) { return pattern.name; });
    status.textContent = doneNames.length
      ? 'Complete: ' + doneNames.join(', ') + '.'
      : 'No pattern complete yet.';
    return true;
  }

  $('check-winner-btn').addEventListener('click', checkWinner);
  $('winner-example-btn').addEventListener('click', function () {
    $('winner-ticket-input').value = EXAMPLE;
    $('called-input').value = WINNER_EXAMPLE_CALLED;
    checkWinner();
  });
  $('use-caller-btn').addEventListener('click', function () {
    if (!state.called.length) {
      $('winner-status').textContent =
        'The caller board is empty — call some numbers there first, ' +
        'or type the called numbers here.';
      return;
    }
    $('called-input').value = state.called.join(', ');
    if ($('winner-ticket-input').value.trim()) {
      checkWinner();
    } else {
      $('winner-status').textContent = state.called.length +
        ' called numbers imported from the caller board. ' +
        'Now paste a ticket and tap Check ticket.';
    }
  });
  $('clear-called-btn').addEventListener('click', function () {
    $('called-input').value = '';
    $('winner-status').textContent = 'Called numbers cleared.';
    if ($('winner-ticket-input').value.trim()) checkWinner();
  });

  /* ---------- Dividend calculator ---------- */

  var PRESET_HINTS = {
    daily: 'Daily game preset: Quick 5 to Aprilfool pay ₹40 to EACH ' +
      'winning ticket (no division); House 1/2/3 pay ₹100 divided ' +
      'equally among winning tickets; Lucky Draw ₹20 divided.',
    bumper: 'Bumper game preset: Quick 5 to Aprilfool pay ₹100 divided ' +
      'equally among winning tickets; House 1 ₹200, House 2 ₹250, ' +
      'House 3 ₹300 divided; Lucky Draw ₹50 divided.'
  };

  var SAMPLE_WINNERS = {
    'Quick 5': 'Player 2, Player 4',
    'Corners': 'Player 1',
    'Topline': 'Player 3',
    'Middleline': 'Player 2',
    'Bottomline': 'Player 5, Player 5',
    'Breakfast': 'Player 6',
    'House 1': 'Player 1, Player 3',
    'House 2': 'Player 4',
    'Lucky Draw': 'Player 6'
  };

  var dividendRowEls = [];

  function buildDividendRows() {
    var container = $('dividend-rows');
    container.innerHTML = '';
    dividendRowEls = TambolaWinners.DIVIDEND_NAMES.map(function (name) {
      var row = document.createElement('div');
      row.className = 'dividend-row';

      var label = document.createElement('span');
      label.className = 'dividend-name';
      label.textContent = name;
      row.appendChild(label);

      var amount = document.createElement('input');
      amount.type = 'number';
      amount.className = 'dividend-amount';
      amount.min = '0';
      amount.step = '1';
      amount.inputMode = 'numeric';
      amount.setAttribute('aria-label', name + ' amount in rupees');
      row.appendChild(amount);

      var mode = document.createElement('select');
      mode.className = 'dividend-mode';
      mode.setAttribute('aria-label', name + ' payout mode');
      var divideOpt = document.createElement('option');
      divideOpt.value = 'divide';
      divideOpt.textContent = 'Divide equally';
      var eachOpt = document.createElement('option');
      eachOpt.value = 'each';
      eachOpt.textContent = 'Full amount each';
      mode.appendChild(divideOpt);
      mode.appendChild(eachOpt);
      row.appendChild(mode);

      var winners = document.createElement('input');
      winners.type = 'text';
      winners.className = 'dividend-winners';
      winners.placeholder = 'Winner names, comma separated';
      winners.setAttribute('aria-label', name + ' winners');
      row.appendChild(winners);

      var notKeptLabel = document.createElement('label');
      notKeptLabel.className = 'dividend-notkept';
      var notKept = document.createElement('input');
      notKept.type = 'checkbox';
      notKept.setAttribute('aria-label', name + ' not kept');
      notKept.addEventListener('change', function () {
        row.classList.toggle('row-not-kept', notKept.checked);
      });
      notKeptLabel.appendChild(notKept);
      notKeptLabel.appendChild(document.createTextNode('Not kept'));
      row.appendChild(notKeptLabel);

      container.appendChild(row);
      return {
        name: name, row: row, amount: amount, mode: mode,
        winners: winners, notKept: notKept
      };
    });
  }

  // Presets set amounts + modes only; winner names stay untouched.
  function applyDividendPreset(presetId) {
    var preset = TambolaWinners.PRESETS[presetId] ||
      TambolaWinners.PRESETS.daily;
    preset.dividends.forEach(function (dividend, i) {
      dividendRowEls[i].amount.value = dividend.amount;
      dividendRowEls[i].mode.value = dividend.divide ? 'divide' : 'each';
    });
    $('dividend-preset-hint').textContent = PRESET_HINTS[preset.id];
  }

  function readDividendRows() {
    return dividendRowEls.map(function (els) {
      return {
        name: els.name,
        amount: els.amount.value === '' ? NaN : Number(els.amount.value),
        divide: els.mode.value === 'divide',
        winners: els.winners.value,
        notKept: els.notKept.checked
      };
    });
  }

  function amountCell(value) {
    var td = document.createElement('td');
    td.className = 'amount-cell';
    td.textContent = value;
    return td;
  }

  function renderDividends(result) {
    var box = $('dividend-result');
    box.innerHTML = '';

    if (!result.totals.length) {
      var empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'No winners entered yet — type winner names ' +
        'against the dividends above (or tap Fill sample winners), ' +
        'then Calculate.';
      box.appendChild(empty);
      return;
    }

    var totalsTitle = document.createElement('h3');
    totalsTitle.textContent = 'Per-person totals';
    box.appendChild(totalsTitle);

    var table = document.createElement('table');
    table.className = 'summary-table';
    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    ['#', 'Player', 'Winning tickets'].forEach(function (h) {
      var th = document.createElement('th');
      th.textContent = h;
      headRow.appendChild(th);
    });
    var totalTh = document.createElement('th');
    totalTh.className = 'amount-cell';
    totalTh.textContent = 'Total';
    headRow.appendChild(totalTh);
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    result.totals.forEach(function (person, i) {
      var tr = document.createElement('tr');
      var isTop = result.topWinners.some(function (t) {
        return t.name === person.name && t.total === person.total;
      });
      if (isTop) tr.className = 'top-winner';
      [String(i + 1), person.name + (isTop ? ' ⭐' : ''),
       String(person.winningTickets)].forEach(function (value) {
        var td = document.createElement('td');
        td.textContent = value;
        tr.appendChild(td);
      });
      tr.appendChild(amountCell(TambolaWinners.formatRupees(person.total)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    var tfoot = document.createElement('tfoot');
    var footRow = document.createElement('tr');
    var footLabel = document.createElement('td');
    footLabel.colSpan = 3;
    footLabel.textContent = 'Grand total';
    footRow.appendChild(footLabel);
    footRow.appendChild(amountCell(
      TambolaWinners.formatRupees(result.grandTotal)));
    tfoot.appendChild(footRow);
    table.appendChild(tfoot);
    box.appendChild(table);

    var breakdownTitle = document.createElement('h3');
    breakdownTitle.textContent = 'Dividend breakdown';
    box.appendChild(breakdownTitle);

    var breakdown = document.createElement('table');
    breakdown.className = 'summary-table dividend-breakdown';
    var bHead = document.createElement('thead');
    var bHeadRow = document.createElement('tr');
    ['Dividend', 'Winners'].forEach(function (h) {
      var th = document.createElement('th');
      th.textContent = h;
      bHeadRow.appendChild(th);
    });
    var paidTh = document.createElement('th');
    paidTh.className = 'amount-cell';
    paidTh.textContent = 'Paid out';
    bHeadRow.appendChild(paidTh);
    bHead.appendChild(bHeadRow);
    breakdown.appendChild(bHead);

    var bBody = document.createElement('tbody');
    result.dividends.forEach(function (dividend) {
      var tr = document.createElement('tr');
      var nameTd = document.createElement('td');
      nameTd.textContent = dividend.name + ' (' +
        TambolaWinners.formatRupees(dividend.amount) +
        (dividend.divide ? ' divided' : ' each') + ')';
      tr.appendChild(nameTd);
      var winnersTd = document.createElement('td');
      if (dividend.notKept) {
        winnersTd.textContent = 'Not kept';
      } else if (!dividend.winners.length) {
        winnersTd.textContent = 'No winners';
      } else {
        winnersTd.textContent = dividend.winners.map(function (winner) {
          return winner.name + ' ' +
            TambolaWinners.formatRupees(winner.share);
        }).join(', ');
      }
      tr.appendChild(winnersTd);
      tr.appendChild(amountCell(
        TambolaWinners.formatRupees(dividend.total)));
      bBody.appendChild(tr);
    });
    breakdown.appendChild(bBody);
    box.appendChild(breakdown);
  }

  // Returns true when a result was calculated.
  function calculateDividends() {
    var status = $('dividend-status');
    var result;
    try {
      result = TambolaWinners.calculateDividends(readDividendRows());
    } catch (e) {
      status.textContent = e.message;
      return false;
    }
    state.dividends = result;
    renderDividends(result);
    if (result.totals.length) {
      var top = result.topWinners.map(function (t) { return t.name; })
        .join(', ');
      status.textContent = 'Grand total ' +
        TambolaWinners.formatRupees(result.grandTotal) + ' across ' +
        result.totals.length + ' winner' +
        (result.totals.length === 1 ? '' : 's') + '. Top winner: ' +
        top + ' (' +
        TambolaWinners.formatRupees(result.topWinner.total) + ').';
    } else {
      status.textContent = '';
    }
    return true;
  }

  function ensureDividends() {
    return calculateDividends();
  }

  buildDividendRows();
  applyDividendPreset($('dividend-preset').value);

  $('dividend-preset').addEventListener('change', function () {
    applyDividendPreset($('dividend-preset').value);
    state.dividends = null;
    $('dividend-status').textContent =
      'Preset applied — amounts and modes updated, winner names kept.';
  });
  $('dividend-sample-btn').addEventListener('click', function () {
    dividendRowEls.forEach(function (els) {
      els.winners.value = SAMPLE_WINNERS[els.name] || '';
      els.notKept.checked = false;
      els.row.classList.remove('row-not-kept');
    });
    calculateDividends();
  });
  $('dividend-clear-btn').addEventListener('click', function () {
    dividendRowEls.forEach(function (els) {
      els.winners.value = '';
      els.notKept.checked = false;
      els.row.classList.remove('row-not-kept');
    });
    state.dividends = null;
    $('dividend-result').innerHTML = '';
    $('dividend-status').textContent = 'Winners cleared.';
  });
  $('calculate-dividends-btn').addEventListener('click', calculateDividends);
  $('copy-dividends-btn').addEventListener('click', function () {
    if (!ensureDividends()) return;
    copyText(TambolaWinners.dividendsToWhatsAppText(state.dividends),
      $('dividend-status'),
      'Result copied as WhatsApp-ready text.');
  });
  $('download-dividends-btn').addEventListener('click', function () {
    if (!ensureDividends()) return;
    download('tambola-dividends.csv',
      TambolaWinners.dividendsToCSV(state.dividends),
      $('dividend-status'));
  });

  /* ---------- Initial state: show something useful immediately ---------- */

  generateTickets();
  generateStrip();
  renderCaller();
})();
