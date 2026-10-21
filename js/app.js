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
  const panel = $('panel');
  const tabButtons = panel.querySelectorAll('[data-tab]');
  const historyList = $('history-list');
  const historyEmpty = $('history-empty');
  const historyCount = $('history-count');
  const historyBadge = $('history-badge');
  const scrim = $('scrim');
  const angleButtons = document.querySelectorAll('[data-angle]');
  const settings = $('settings');
  const settingsToggle = $('settings-toggle');
  const fontTextSelect = $('font-text');
  const fontNumSelect = $('font-num');
  const notesText = $('notes-text');
  const canvasWrap = $('canvas-wrap');
  const canvas = $('notes-canvas');
  const ctx = canvas.getContext('2d');
  const drawTools = $('draw-tools');
  const notesModeButtons = document.querySelectorAll('[data-notes-mode]');
  const toolButtons = document.querySelectorAll('[data-tool]');

  const state = {
    angleMode: load('angleMode', 'rad'),
    ans: 0,
    history: load('history', []),
    tab: load('panelTab', 'history'),
    fontText: load('fontText', 'inter'),
    fontNum: load('fontNum', 'inter'),
    notesMode: load('notesMode', 'type'),
    tool: 'pen',
    strokes: load('notesStrokes', []),   // [{ tool: 'pen' | 'erase', pts: [[x, y], ...] }]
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
      renderHistory();
      showResult(value, 'final');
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

  function renderHistory() {
    const items = state.history.map((item) => {
      const li = document.createElement('li');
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
        closePanel();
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

  // ---------- Side panel (tabs; a bottom sheet on mobile) ----------

  function showTab(tab) {
    state.tab = tab;
    save('panelTab', tab);
    tabButtons.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $('pane-history').hidden = tab !== 'history';
    $('pane-notes').hidden = tab !== 'notes';
  }

  function openPanel(tab) {
    showTab(tab);
    panel.classList.add('open');
    scrim.hidden = false;
  }

  function closePanel() {
    panel.classList.remove('open');
    scrim.hidden = true;
  }

  // ---------- Notepad ----------

  function renderNotesMode() {
    const draw = state.notesMode === 'draw';
    notesModeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.notesMode === state.notesMode)));
    notesText.hidden = draw;
    canvasWrap.hidden = !draw;
    drawTools.hidden = !draw;
  }

  function renderTool() {
    toolButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === state.tool)));
  }

  // Strokes are stored as points (CSS pixels) and replayed, so the drawing
  // survives resizes and re-inks itself in the current theme's colour.
  function resizeCanvas() {
    const { width, height } = canvasWrap.getBoundingClientRect();
    if (!width || !height) return;   // hidden
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawCanvas();
  }

  function applyStroke(stroke) {
    const erase = stroke.tool === 'erase';
    ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    ctx.lineWidth = erase ? 18 : 2.25;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(canvas).color;
  }

  function drawSegment(stroke, from, to) {
    applyStroke(stroke);
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(to[0], to[1]);
    ctx.stroke();
  }

  function redrawCanvas() {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    for (const stroke of state.strokes) {
      applyStroke(stroke);
      ctx.beginPath();
      ctx.moveTo(stroke.pts[0][0], stroke.pts[0][1]);
      for (const [x, y] of stroke.pts) ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * 10) / 10, Math.round((e.clientY - r.top) * 10) / 10];
  }

  let currentStroke = null;

  function startStroke(e) {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const p = canvasPoint(e);
    currentStroke = { tool: state.tool, pts: [p] };
    state.strokes.push(currentStroke);
    drawSegment(currentStroke, p, p);
  }

  function extendStroke(e) {
    if (!currentStroke) return;
    const p = canvasPoint(e);
    const prev = currentStroke.pts[currentStroke.pts.length - 1];
    currentStroke.pts.push(p);
    drawSegment(currentStroke, prev, p);
  }

  function endStroke() {
    if (!currentStroke) return;
    currentStroke = null;
    save('notesStrokes', state.strokes);
  }

  function clearNotes() {
    const draw = state.notesMode === 'draw';
    const empty = draw ? state.strokes.length === 0 : notesText.value === '';
    if (empty || !confirm(draw ? 'Clear the drawing?' : 'Clear your notes?')) return;
    if (draw) {
      state.strokes = [];
      save('notesStrokes', state.strokes);
      redrawCanvas();
    } else {
      notesText.value = '';
      save('notesText', '');
    }
  }

  // ---------- Settings ----------

  function renderAngleMode() {
    angleButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.angle === state.angleMode)));
  }

  function currentTheme() {
    return document.documentElement.dataset.theme ||
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  // Fonts are applied via data attributes on <html>; the CSS maps them to families.
  function applyFonts() {
    for (const [select, key, fallback] of [[fontTextSelect, 'fontText', 'inter'], [fontNumSelect, 'fontNum', 'inter']]) {
      if (![...select.options].some((o) => o.value === state[key])) state[key] = fallback;
      select.value = state[key];
      document.documentElement.dataset[key] = state[key];
    }
  }

  function toggleSettings(open = settings.hidden) {
    settings.hidden = !open;
    settingsToggle.setAttribute('aria-expanded', String(open));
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
    redrawCanvas();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawCanvas);

  settingsToggle.addEventListener('click', () => toggleSettings());
  document.addEventListener('click', (e) => {
    if (!settings.hidden && !e.target.closest('.settings-wrap')) toggleSettings(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !settings.hidden) { toggleSettings(false); settingsToggle.focus(); }
  });

  fontTextSelect.addEventListener('change', () => {
    state.fontText = fontTextSelect.value;
    save('fontText', state.fontText);
    applyFonts();
  });
  fontNumSelect.addEventListener('change', () => {
    state.fontNum = fontNumSelect.value;
    save('fontNum', state.fontNum);
    applyFonts();
  });

  $('clear-history').addEventListener('click', () => {
    state.history = [];
    save('history', state.history);
    renderHistory();
  });

  tabButtons.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  $('history-toggle').addEventListener('click', () => openPanel('history'));
  $('notes-toggle').addEventListener('click', () => openPanel('notes'));
  $('panel-close').addEventListener('click', closePanel);
  scrim.addEventListener('click', closePanel);

  notesText.addEventListener('input', () => save('notesText', notesText.value));
  notesModeButtons.forEach((b) => b.addEventListener('click', () => {
    state.notesMode = b.dataset.notesMode;
    save('notesMode', state.notesMode);
    renderNotesMode();
  }));
  toolButtons.forEach((b) => b.addEventListener('click', () => {
    state.tool = b.dataset.tool;
    renderTool();
  }));
  $('undo-stroke').addEventListener('click', () => {
    if (!state.strokes.length) return;
    state.strokes.pop();
    save('notesStrokes', state.strokes);
    redrawCanvas();
  });
  $('clear-notes').addEventListener('click', clearNotes);

  canvas.addEventListener('pointerdown', startStroke);
  canvas.addEventListener('pointermove', extendStroke);
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  // Fires when the canvas is first shown and on every resize.
  new ResizeObserver(resizeCanvas).observe(canvasWrap);

  // ---------- Init ----------

  if (katex) {
    keypad.querySelectorAll('[data-tex]').forEach((btn) => {
      katex.render(btn.dataset.tex, btn, { throwOnError: false });
    });
  } else {
    document.documentElement.classList.add('no-katex');
  }

  notesText.value = load('notesText', '');
  applyFonts();
  renderAngleMode();
  renderHistory();
  showTab(state.tab === 'notes' ? 'notes' : 'history');
  renderNotesMode();
  renderTool();
  update();
  input.focus();
})();
