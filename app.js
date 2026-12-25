/*
 * Tambola Toolkit — web app wiring.
 * All ticket logic lives in src/tambola.js (global `Tambola`);
 * this file only connects it to the page. No data leaves the browser.
 */
(function () {
  'use strict';

  var state = {
    tickets: [],
    strip: [],
    called: [] // numbers in the order they were called
  };

  function $(id) { return document.getElementById(id); }

  /* ---------- Ticket rendering ---------- */

  function ticketElement(grid, title, subtitle) {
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

  /* ---------- Initial state: show something useful immediately ---------- */

  generateTickets();
  generateStrip();
  renderCaller();
})();
