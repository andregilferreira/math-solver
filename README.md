# Math Solver

[![Tests](https://github.com/andregilferreira/math-solver/actions/workflows/tests.yml/badge.svg)](https://github.com/andregilferreira/math-solver/actions/workflows/tests.yml)

**A scientific calculator built on a hand-written expression parser**, with no libraries and no build step. The parser turns input into an abstract syntax tree, which is the base for the next stage: symbolic derivatives, then integration and equation solving.

![Math Solver: typing expressions with the live preview](docs/screenshots/live-preview.gif)
*The result and the typeset formula update as you type; Enter saves to history.*

**[Try it live →](https://andregilferreira.github.io/math-solver/)**

## Highlights
- Live result preview, history, `ans`, RAD/DEG.
- Implicit multiplication (`2π`, `3(4+1)`), factorials, logs with any base, and inverse trig.
- A notepad tab for typed notes and freehand drawing, saved in the browser.
- Tested with Node's built-in test runner.

## Tech
JavaScript · HTML/CSS · `node --test`

## Roadmap
1. Symbolic derivatives on the AST
2. Integration
3. Equation solving

## What I learned
- **Writing a parser by hand** taught me how operator precedence becomes a tree, and why things like implicit multiplication (`2π`, `3(4+1)`) need their own grammar rules.
- **The tree is the foundation.** Because every expression becomes an abstract syntax tree, the next steps (derivatives, simplification, solving) become rules applied to that tree rather than string tricks.


## Use

Open `index.html` in a browser (no install or build step).

- Type an expression or use the keypad; the result previews live, **Enter** / **=** commits it.
- Supports `+ − × ÷ ^`, parentheses, implicit multiplication (`2π`, `3(4+1)`), `n!`,
  `sqrt √ cbrt abs exp ln log log(x, base) sin cos tan asin acos atan floor ceil round`,
  constants `pi π e tau`, and `ans` (last result).
- Toggle **RAD/DEG** for trig. **Esc** clears. Click a history entry to reuse it.
- The sliders button picks the font for text and for numbers.
- The **Notepad** tab is a scratch pad: **Type** for text notes, **Draw** for freehand scribbles
  (pen, eraser, undo). Notes are saved in the browser.

## Tests

```
node --test
```
