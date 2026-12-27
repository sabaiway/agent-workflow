// core-evidence-summary.mjs — the summary verb: red-proof currency, the summary state and its render; the contract is the header of core-evidence.mjs, for the final record's base the spec core-evidence.

import { COVERAGE } from './coverage-state.mjs';
import { computeTreeFingerprint, gitLine, readHeadCommit } from './core-evidence-tree.mjs';
import { authoritativeOfKind, describeBase, judgeFinalBase, readEvidence, resolveEvidencePath } from './core-evidence-store-read.mjs';
import { readReceipts, resolveReceiptsPath, summarizeReviewReceiptsForTree } from './core-evidence-receipts.mjs';
import { hashFileBytes, resolveTestFile } from './core-evidence-red-proof.mjs';

// ── the summary verb (D6): ONE stateless render — receipts + evidence store, no ledger ────────────

// A red-proof binds the BYTES of the test file it was observed on, and the final-run checker refuses
// when those bytes have moved (coverage-check.mjs, the hash-mismatch arm). This render used to print a
// stale record byte-identically to a live one, so the only place staleness surfaced was that gate —
// after both council dispatches, at the commit boundary, which is the most expensive discovery point
// in the loop. The currency is therefore computed HERE, from the SAME two helpers the checker uses, so
// the render and the gate can never disagree about what stale means.
//
// An unresolvable or unreadable file is STALE, not unknown: a proof nobody can re-check is not a proof
// anyone should read as current.
export const redProofCurrency = (rootTop, record) => {
  if (rootTop == null) return { state: 'stale', detail: 'the work-tree root is not resolvable' };
  const resolved = resolveTestFile(rootTop, record.file);
  if (!resolved.ok) return { state: 'stale', detail: resolved.reason };
  const current = hashFileBytes(resolved.abs);
  if (current == null) return { state: 'stale', detail: `cannot read "${record.file}"` };
  return current === record.fileHash
    ? { state: 'current' }
    : { state: 'stale', detail: 'the bound test file changed after the mint' };
};

const matchFinalRecord = (record, head) => {
  if (!record) return { finalRun: null, finalBase: null };
  const state = judgeFinalBase(record, head);
  return {
    finalRun: state === 'current' ? record : null,
    finalBase: 'base' in record ? { state, base: record.base } : { state },
  };
};

export const buildSummaryState = ({ cwd = process.cwd(), env = process.env } = {}) => {
  const fingerprint = computeTreeFingerprint(cwd);
  const head = readHeadCommit(cwd, {});
  const base = head.base ?? null;
  const storePath = resolveEvidencePath(cwd, env);
  const store = storePath ? readEvidence(storePath) : { records: [], malformed: 0, malformedReasons: [] };
  const receiptsPath = resolveReceiptsPath(cwd, env);
  const receiptsRead = receiptsPath ? readReceipts(receiptsPath) : { receipts: [], malformed: 0 };
  const { receipts, malformed: receiptsMalformed } = receiptsRead;
  const receiptsReadError = receiptsRead.readError ?? null;
  const backends = [...new Set(receipts.map((r) => r.backend))].sort();
  const verdicts = backends.map((b) => ({
    backend: b,
    summary: summarizeReviewReceiptsForTree(receipts.filter((r) => r.backend === b), fingerprint),
  }));
  const rootTop = gitLine(['rev-parse', '--show-toplevel'], cwd);
  const redProofs = authoritativeOfKind(store.records, 'red-proof')
    .filter((r) => r.base === base)
    .map((r) => ({ ...r, currency: redProofCurrency(rootTop, r) }));
  const degrades = authoritativeOfKind(store.records, 'degrade').filter((r) => r.fingerprint === fingerprint);
  const finalRecord = authoritativeOfKind(store.records, 'final').find((record) => record.fingerprintBefore === fingerprint);
  const { finalRun, finalBase } = matchFinalRecord(finalRecord, head);
  // A malformed/unreadable store makes the AUTHORITATIVE selection untrustworthy (a dropped later
  // line could resurrect a superseded record — or hide a newer verdict) — the summary WITHHOLDS
  // the affected sections and exits non-zero instead of rendering a lie. Both stores get the same
  // posture: the evidence store and the receipts store.
  const evidenceUnavailable = store.malformed > 0 || store.readError != null;
  const receiptsUnavailable = receiptsMalformed > 0 || receiptsReadError != null;
  return {
    fingerprint, base, headState: head.state, storePath,
    storeRecords: store.records.length, storeMalformed: store.malformed, storeReadError: store.readError ?? null,
    evidenceUnavailable, receiptsUnavailable, receiptsReadError,
    receiptsPath, receiptsMalformed, verdicts, redProofs, degrades, finalRun, finalBase,
  };
};

const verdictLine = ({ backend, summary }) => {
  if (summary.state === 'current') return `${backend}: ${summary.receipt.verdict ?? 'unknown'} (attesting, ${summary.receipt.timestamp ?? '?'})`;
  if (summary.state === 'ungrounded') return `${backend}: ${summary.receipt.verdict ?? 'unknown'} (ungrounded — never attests)`;
  if (summary.state === 'unrecognized-verdict') return `${backend}: unrecognized verdict (${JSON.stringify(summary.receipt?.verdict ?? null)}) — never attests (fail-closed)`;
  if (summary.state === 'probe') return `${backend}: probe receipts only for the current tree (never attest)`;
  if (summary.state === 'rejected') return `${backend}: current-tree receipts rejected (untrustworthy probe marker)`;
  return `${backend}: no attesting receipt for the current tree (stale or missing)`;
};

