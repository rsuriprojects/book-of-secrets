# The Book of Secrets

Logic puzzles, one page at a time. Work out how you'd do it, then check yourself against the solution.

Play: https://rsuriprojects.github.io/book-of-secrets/

## Adding puzzles

Hints and solutions are scrambled in `puzzles.js` so nobody spoils them by accident.

1. `python3 tools/build.py unlock` writes a readable `source.json` (never uploaded).
2. Edit it.
3. `python3 tools/build.py lock` rebuilds `puzzles.js` and the version stamp.

Saved data and offline files all start with `book-of-secrets`, because other games share this address.
