// The coverage vocabulary, a leaf that imports nothing: run-gates.mjs reports the token and records it
// on the `--final` receipt, core-evidence.mjs validates that field, and run-gates.mjs already imports
// core-evidence.mjs, so neither can hold the set for the other.

const CERTIFIED = 'certified';
const NOT_RUN = 'not-run';
const NONE = 'none';
const UNKNOWN = 'unknown';

// The CLOSED set, with ONE value defined for every run outcome. It is DETAIL, never a new state: the
// exit code, the `status=` token, the receipt status and the commit-guard disposition follow it only in
// a `--final` run over a gate that asks CI, which is green only when certified (spec run-gates).
export const COVERAGE = Object.freeze({
  certified: CERTIFIED, // the canonical checker consumed lcov bytes and ISSUED a verdict — pass OR fail
  notRun: NOT_RUN, // the checker ran and issued NO verdict: nothing was read, or the run holds no attestation context
  none: NONE, // no canonical checker ran here (an --only subset, the --pre-review derived subset)
  unknown: UNKNOWN, // the run ended before the gates produced the signal, or the signal is unreadable
});

// What may ride a `final` receipt. `none` never can: --final REFUSES a declaration that does not
// carry the canonical checker last, so a final run always selects it, and a recorded `none` would
// describe a run that could not have happened.
export const FINAL_COVERAGE_STATES = Object.freeze([CERTIFIED, NOT_RUN, UNKNOWN]);
