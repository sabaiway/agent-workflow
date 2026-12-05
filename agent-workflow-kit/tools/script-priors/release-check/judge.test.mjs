import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { judgeKitFolderCatalog } from './judge.mjs';

const FAILURE_PREFIX = 'kit-folder-catalog: FAIL — ';
const APPEND_WORD = /\bappend\b/;
const REMOVE_WORD = /\bremove\b/;
const RUN_PATH = 'run.mjs';
const RETURN_PATH = 'shared/return.mjs';
const SHARED_DIGEST = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const MISSING_ROW = { path: RUN_PATH, sha256: SHARED_DIGEST };
const EXTRA_ROW = { path: RUN_PATH, sha256: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' };
const DUPLICATE_ROW = { path: RETURN_PATH, sha256: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc' };
const OTHER_ROW = { path: RETURN_PATH, sha256: SHARED_DIGEST };
const DERIVED = [MISSING_ROW, DUPLICATE_ROW, OTHER_ROW];

const assertLine = (lines, { row, remedy }) => {
  assert.ok(lines.some((line) => line.includes(row.path) && line.includes(row.sha256) && remedy.test(line)),
    `No ${remedy} line for ${row.path} ${row.sha256}`);
};

describe('spec:script-priors/S6 — judgement over literal catalog pairs', () => {
  const cases = [
    { name: 'equal pairs in another order pass', rows: [OTHER_ROW, DUPLICATE_ROW, MISSING_ROW] },
    { name: 'a missing pair is reported for append', rows: [DUPLICATE_ROW, OTHER_ROW], missing: [MISSING_ROW] },
    { name: 'an extra pair is reported for removal', rows: [...DERIVED, EXTRA_ROW], extra: [EXTRA_ROW] },
    {
      name: 'a pair repeated three times is reported once for removal',
      rows: [...DERIVED, DUPLICATE_ROW, DUPLICATE_ROW], duplicate: [DUPLICATE_ROW],
    },
    {
      name: 'missing, extra and duplicate pairs are all reported together',
      rows: [OTHER_ROW, DUPLICATE_ROW, EXTRA_ROW, DUPLICATE_ROW],
      missing: [MISSING_ROW], extra: [EXTRA_ROW], duplicate: [DUPLICATE_ROW],
    },
  ];
  for (const { name, rows, missing = [], extra = [], duplicate = [] } of cases) {
    it(name, () => {
      const judgement = judgeKitFolderCatalog({ rows: rows.map((row) => ({ ...row })), derived: DERIVED });
      assert.deepEqual(judgement.missing, missing);
      assert.deepEqual(judgement.extra, extra);
      assert.deepEqual(judgement.duplicate, duplicate);
      const remedies = [
        ...missing.map((row) => ({ row, remedy: APPEND_WORD })),
        ...[...extra, ...duplicate].map((row) => ({ row, remedy: REMOVE_WORD })),
      ];
      if (!remedies.length) {
        assert.deepEqual(judgement.lines, []);
        return;
      }
      const [failureLine, ...detailLines] = judgement.lines;
      assert.ok(failureLine.startsWith(FAILURE_PREFIX));
      remedies.forEach((expectedRemedy) => assertLine(detailLines, expectedRemedy));
    });
  }
});
