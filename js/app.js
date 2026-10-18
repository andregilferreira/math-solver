// UI wiring for the calculator. All math lives in parser.js (MathEngine);
// KaTeX (loaded from a CDN) typesets expressions, with a plain-text fallback.

(function () {
  'use strict';

  const { calculate, formatNumber, parse, toLatex, numberToLatex } = window.MathEngine;
  const katex = window.katex;

  const $ = (id) => document.getElementById(id);
  const input = $('expression');
  const pretty = $('pretty');
  const resultEl = $('result');
  const keypad = $('keypad');
  const historyPanel = $('history');
  const historyList = $('history-list');
  const historyEmpty = $('history-empty');
  const historyCount = $('history-count');
  const historyBadge = $('history-badge');
  const scrim = $('scrim');
  const angleButtons = document.querySelectorAll('[data-angle]');

  const state = {
    angleMode: load('angleMode', 'rad'),
    ans: 0,
    history: load('history', []),
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem('mathsolver.' + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try { localStorage.setItem('mathsolver.' + key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }

  // ---------- Typesetting ----------

  function renderTex(el, tex, fallbackText) {
    if (katex) {
      katex.render(tex, el, { throwOnError: false, displayMode: false });
    } else {
      el.textContent = fallbackText;
    }
  }

  const SLOT = 'zzslot';

  // Typeset a possibly unfinished expression: auto-close brackets and show a
  // placeholder box where an operand is still missing ("2+" -> 2 + □).
  function expressionToLatex(expr) {
    const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
    const closers = ')'.repeat(Math.max(0, open));
    for (const attempt of [expr + closers, expr + ' ' + SLOT + closers]) {
      try {
        return toLatex(parse(attempt)).replace(`\\mathrm{${SLOT}}`, '\\square');
      } catch { /* try the next repair */ }
    }
    return null;
  }

  function renderPretty() {
    const expr = input.value.trim();
    if (!expr) {
      pretty.classList.remove('stale');
      pretty.innerHTML = '<span class="pretty-empty">0</span>';
      return;
    }
    const tex = expressionToLatex(expr);
    if (tex === null) {
      pretty.classList.add('stale');   // keep the last good render, dimmed
      return;
    }
    pretty.classList.remove('stale');
    renderTex(pretty, tex, expr);
    pretty.scrollLeft = pretty.scrollWidth;
  }

  // ---------- Calculation ----------

  function compute(expression) {
    return calculate(expression, { angleMode: state.angleMode, variables: { ans: state.ans } });
  }

  function showResult(value, mode) {
    resultEl.className = 'result ' + mode;
    resultEl.replaceChildren();
    const eq = document.createElement('span');
    eq.className = 'eq';
    eq.textContent = '=';
    const num = document.createElement('span');
    num.className = 'num';
    renderTex(num, numberToLatex(value), formatNumber(value));
    resultEl.append(eq, num);
  }

  // Live preview while typing; errors stay quiet until "=" is pressed.
  function update() {
    renderPretty();
    const expr = input.value.trim();
    if (!expr) { resultEl.className = 'result'; resultEl.replaceChildren(); return; }
    try {
      showResult(compute(expr), 'preview');
    } catch {
      resultEl.className = 'result';
      resultEl.replaceChildren();
    }
  }

  function equals() {
    const expr = input.value.trim();
    if (!expr) return;
    try {
      const value = compute(expr);
      state.ans = value;
      state.history.unshift({ expr, result: formatNumber(value), value });
      state.history = state.history.slice(0, 100);
      save('history', state.history);
      renderHistory(true);
      showResult(value, 'final');
      // Restart the pop animation even if the class was already present.
      void resultEl.offsetWidth;
      resultEl.classList.add('pop');
    } catch (err) {
      resultEl.className = 'result error';
      resultEl.textContent = err.message;
    }
  }

  // ---------- Editing ----------

  function insertAtCursor(text) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    const cursor = start + text.length;
    input.setSelectionRange(cursor, cursor);
    input.focus();
    update();
  }

  function backspace() {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    if (start !== end) {
      input.value = input.value.slice(0, start) + input.value.slice(end);
      input.setSelectionRange(start, start);
    } else if (start > 0) {
      input.value = input.value.slice(0, start - 1) + input.value.slice(start);
      input.setSelectionRange(start - 1, start - 1);
    }
    input.focus();
    update();
  }

  function clearAll() {
    input.value = '';
    update();
    input.focus();
  }

  // ---------- History ----------

  function renderHistory(animateFirst = false) {
    const items = state.history.map((item, index) => {
      const li = document.createElement('li');
      if (animateFirst && index === 0) li.className = 'enter';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = 'Reuse this expression';

      const exprEl = document.createElement('span');
      exprEl.className = 'h-expr';
      renderTex(exprEl, expressionToLatex(item.expr) ?? item.expr, item.expr);

      const resultEl = document.createElement('span');
      resultEl.className = 'h-result';
      const value = typeof item.value === 'number' ? item.value : parseFloat(item.result);
      renderTex(resultEl, '= ' + (Number.isFinite(value) ? numberToLatex(value) : item.result), '= ' + item.result);

      btn.append(exprEl, resultEl);
      btn.addEventListener('click', () => {
        input.value = item.expr;
        closeHistory();
        input.focus();
        update();
      });
      li.append(btn);
      return li;
    });
    historyList.replaceChildren(...items);

    const n = state.history.length;
    historyEmpty.hidden = n > 0;
    historyCount.textContent = n ? n : '';
    historyBadge.hidden = n === 0;
    historyBadge.textContent = n > 99 ? '99+' : n;
  }

  // Mobile: history is a bottom sheet.
  function openHistory() {
    historyPanel.classList.add('open');
    scrim.hidden = false;
  }

  function closeHistory() {
    historyPanel.classList.remove('open');
    scrim.hidden = true;
  }

  // ---------- Settings ----------

  function renderAngleMode() {
    angleButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.angle === state.angleMode)));
  }

  function currentTheme() {
    return document.documentElement.dataset.theme ||
      (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  }

  // ---------- Events ----------

  keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.insert) insertAtCursor(btn.dataset.insert);
    else if (btn.dataset.action === 'equals') equals();
    else if (btn.dataset.action === 'clear') clearAll();
    else if (btn.dataset.action === 'backspace') backspace();
  });

  input.addEventListener('input', update);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); equals(); }
    else if (e.key === 'Escape') { e.preventDefault(); clearAll(); }
  });

  angleButtons.forEach((b) => b.addEventListener('click', () => {
    state.angleMode = b.dataset.angle;
    save('angleMode', state.angleMode);
    renderAngleMode();
    update();
    input.focus();
  }));

  $('theme-toggle').addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    save('theme', next);
  });

  $('clear-history').addEventListener('click', () => {
    state.history = [];
    save('history', state.history);
    renderHistory();
  });

  $('history-toggle').addEventListener('click', openHistory);
  $('history-close').addEventListener('click', closeHistory);
  scrim.addEventListener('click', closeHistory);

  // ---------- Init ----------

  if (katex) {
    keypad.querySelectorAll('[data-tex]').forEach((btn) => {
      katex.render(btn.dataset.tex, btn, { throwOnError: false });
    });
  } else {
    document.documentElement.classList.add('no-katex');
  }

  renderAngleMode();
  renderHistory();
  update();
  input.focus();
})();
