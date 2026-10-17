# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

New, empty project: only `README.md` and `.gitignore` exist so far. No language, framework, build, lint or test tooling has been chosen yet. Once the stack is set up, add its commands and architecture here.

## Version control

- Remote: private GitHub repo https://github.com/and43g8l/my-project (`origin`), default branch `main`.
- The user wants every change versioned on GitHub: after completing a change, offer to commit and push (`git add . && git commit -m "..." && git push`).

## Environment quirks (Windows)

- `git` and `gh` are not on the PowerShell PATH; run git commands through the Bash tool (Git Bash).
- `gh` lives at `"/c/Program Files/GitHub CLI/gh.exe"` and is authenticated as `and43g8l`.
- The repo sits inside a OneDrive-synced folder; if git reports lock or file-in-use errors, OneDrive sync is the likely cause.
