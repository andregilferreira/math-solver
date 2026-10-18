// Math expression engine: tokenize -> parse into an AST -> evaluate.
// The AST is kept separate from evaluation so later features (symbolic
// derivatives, simplification, equation solving) can work on the same tree.
//
// AST node shapes:
//   { type: 'num',  value }
//   { type: 'sym',  name }                 constants/variables: pi, e, ans, x
//   { type: 'neg',  arg }
//   { type: 'op',   op, left, right }      op is one of + - * / ^
//   { type: 'fact', arg }                  n!
//   { type: 'call', name, args }

(function (root) {
  'use strict';

  class MathError extends Error {}

  // ---------- Tokenizer ----------

  const SYMBOL_ALIASES = { '×': '*', '·': '*', '÷': '/', '−': '-', 'π': 'pi', '√': 'sqrt' };

  function tokenize(input) {
    const tokens = [];
    let i = 0;
    while (i < input.length) {
      let ch = input[i];

      if (/\s/.test(ch)) { i++; continue; }

      if (SYMBOL_ALIASES[ch]) {
        const alias = SYMBOL_ALIASES[ch];
        tokens.push(/^[a-z]+$/.test(alias) ? { type: 'ident', value: alias } : { type: 'op', value: alias });
        i++;
        continue;
      }

      if (/[0-9.]/.test(ch)) {
        const match = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(input.slice(i));
        if (!match) throw new MathError(`Invalid number at position ${i + 1}`);
        tokens.push({ type: 'num', value: parseFloat(match[0]) });
        i += match[0].length;
        continue;
      }

      if (/[a-zA-Z_]/.test(ch)) {
        const match = /^[a-zA-Z_][a-zA-Z_0-9]*/.exec(input.slice(i));
        tokens.push({ type: 'ident', value: match[0].toLowerCase() });
        i += match[0].length;
        continue;
      }

      if ('+-*/^(),!'.includes(ch)) {
        // Allow ** as an alternative power operator.
        if (ch === '*' && input[i + 1] === '*') { ch = '^'; i++; }
        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }

      throw new MathError(`Unexpected character "${ch}"`);
    }
    return tokens;
  }

  // ---------- Parser (recursive descent) ----------
  //
  // expr    = term (('+' | '-') term)*
  // term    = unary (('*' | '/') unary | <implicit *> unary)*
  // unary   = ('-' | '+') unary | power
  // power   = postfix ('^' unary)?          right-associative, so 2^3^2 = 2^9
  // postfix = primary '!'*
  // primary = number | ident | ident '(' args ')' | '(' expr ')'

  function parse(input) {
    const tokens = tokenize(input);
    if (tokens.length === 0) throw new MathError('Empty expression');
    let pos = 0;

    const peek = () => tokens[pos];
    const isOp = (value) => peek() && peek().type === 'op' && peek().value === value;
    const expect = (value) => {
      if (!isOp(value)) throw new MathError(`Expected "${value}"`);
      pos++;
    };

    function expr() {
      let node = term();
      while (isOp('+') || isOp('-')) {
        const op = tokens[pos++].value;
        node = { type: 'op', op, left: node, right: term() };
      }
      return node;
    }

    function term() {
      let node = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) {
          const op = tokens[pos++].value;
          node = { type: 'op', op, left: node, right: unary() };
        } else if (peek() && (peek().type === 'ident' || peek().type === 'num' || isOp('('))) {
          // Implicit multiplication: 2pi, 3(4+1), (1+2)(3+4), 2sin(x)
          node = { type: 'op', op: '*', left: node, right: unary() };
        } else {
          return node;
        }
      }
    }

    function unary() {
      if (isOp('-')) { pos++; return { type: 'neg', arg: unary() }; }
      if (isOp('+')) { pos++; return unary(); }
      return power();
    }

    function power() {
      const base = postfix();
      if (isOp('^')) {
        pos++;
        return { type: 'op', op: '^', left: base, right: unary() };
      }
      return base;
    }

    function postfix() {
      let node = primary();
      while (isOp('!')) { pos++; node = { type: 'fact', arg: node }; }
      return node;
    }

    function primary() {
      const tok = peek();
      if (!tok) throw new MathError('Unexpected end of expression');

      if (tok.type === 'num') { pos++; return { type: 'num', value: tok.value }; }

      if (tok.type === 'ident') {
        pos++;
        if (FUNCTIONS[tok.value]) {
          // Functions accept either sin(x) or a bare argument like √9 / sin 30.
          if (isOp('(')) {
            pos++;
            const args = [expr()];
            while (isOp(',')) { pos++; args.push(expr()); }
            expect(')');
            return { type: 'call', name: tok.value, args };
          }
          return { type: 'call', name: tok.value, args: [power()] };
        }
        return { type: 'sym', name: tok.value };
      }

      if (isOp('(')) {
        pos++;
        const node = expr();
        expect(')');
        return node;
      }

      throw new MathError(`Unexpected "${tok.value}"`);
    }

    const tree = expr();
    if (pos < tokens.length) throw new MathError(`Unexpected "${tokens[pos].value}"`);
    return tree;
  }

  // ---------- Evaluator ----------

  // Trig functions receive an angle converter so they respect degree mode.
  const FUNCTIONS = {
    sqrt:  { arity: 1, fn: (x) => Math.sqrt(x) },
    cbrt:  { arity: 1, fn: (x) => Math.cbrt(x) },
    abs:   { arity: 1, fn: (x) => Math.abs(x) },
    exp:   { arity: 1, fn: (x) => Math.exp(x) },
    ln:    { arity: 1, fn: (x) => Math.log(x) },
    log:   { arity: [1, 2], fn: (x, base) => base === undefined ? Math.log10(x) : Math.log(x) / Math.log(base) },
    sin:   { arity: 1, trig: 'in',  fn: Math.sin },
    cos:   { arity: 1, trig: 'in',  fn: Math.cos },
    tan:   { arity: 1, trig: 'in',  fn: Math.tan },
    asin:  { arity: 1, trig: 'out', fn: Math.asin },
    acos:  { arity: 1, trig: 'out', fn: Math.acos },
    atan:  { arity: 1, trig: 'out', fn: Math.atan },
    floor: { arity: 1, fn: Math.floor },
    ceil:  { arity: 1, fn: Math.ceil },
    round: { arity: 1, fn: Math.round },
  };

  const CONSTANTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };

  function factorial(n) {
    if (n < 0 || !Number.isInteger(n)) throw new MathError('Factorial needs a non-negative integer');
    if (n > 170) return Infinity;
    let result = 1;
    for (let k = 2; k <= n; k++) result *= k;
    return result;
  }

  // Snap tiny floating-point noise, e.g. sin(pi) -> 0, cos(90°) -> 0.
  const clean = (x) => (Math.abs(x) < 1e-12 ? 0 : x);

  function evaluate(node, options = {}) {
    const vars = options.variables || {};
    const deg = options.angleMode === 'deg';
    const toRad = (x) => (deg ? (x * Math.PI) / 180 : x);
    const fromRad = (x) => (deg ? (x * 180) / Math.PI : x);

    function ev(n) {
      switch (n.type) {
        case 'num': return n.value;
        case 'neg': return -ev(n.arg);
        case 'fact': return factorial(ev(n.arg));
        case 'sym':
          if (n.name in vars) return vars[n.name];
          if (n.name in CONSTANTS) return CONSTANTS[n.name];
          throw new MathError(`Unknown name "${n.name}"`);
        case 'op': {
          const a = ev(n.left), b = ev(n.right);
          switch (n.op) {
            case '+': return a + b;
            case '-': return a - b;
            case '*': return a * b;
            case '/':
              if (b === 0) throw new MathError('Division by zero');
              return a / b;
            case '^': return Math.pow(a, b);
          }
          break;
        }
        case 'call': {
          const def = FUNCTIONS[n.name];
          const arities = [].concat(def.arity);
          if (!arities.includes(n.args.length)) {
            throw new MathError(`${n.name}() takes ${arities.join(' or ')} argument(s)`);
          }
          const args = n.args.map(ev);
          if (def.trig === 'in') return clean(def.fn(toRad(args[0])));
          if (def.trig === 'out') return fromRad(def.fn(args[0]));
          return def.fn(...args);
        }
      }
      throw new MathError('Invalid expression');
    }

    const result = ev(node);
    if (Number.isNaN(result)) throw new MathError('Result is undefined');
    return result;
  }

  // Round to 12 significant digits so 0.1 + 0.2 shows as 0.3.
  function formatNumber(x) {
    if (x === Infinity) return '∞';
    if (x === -Infinity) return '-∞';
    const rounded = parseFloat(x.toPrecision(12));
    const abs = Math.abs(rounded);
    if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) return rounded.toExponential(8).replace(/\.?0+e/, 'e');
    return String(rounded);
  }

  function calculate(input, options) {
    return evaluate(parse(input), options);
  }

  // ---------- LaTeX output ----------

  // 1.5e+20 -> 1.5 \times 10^{20}
  function numberToLatex(x) {
    const text = formatNumber(x);
    if (text === '∞') return '\\infty';
    if (text === '-∞') return '-\\infty';
    const m = /^(-?[\d.]+)e([+-]\d+)$/.exec(text);
    return m ? `${m[1]} \\times 10^{${parseInt(m[2], 10)}}` : text;
  }

  const SYMBOL_LATEX = { pi: '\\pi', tau: '\\tau', e: 'e', ans: '\\mathrm{Ans}' };
  const FUNCTION_LATEX = {
    sin: '\\sin', cos: '\\cos', tan: '\\tan', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan',
    ln: '\\ln', log: '\\log', floor: null, ceil: null,
  };

  const paren = (s) => `\\left(${s}\\right)`;
  const isSum = (n) => n.type === 'op' && (n.op === '+' || n.op === '-');

  function toLatex(node) {
    switch (node.type) {
      case 'num': return numberToLatex(node.value);
      case 'sym':
        if (SYMBOL_LATEX[node.name]) return SYMBOL_LATEX[node.name];
        return node.name.length === 1 ? node.name : `\\mathrm{${node.name}}`;
      case 'neg': {
        const inner = toLatex(node.arg);
        return '-' + (isSum(node.arg) || node.arg.type === 'neg' ? paren(inner) : inner);
      }
      case 'fact': {
        const simple = node.arg.type === 'num' || node.arg.type === 'sym';
        return (simple ? toLatex(node.arg) : paren(toLatex(node.arg))) + '!';
      }
      case 'op': {
        const { op, left, right } = node;
        if (op === '/') return `\\frac{${toLatex(left)}}{${toLatex(right)}}`;
        if (op === '^') {
          const wrapBase = left.type === 'op' || left.type === 'neg' || left.type === 'fact' ||
            (left.type === 'call' && !['sqrt', 'cbrt', 'abs', 'floor', 'ceil'].includes(left.name));
          const base = toLatex(left);
          return `{${wrapBase ? paren(base) : base}}^{${toLatex(right)}}`;
        }
        if (op === '+' || op === '-') {
          const r = toLatex(right);
          const wrapRight = right.type === 'neg' || (op === '-' && isSum(right));
          return `${toLatex(left)} ${op} ${wrapRight ? paren(r) : r}`;
        }
        // Multiplication: write 2\pi or 3x when unambiguous, otherwise a dot.
        const l = isSum(left) ? paren(toLatex(left)) : toLatex(left);
        const r = isSum(right) || right.type === 'neg' ? paren(toLatex(right)) : toLatex(right);
        const juxtapose = left.type === 'num' && right.type !== 'num' && right.type !== 'neg' &&
          !(right.type === 'op' && (right.op === '*' || right.op === '/'));
        return juxtapose ? `${l}${r}` : `${l} \\cdot ${r}`;
      }
      case 'call': {
        const args = node.args.map(toLatex);
        switch (node.name) {
          case 'sqrt': return `\\sqrt{${args[0]}}`;
          case 'cbrt': return `\\sqrt[3]{${args[0]}}`;
          case 'abs': return `\\left|${args[0]}\\right|`;
          case 'floor': return `\\left\\lfloor ${args[0]}\\right\\rfloor`;
          case 'ceil': return `\\left\\lceil ${args[0]}\\right\\rceil`;
          case 'exp': return `e^{${args[0]}}`;
          case 'log': return args.length === 2 ? `\\log_{${args[1]}}${paren(args[0])}` : `\\log${paren(args[0])}`;
        }
        const name = FUNCTION_LATEX[node.name] || `\\operatorname{${node.name}}`;
        return name + paren(args.join(', '));
      }
    }
    return '';
  }

  const api = {
    tokenize, parse, evaluate, calculate, formatNumber, toLatex, numberToLatex,
    MathError, FUNCTIONS, CONSTANTS,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MathEngine = api;
})(this);
