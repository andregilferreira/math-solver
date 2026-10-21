# Math Solver

A browser-based maths app. Stage 1 is a scientific calculator; derivatives,
integration and equation solving are planned next.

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
