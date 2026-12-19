# AGENTS.md — gv-shipping

Python 3 standard library + SQLite. No third-party dependencies without a stated reason.

## Before changing code
- Read the affected module and its tests first; reuse existing helpers.
- Don't remove functionality without explaining why in the PR.

## Rules
- Run `python3 -W ignore -m unittest discover -s tests -t .` — all tests must pass.
- Add tests for new behavior and edge cases.
- Validate input on the server; use parameterized SQL only.
- Never commit secrets, tokens, or database files.
- Never report a carrier, payment, or email feature as live unless it is wired
  to a real provider and verified. Keep README "Not live / not verified" current.
- Label purchases stay behind CEO approval; sandbox labels stay marked NOT VALID POSTAGE.

## After each task
Review security, correctness, and docs; fix what you find before calling it done.