// Why the run issued no verdict, keyed by the token IT recorded. `certified` maps to nothing —
// there is no absence to name. A legacy receipt predates the token: the only honest thing to say
// is what the RECORD carries, which is true by construction. Exported as a test seam (keyFor).
const COVERAGE_QUALIFIER = Object.freeze({
  [COVERAGE.notRun]: 'the recorded run issued no coverage verdict',
  [COVERAGE.unknown]: 'the recorded run produced no readable coverage signal',
});
const LEGACY_COVERAGE_QUALIFIER = `coverage=${COVERAGE.unknown}: this legacy receipt carries no coverage token and binds no lcov digest`;

export const coverageQualifierFor = (finalRun) => {
  if (!finalRun) return '';
  if (typeof finalRun.coverage === 'string') {
    const why = COVERAGE_QUALIFIER[finalRun.coverage];
    return why ? ` — coverage=${finalRun.coverage}: ${why}` : '';
  }
  return finalRun.lcovSha256 == null ? ` — ${LEGACY_COVERAGE_QUALIFIER}` : '';
};

const UNREADABLE_HEAD = 'HEAD could not be read';

const explainFinalBase = ({ state, base }) => {
  if (state === 'unreadable') return UNREADABLE_HEAD;
  if (state === 'unrecorded') return 'the last record does not name its commit';
  return `these changes were last checked on ${describeBase(base)}`;
};

const composeFinalLine = ({ finalRun, finalBase }) => {
  if (finalRun) {
    const passed = finalRun.results.filter((gate) => gate.ok).length;
    return `  final gate run: ${finalRun.status === 'green' ? 'GREEN' : 'RED'}${coverageQualifierFor(finalRun)} (${passed}/${finalRun.results.length} gates, ${finalRun.timestamp})`;
  }
  if (finalBase) return `  final gate run: (none recorded for the current commit: ${explainFinalBase(finalBase)})`;
  return '  final gate run: (none recorded for the current tree)';
};

export const renderSummary = (s) => {
  const short = (hex) => (typeof hex === 'string' ? `${hex.slice(0, 12)}…` : String(hex));
  const evidenceSections = s.evidenceUnavailable
    ? [`  evidence sections WITHHELD — the store is unavailable (${s.storeMalformed} malformed line(s)${s.storeReadError ? `, read error: ${s.storeReadError}` : ''}); a dropped line could resurrect a superseded record — inspect ${s.storePath}`]
    : [
        `  red-proof records (current base): ${s.redProofs.length ? '' : '(none)'}`,
        ...s.redProofs.map((r) => {
          const stale = r.currency?.state === 'stale';
          const mark = stale ? `STALE (${r.currency.detail})` : 'CURRENT';
          return `    ${r.testId} — ${mark} · ${r.reds}/${r.runs} red, hash ${short(r.fileHash)}, pre-fix fingerprint ${short(r.fingerprint)}`;
        }),
        // The recovery, printed once and only when it is needed — it was written down nowhere, and
        // the loop paid for that three times.
        ...(s.redProofs.some((r) => r.currency?.state === 'stale')
          ? ['    ↳ a STALE proof is refused by run-gates --final: park the fix so the bound test fails again, re-observe it with `core-evidence red-proof "<testId>"`, then restore the fix. Edit test files FIRST and re-observe ONCE per park — every proof bound to an edited file goes stale together.']
          : []),
        `  degrade records (current tree): ${s.degrades.length ? '' : '(none)'}`,
        ...s.degrades.map((d) => `    ${d.backend} — ${d.reason} (${d.timestamp})`),
      ];
  const verdictsSection = s.receiptsUnavailable
    ? [`  review verdicts WITHHELD — the receipts store is unavailable (${s.receiptsMalformed} malformed line(s)${s.receiptsReadError ? `, read error: ${s.receiptsReadError}` : ''}); a dropped line could hide a newer verdict — inspect ${s.receiptsPath}`]
    : [
        '  review verdicts (current tree):',
        ...(s.verdicts.length ? s.verdicts.map((v) => `    ${verdictLine(v)}`) : ['    (no receipts)']),
      ];
  const finalLine = s.evidenceUnavailable ? undefined : composeFinalLine(s);
  const missingBase = s.headState === 'unreadable' ? `(${UNREADABLE_HEAD})` : '(unborn branch)';
  const lines = [
    'core-evidence summary — stateless render (review receipts + evidence store; no ledger, no rounds)',
    `  tree fingerprint: ${s.fingerprint ?? '(not a git work tree)'}`,
    `  base: ${s.base ?? missingBase}`,
    ...(finalLine ? [finalLine] : []),
    ...verdictsSection,
    ...evidenceSections,
    `  evidence store: ${s.storePath ?? '(unresolvable — no git dir)'} (${s.storeRecords} record(s)${s.storeMalformed ? `, ${s.storeMalformed} malformed — inspect the file` : ''}${s.storeReadError ? `, read error: ${s.storeReadError}` : ''})`,
  ];
  return lines.join('\n');
};
