// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, formatNumber, parse, toLatex, numberToLatex, MathError } = require('../js/parser.js');

const calc = (expr, options) => calculate(expr, options);
const approx = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('basic arithmetic and precedence', () => {
  assert.equal(calc('1 + 2 * 3'), 7);
  assert.equal(calc('(1 + 2) * 3'), 9);
  assert.equal(calc('10 / 4'), 2.5);
  assert.equal(calc('8 - 3 - 2'), 3);
  assert.equal(calc('12 ÷ 3 × 2 − 1'), 7);
});

test('powers are right-associative and bind tighter than unary minus', () => {
  assert.equal(calc('2^3^2'), 512);
  assert.equal(calc('-2^2'), -4);
  assert.equal(calc('(-2)^2'), 4);
  assert.equal(calc('2**10'), 1024);
  assert.equal(calc('2^-1'), 0.5);
});

test('implicit multiplication', () => {
  approx(calc('2pi'), 2 * Math.PI);
  assert.equal(calc('3(4+1)'), 15);
  assert.equal(calc('(1+2)(3+4)'), 21);
  approx(calc('2sin(pi/2)'), 2);
});

test('functions and constants', () => {
  assert.equal(calc('sqrt(16)'), 4);
  assert.equal(calc('√9 + 1'), 4);
  assert.equal(calc('log(1000)'), 3);
  assert.equal(calc('log(8, 2)'), 3);
  approx(calc('ln(e)'), 1);
  assert.equal(calc('abs(-5)'), 5);
  assert.equal(calc('5!'), 120);
  approx(calc('π'), Math.PI);
});

test('angle modes', () => {
  assert.equal(calc('sin(pi)'), 0);
  approx(calc('sin(30)', { angleMode: 'deg' }), 0.5);
  assert.equal(calc('cos(90)', { angleMode: 'deg' }), 0);
  approx(calc('asin(1)', { angleMode: 'deg' }), 90);
});

test('variables such as ans', () => {
  assert.equal(calc('ans * 2', { variables: { ans: 21 } }), 42);
});

test('errors', () => {
  assert.throws(() => calc('1 / 0'), MathError);
  assert.throws(() => calc('2 +'), MathError);
  assert.throws(() => calc('(1 + 2'), MathError);
  assert.throws(() => calc('foo'), MathError);
  assert.throws(() => calc('sqrt(-1)'), MathError);
  assert.throws(() => calc('1 $ 2'), MathError);
  assert.throws(() => calc(''), MathError);
});

test('number formatting hides floating-point noise', () => {
  assert.equal(formatNumber(0.1 + 0.2), '0.3');
  assert.equal(formatNumber(1 / 3), '0.333333333333');
  assert.equal(formatNumber(1e20), '1e+20');
  assert.equal(formatNumber(Infinity), '∞');
});

test('LaTeX output', () => {
  const tex = (expr) => toLatex(parse(expr));
  const cases = [
    ['1/2', String.raw`\frac{1}{2}`],
    ['2pi', String.raw`2\pi`],
    ['sqrt(x+1)', String.raw`\sqrt{x + 1}`],
    ['2^(3+1)', String.raw`{2}^{3 + 1}`],
    ['(1+2)^2', String.raw`{\left(1 + 2\right)}^{2}`],
    ['sin(30)^2', String.raw`{\left(\sin\left(30\right)\right)}^{2}`],
    ['a-(b+c)', String.raw`a - \left(b + c\right)`],
    ['3(4+1)', String.raw`3\left(4 + 1\right)`],
    ['2*3', String.raw`2 \cdot 3`],
    ['abs(-5)', String.raw`\left|-5\right|`],
    ['log(8, 2)', String.raw`\log_{2}\left(8\right)`],
    ['(2+3)!', String.raw`\left(2 + 3\right)!`],
  ];
  for (const [expr, expected] of cases) assert.equal(tex(expr), expected, expr);
  assert.equal(numberToLatex(1.5e20), String.raw`1.5 \times 10^{20}`);
});
