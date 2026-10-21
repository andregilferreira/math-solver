# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

Math Solver: a browser maths app. Stage 1 (scientific calculator) is done; planned next: symbolic derivatives, integration, equation solving.

## Stack and commands

- Plain HTML/CSS/JavaScript, no build step. Only external deps: KaTeX 0.16.11 and Google Fonts (the user-selectable text/number fonts) from CDNs; the app falls back to plain text if KaTeX fails to load. Open `index.html` directly (file://), so scripts are classic `<script>` tags, not ES modules.
- Tests: `node --test` (Node's built-in runner, files in `tests/`).

## Architecture

- `js/parser.js` — the math engine (`MathEngine` global in the browser, `module.exports` in Node). `tokenize` -> `parse` (recursive descent, produces an AST) -> `evaluate`. Never uses `eval`. Node shapes are documented at the top of the file; future calculus features should operate on this AST (e.g. a `differentiate(ast)` returning a new AST).
- `js/app.js` — UI wiring only: keypad, live preview, angle mode, font settings, and the side panel (History / Notepad tabs; the notepad has a text mode and a canvas draw mode whose strokes are stored as point lists). All persisted in localStorage under `mathsolver.*`.
- `css/style.css` — neutral greyscale design (the user dislikes purple/flashy styling: keep it simple and modern). Color tokens on `:root` (light default), dark via `prefers-color-scheme` or `data-theme`. Fonts are chosen via `data-font-text` / `data-font-num` on `<html>`, mapped to `--font-text` / `--font-num`; `--font-num` also overrides KaTeX's font.

## Version control

- Remote: private GitHub repo https://github.com/and43g8l/calculator (`origin`), default branch `main`.
- The user wants every change versioned on GitHub: after completing a change, offer to commit and push (`git add . && git commit -m "..." && git push`).

## Environment quirks (Windows)

- `git` and `gh` are not on the PowerShell PATH; run git commands through the Bash tool (Git Bash).
- `gh` lives at `"/c/Program Files/GitHub CLI/gh.exe"` and is authenticated as `and43g8l`.
- The repo sits inside a OneDrive-synced folder; if git reports lock or file-in-use errors, OneDrive sync is the likely cause.
