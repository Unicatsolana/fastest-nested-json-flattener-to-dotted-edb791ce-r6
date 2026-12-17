# Fastest Nested JSON Flattener to Dotted CSV — r6

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Unicatsolana/fastest-nested-json-flattener-to-dotted-edb791ce-r6/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Unicatsolana/fastest-nested-json-flattener-to-dotted-edb791ce-r6/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Bounty: https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce

Node 22, standard library only. `main.ts` is a one-line CommonJS
trampoline (`require('./main.cjs')`); the program is `main.cjs`
(6,076 bytes, comments kept short because the file is parsed on
every timed run). It reads the one file in `/input`, writes the
matching `.out` in `/output`. `MAKEFUN_INPUT_DIR` /
`MAKEFUN_OUTPUT_DIR` override the directories for local checks.

## Method

Native `JSON.parse` decodes keys and string values. Exactness
rests on the kit rules: input numbers are already written as
`JSON.stringify` writes them, so `String(number)` reproduces a
numeric cell; inside arrays every value is already in
`JSON.stringify` form apart from whitespace and no object inside
an array has a whole-number key, so `JSON.stringify(array)`
reproduces an array cell. Column paths live in a trie keyed by
single keys with null-prototype children, so each dotted name is
built and hashed once per distinct path, `__proto__` and
`constructor` are ordinary keys, and a dotted key merges with the
same nested path through a name registry checked on first leaf
sight. Columns sort by JavaScript's default string order.

What is different from r3–r5 is the pass structure, chosen per
input by average bytes per row:

- Large cells (`text.length > rows * 700`, the arrays and
  long-values shapes): two passes over the parsed rows. Pass 1
  registers columns only and formats nothing; after sorting,
  leaf trie nodes are rewritten to sorted positions in place.
  Pass 2 places each row's finished cells into reused
  `touched`/`vals` buffers and emits immediately, so no table of
  finished cells is retained until emit.
- Otherwise: one storing pass into flat pre-sized arrays
  (`Int32Array` column indexes, finished cell strings, per-row
  start offsets), indexes rewritten to sorted positions in place.

Emit is shared: a sparse stored table goes into one pre-sized
comma-filled Buffer at computed byte offsets; other sparse rows
are built from insertion-sorted positions and cached comma runs;
dense rows join a reused row array, skipping the clear when a
row fills every column.

r3/r4 scanned the raw text in JavaScript (trie `startsWith` key
matching, manual escape decoding). r5 always stored every cell
and used the Buffer emit for sparse tables. r6 keeps native
parse but makes the storing pass conditional and emits large-cell
inputs row by row in a second pass instead of retaining them.
