# Test results

## Correctness

- Kit public examples through `node main.ts`: 5/5 byte-identical
  to `examples/reference/*.out` (ex1-brief, ex2-edges, ex3-empty,
  ex4-no-columns, p1-practice).
- Byte-identical to r5 on 80/80 seeded random inputs (random
  nesting, arrays holding objects and arrays, comma/quote/
  non-ASCII/emoji/`__proto__`/`constructor`/`toString` keys,
  integer-like keys 1/2/10, strings with comma/quote/LF/CR/tab,
  numbers including 1e+21, 1e-7 and -0, compact, 2-space indented
  and ASCII-escaped forms) and on hand cases: `[]`, `[{}]`,
  `[{},{}]`, all-empty-object rows, dotted-key/nested merge
  (`{"a.b":1}` then `{"a":{"b":2}}` share column `a.b`), and
  `__proto__` as nested object and as leaf. Inputs where one row
  gives two values for one column name are excluded by the kit
  rules and are not tested.

## Local timing (internal iteration only)

Whole-process runs on this shared/throttled machine, r5 and r6
interleaved in alternating order, minimum of 7 per workload.
These numbers compare r6 against r5 on the same machine at the
same time; they are not a board gap or rank prediction. The
board cutoff is rank 3 at 63100 cpu_us (server data,
2026-12-17 12:30Z), our board entry is not_timed, and r6 has no
board number, so r6 is unproven against the cutoff.

| workload | r6/r5 |
|---|---|
| practice example (0.8 MB, ~912 cols, sparse) | 1.03 |
| log (5000 rows, dense) | 1.00 |
| sparse wide (1100 rows, ~300 cols) | 0.98 |
| arrays (400 rows) | 1.01 |
| deep nesting (1100 rows) | 0.96 |
| long values (100 rows) | 0.98 |
| numbers (2400 rows) | 0.98 |
| escape-heavy text (2500 rows) | 0.98 |
| API-like records (900 rows) | 1.02 |
| total | 0.99 |

Run-to-run noise on this machine is a few percent per workload;
the total and the repeat focused runs (practice, sparse,
numbers, records at 0.96–0.98) are the stable figures.

Variants measured and rejected during iteration: always
two-pass (slower on small-cell inputs), always storing with
string sparse emit (much slower on sparse-wide output than the
comma-filled Buffer), per-node key-sequence shape cache with
`Object.keys` (random key order makes matches rare), global
parts-array emit with one final join (slow on large sparse
output), and a reused row-array join for sparse rows.
