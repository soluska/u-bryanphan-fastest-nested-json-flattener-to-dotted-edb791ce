# u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/soluska/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/soluska/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Fastest Nested JSON Flattener to Dotted CSV: reads a JSON array of objects
from `/input/<id>.in`, flattens nested plain objects into dotted column
names, keeps arrays as compact JSON strings, sorts all column names in
JavaScript's default (UTF-16 code unit) order, and writes an LF-terminated
CSV table to `/output/<id>.out`, quoting only fields that contain a comma,
double quote, LF, or CR.

## Approach

Least CPU time wins, so the program leans on the native fast paths and
avoids per-cell object churn:

- `JSON.parse` does the decoding (every `\uXXXX` escape included) in
  native code; a hand-written scanner measured slower.
- One recursive walk registers each dotted column name once in a
  null-prototype map (safe for `__proto__` / `constructor` keys, and a
  dotted key collides with the same nested path, as required) and stores
  each row as flat `[columnIndex, csvReadyCell, ...]` pairs. Cells are
  CSV-escaped once, at collection time, with a single regex probe.
- Emission is one pass in sorted-column order: wide sparse tables
  insertion-sort each row's few pairs and emit comma gaps; narrow dense
  tables fill a reusable field array and use the native `join`.
- `main.ts` is a one-line shim importing `main.mjs`, so Node skips the
  module-syntax detection / type-stripping pass over the whole program.

Verified byte-for-byte against all five public kit examples (including
the 0.8 MB practice case) plus edge cases and randomized fuzzing against
an independent oracle: empty input, no-column rows, null vs missing,
dotted keys vs nested paths, `__proto__`, quoting in fields and headers,
exponent numbers, Unicode/emoji sort order, and `\uXXXX` escapes.

## Run it

```sh
node main.ts
```

Reads every `/input/*.in` file and writes the matching `/output/*.out`.
For local testing, `INPUT_DIR` and `OUTPUT_DIR` environment variables
override those directories. Node.js 22+, standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
