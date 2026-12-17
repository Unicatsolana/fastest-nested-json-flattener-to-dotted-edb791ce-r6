# Audit vs board cutoff (server data only)

Bounty: `u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce`,
deadline 2026-12-19T04:00Z, paid places 3, free entry.

Board (server, 2026-12-17 12:30Z, cpu_us, lower wins):

| rank | cpu_us | technique noted on board |
|---|---|---|
| 1 | 50000 | two-pass trie dotted CSV, reused row buffers, native parse, shape cache |
| 3 (cutoff) | 63100 | — |

Our entry on the board is `not_timed`: no board cpu_us, so the
distance to the 63100 cpu_us cutoff is unknown and this r6 is
unproven against it until a server run times it. r3–r5 were
queued in the waiter when this was written, also without board
numbers. No local timing is a gap, a rank prediction, or a
candidate claim; local numbers in TEST_RESULTS.md only compare
r6 against r5 on the same machine to decide whether the method
change is worth a board run.

Winner's noted method vs ours: the board leader is described as
two-pass trie with reused row buffers, native parse, and a shape
cache. r6 adopts the two-pass trie, reused row buffers, and
native parse, but applies the second pass only when cells are
large on average (bytes/row above the threshold), because on
small-cell inputs a single storing pass measured faster locally;
a per-node key-sequence shape cache was prototyped and rejected
locally (key order is random per row, so sequence matches were
rare and `Object.keys` allocation cost more than the trie loads
it saved). Sparse stored tables keep a comma-filled Buffer emit;
dense rows join a reused array without clearing full rows.

Caps from the kit RULES: repo at most 1 MiB (this repo is about
7 KB), input at most 4 MiB, nesting at most 32, Node.js 22
standard library only, `main.ts` at repo root, one input file in
/input, output to /output. Deterministic: same input bytes give
same output bytes (no randomness, no time; column order is the
default string sort).
