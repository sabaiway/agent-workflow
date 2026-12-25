import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { skipWithoutGit } from '../../../scripts/testing/hostile-git/index.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  copyRepositoryTemplate, makeRepositoryTemplate, makeTemporaryDirectory, GIT_COMMAND, GIT_DIRECTORY, GIT_HEAD, GIT_REVISION_COMMAND, GIT_WORKING_DIRECTORY_OPTION,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { computeTreeFingerprint, EVIDENCE_SCHEMA_VERSION } from '../core-evidence.mjs';
import {
  hashBytes, AGY_BACKEND as AGY, BACKEND as CODEX, EMPTY_LIST, FIXTURE_INSTANT, REFUSAL_EXIT, USAGE_EXIT,
} from '../dispatch.test/harness.test.mjs';
import { canonicalFlowDigest, findingManifestBasename } from '../flow-record.mjs';
import { capIssue } from '../flow-round-gates.mjs';
import { appendFlowRecord, FLOW_STORE_BASENAME } from '../flow-store.mjs';
import { main } from '../flow-writer.mjs';
import { planWith as composePlan } from '../plan-shape-harness.test.mjs';
import { readShippedRobustnessLiterals } from '../robustness-literals.mjs';
import {
  appendEvidence, appendReceipt, composeEnvironment, readFlowRecords, readLastRound, runInEnvironment, writeManifest,
} from './harness.test.mjs';

const SUITE_NAME = 'flow-writer: the first-pass quality rungs';
const WALK_CASE = 'walks coverage from the common directory, never the work-tree root, and pins the off-by-one gate (spec:plan-review-loop/S30)';
const QUEUED_CASE = 'binds a queued finding to its resolved row and to either proof kind (spec:plan-review-loop/S32)';
const CAP_CASE = 'walks every fold, then enforces the item cap, the escalation and the recorded custody loss (spec:plan-review-loop/S33)';

const RUN_TITLE = 'one adopted repository with a debt row, copied for each case that queues';
const WALKS_DIRECTORY = 'walks';
const INDEBTED_DIRECTORY = 'indebted';
const QUEUED_DIRECTORY = 'queued';
const CAP_DIRECTORY = 'cap';
const LINKED_DIRECTORY = 'linked';
const LINKED_WORK_TREE_ARGUMENTS = Object.freeze(['worktree', 'add', '--quiet', '--detach']);
const PLAN_ID = 'quality-rungs-plan';
const PLAN_FILE = 'docs/plans/quality-rungs.md';
const PLAN_FRONTMATTER = `---\nplanId: ${PLAN_ID}\n---\n`;
const PLAIN_LEDGER = 'R0 | delete | gone.mjs | cleanup | —';
const CONFIGURATION_FILE = 'docs/ai/orchestration.json';
const DEBT_FILE = 'docs/debt.md';
const CONFIGURATION_TEXT = '{ "flow": { "schema": 1, "debtQueue": "docs/debt.md" } }\n';
const EMPTY_DEBT_TEXT = '# Debt queue\n';
const TRACKED_FILE = 'app.txt';
const TRACKED_TEXT = 'ok\n';
const FOLDED_TEXT = 'ok folded\n';
const STEP = '1.1';
const FIRST_ROUND = 1;
const THIRD_ROUND = 3;
const COUNCIL = Object.freeze([CODEX, AGY]);

const ADOPTION = 'adoption';
const ROUND_OPEN = 'round-open';
const ROUND_LAND = 'round-land';
const BACKEND_FLAG = '--backend';
const STEP_FLAG = '--step';
const WALK_FLAG = '--walk';
const DISPOSE_FLAG = '--dispose';
const JUSTIFICATION_FLAG = '--justification';
const FOLDED = 'folded';
const QUEUED = 'queued';
const REJECTED = 'rejected';
const ESCALATED = 'escalated';
const CUSTODY_LOST = 'custody-lost';
const RED_PROOF = 'red-proof';
const CONSULT_ATTESTATION = 'consult-attestation';
const DISPOSITION_FLAGS = Object.freeze({
  finding: '--finding', claim: '--claim', proofKind: '--proof-kind', proofDigest: '--proof-digest',
  reason: '--reason', overrideDigest: '--override-digest', receipt: '--receipt',
});
const ATTESTATION_CALL = Object.freeze(['internal-attestation', PLAN_ID, '--lens', 'correctness', '--model', 'm', '--authority', 'fixture']);
const OVERRIDE_CALL = Object.freeze(['maintainer-override', PLAN_ID, BACKEND_FLAG, CODEX, '--checkpoint-approved']);
const NONCE_FLAG = '--nonce';
const PROPOSED_FIX_FLAG = '--proposed-fix-digest';

const GIT_OPTIONS = Object.freeze({ encoding: TEXT_ENCODING, stdio: 'pipe' });
const runGit = (argumentsList) => execFileSync(GIT_COMMAND, argumentsList, GIT_OPTIONS);
const callWriter = (root, argumentsList) => main(argumentsList, { cwd: root, now: () => FIXTURE_INSTANT });
const assertAccepted = (root, argumentsList) => {
  const { code, stdout, stderr } = callWriter(root, argumentsList);
  assert.deepEqual({ code, stderr }, { code: SUCCESS_EXIT, stderr: EMPTY_TEXT });
  return stdout.split(LINE_FEED);
};
const assertRefused = (root, { argumentsList, detail, code = REFUSAL_EXIT, brokenInput = argumentsList }) => assert.deepEqual(
  { brokenInput, ...callWriter(root, argumentsList) },
  { brokenInput, code, stdout: EMPTY_TEXT, stderr: `flow-writer: ${detail}` },
);

const composeRoundOpening = (backends, ...options) =>
  [ROUND_OPEN, PLAN_ID, ...backends.flatMap((backend) => [BACKEND_FLAG, backend]), ...options];
const composeDisposition = (action, operands) =>
  [ROUND_LAND, PLAN_ID, DISPOSE_FLAG, action, ...Object.entries(operands).flatMap(([name, operand]) => [DISPOSITION_FLAGS[name], operand])];
const composeWalkAttestation = (operand) => [...ATTESTATION_CALL, WALK_FLAG, operand];

const adoptRepository = (directory, { ledger = PLAIN_LEDGER, debt = EMPTY_DEBT_TEXT, files = EMPTY_LIST }) => {
  const root = makeRepositoryTemplate({
    directory,
    runner: runGit,
    files: [
      { relativePath: CONFIGURATION_FILE, text: CONFIGURATION_TEXT },
      { relativePath: DEBT_FILE, text: debt },
      { relativePath: PLAN_FILE, text: PLAN_FRONTMATTER + composePlan({ ledger }) },
      { relativePath: TRACKED_FILE, text: TRACKED_TEXT },
      ...files,
    ],
  });
  assertAccepted(root, [ADOPTION, PLAN_FILE]);
  return root;
};
const openFirstRound = (root, backends) => assertAccepted(root, composeRoundOpening(backends, STEP_FLAG, STEP));

const answerDispatch = (root, delivery) => ({ receipt: appendReceipt(root, delivery), manifestBytes: writeManifest(root, delivery) });
const landRound = (root, answers = {}) => {
  const round = readLastRound(root);
  const deliveries = Object.fromEntries(round.dispatches.map((dispatch) =>
    [dispatch.backend, answerDispatch(root, { ...round, ...dispatch, ...answers[dispatch.backend] })]));
  assertAccepted(root, [ROUND_LAND, PLAN_ID]);
  return deliveries;
};

const WALK_FILE = 'aw-walk.json';
const attestWalk = (root, rows) => {
  const { version: listVersion } = readShippedRobustnessLiterals();
  writeFileSync(join(root, GIT_DIRECTORY, WALK_FILE), JSON.stringify({ listVersion, rows }));
  assertAccepted(root, composeWalkAttestation(WALK_FILE));
  return readFlowRecords(root).at(-1);
};
const composeMissingWalk = ({ round, base }, fingerprint) =>
  `round-open round ${round + 1} requires an authoritative walk for round ${round} at {planId=${PLAN_ID}, cycle=1, stepId=${STEP}, `
  + `round=${round}, base=${base}, fingerprint=${fingerprint}}; recovery: internal-attestation ${PLAN_ID} --walk <file> `
  + 'at the current tree, or --justification <text>';
const JUSTIFICATION_DEMAND = '; the over-cap mint requires an explicit non-empty --justification <text> '
  + '(Decision 8 — recorded and self-servable, never a wait-for-maintainer)';
const assertWalkOwed = (root, { round, backends = COUNCIL }) => assertRefused(root, {
  argumentsList: composeRoundOpening(backends),
  detail: composeMissingWalk(round, computeTreeFingerprint(root)) + JUSTIFICATION_DEMAND,
});

const RED_TEST = 'app.txt#red case';
const readHead = (root) => runGit([GIT_WORKING_DIRECTORY_OPTION, root, GIT_REVISION_COMMAND, GIT_HEAD]).trim();
const composeRedProof = (root, overrides) => ({
  schema: EVIDENCE_SCHEMA_VERSION, kind: RED_PROOF, testId: RED_TEST, file: TRACKED_FILE,
  fileHash: hashBytes(readFileSync(join(root, TRACKED_FILE))), runs: 1, reds: 1,
  base: readHead(root),
  fingerprint: computeTreeFingerprint(root), timestamp: readLastRound(root).timestamp, ...overrides,
});

const TAGGED_ROW = Object.freeze({ id: 'R1', class: 'git-location', checked: 'yes' });
const PRESENT_ROW = Object.freeze({ id: 'R2', class: 'git-read-flags', checked: 'yes' });
const EXTRA_ROW = Object.freeze({ id: 'R3', class: 'spawn-outcome', checked: 'an entry for no judged row' });
const WALK_ROWS = Object.freeze([TAGGED_ROW, PRESENT_ROW, EXTRA_ROW]);
const WALK_LEDGER = 'R1 | modify | src/location.mjs | robust:git-location | src/location.mjs:1\n'
  + 'R2 | modify | src/read.mjs | untagged | src/read.mjs:1';
const WALK_SOURCES = Object.freeze([
  Object.freeze({ relativePath: 'src/location.mjs', text: 'export const location = 1;\n' }),
  Object.freeze({ relativePath: 'src/read.mjs', text: '--no-textconv\n' }),
]);
const UNSAFE_PATH = '--walk must be a safe forward-slash relative path without an empty, "." or ".." segment (got ';
const OUTSIDE_FILE = '../outside.json';
const ABSENT_FILE = 'absent.json';
const WALK_DIRECTORY = 'walk-dir';
const WALK_LINK = 'link.json';
const OVERSIZED_BYTE_COUNT = 65_537;
const INVALID_ENCODING_BYTE = 0xff;
const FOREIGN_LIST_VERSION = 999;
const NOT_A_STRING = 1;
const FILLER = 'x';
const FOREIGN_CHAIN = `plan "${PLAN_ID}"'s chain is owned by "main" (a foreign worktree) — chain records are minted from their own worktree only (#57)`;
const WALK_LIFT_REASON = 'round-2 walk was unavailable';

const composeWalkFileRows = (listVersion) => [
  { file: 'large.json', contents: FILLER.repeat(OVERSIZED_BYTE_COUNT), detail: '--walk "large.json" is over 64 KiB' },
  { file: 'encoding.json', contents: Buffer.from([INVALID_ENCODING_BYTE]), detail: '--walk "encoding.json" is malformed UTF-8' },
  { file: 'syntax.json', contents: '{', detail: '--walk "syntax.json" is malformed JSON' },
  {
    file: 'stray.json', contents: JSON.stringify({ listVersion, rows: WALK_ROWS, stray: true }),
    detail: '--walk "stray.json" has unknown key "stray"',
  },
  {
    file: 'checked.json', contents: JSON.stringify({ listVersion, rows: [{ ...TAGGED_ROW, checked: NOT_A_STRING }, PRESENT_ROW] }),
    detail: '--walk walk checked for R1:git-location must be a non-empty string',
  },
  {
    file: 'version.json', contents: JSON.stringify({ listVersion: FOREIGN_LIST_VERSION, rows: WALK_ROWS }),
    detail: `--walk walk listVersion 999 does not match shipped listVersion ${listVersion}`,
  },
  {
    file: 'present.json', contents: JSON.stringify({ listVersion, rows: [TAGGED_ROW] }),
    detail: '--walk walk is missing non-empty checked for R2:git-read-flags',
  },
  {
    file: 'tagged.json', contents: JSON.stringify({ listVersion, rows: [PRESENT_ROW] }),
    detail: '--walk walk is missing non-empty checked for R1:git-location',
  },
];

const checkWalkOperands = (root) => {
  const commonDirectory = join(root, GIT_DIRECTORY);
  const absolutePath = join(commonDirectory, ABSENT_FILE);
  const { version: listVersion } = readShippedRobustnessLiterals();
  const fileRows = composeWalkFileRows(listVersion);
  mkdirSync(join(commonDirectory, WALK_DIRECTORY));
  for (const { file, contents } of fileRows) writeFileSync(join(commonDirectory, file), contents);
  writeFileSync(join(root, WALK_FILE), JSON.stringify({ listVersion, rows: [TAGGED_ROW, PRESENT_ROW] }));
  symlinkSync(join(root, WALK_FILE), join(commonDirectory, WALK_LINK));
  const rows = [
    { file: absolutePath, detail: `${UNSAFE_PATH}"${absolutePath}")` },
    { file: OUTSIDE_FILE, detail: `${UNSAFE_PATH}"../outside.json")` },
    { file: ABSENT_FILE, detail: '--walk "absent.json" is absent' },
    { file: WALK_FILE, detail: '--walk "aw-walk.json" is absent' },
    { file: WALK_LINK, detail: '--walk "link.json" resolves to another location outside the git common dir' },
    { file: WALK_DIRECTORY, detail: '--walk "walk-dir" is a non-regular directory' },
    ...fileRows,
  ];
  for (const { file, detail } of rows) assertRefused(root, { argumentsList: composeWalkAttestation(file), detail, code: USAGE_EXIT });
};

const checkRecordedWalk = (root, attestation) => {
  const { version: listVersion } = readShippedRobustnessLiterals();
  const { round, fingerprint, walk } = attestation;
  assert.deepEqual({ round, fingerprint, walk }, {
    round: FIRST_ROUND, fingerprint: computeTreeFingerprint(root),
    walk: { listVersion, rows: WALK_ROWS, uncovered: [{ id: 'R2', class: 'git-read-flags' }] },
  });
};

const checkForeignWorkTree = (root, linkedRoot) => {
  runGit([GIT_WORKING_DIRECTORY_OPTION, root, ...LINKED_WORK_TREE_ARGUMENTS, linkedRoot]);
  const recordsBefore = readFlowRecords(root);
  assertRefused(linkedRoot, { argumentsList: composeWalkAttestation(WALK_FILE), detail: FOREIGN_CHAIN });
  assert.deepEqual(readFlowRecords(root), recordsBefore);
};

const checkWalkLift = (root) => {
  const secondRound = readLastRound(root);
  assertWalkOwed(root, { round: secondRound, backends: [CODEX] });
  const report = assertAccepted(root, composeRoundOpening([CODEX], JUSTIFICATION_FLAG, WALK_LIFT_REASON));
  const lift = `  justification (Decision 8, walk lift trail — ${WALK_LIFT_REASON}; `
    + `${composeMissingWalk(secondRound, computeTreeFingerprint(root))}; the ABSENCE of that walk-carrying attestation `
    + "is the lift's trail; the record above is the durable trail)";
  assert.deepEqual(report.filter((line) => line.includes(WALK_LIFT_REASON)), [lift]);
  assert.equal(readLastRound(root).round, THIRD_ROUND);
};

const checkWalks = (home) => {
  const root = adoptRepository(join(home, WALKS_DIRECTORY), { ledger: WALK_LEDGER, files: WALK_SOURCES });
  openFirstRound(root, COUNCIL);
  landRound(root);
  checkWalkOperands(root);
  checkRecordedWalk(root, attestWalk(root, WALK_ROWS));
  checkForeignWorkTree(root, join(home, LINKED_DIRECTORY));
  assertAccepted(root, composeRoundOpening(COUNCIL));
  landRound(root);
  checkWalkLift(root);
};

const DEBT_CLAIM = 'every queued finding binds its row and proof';
const DEBT_TITLE = '- **DOGFOOD-DEBT — queued.**';
const DEBT_ROW = `${DEBT_TITLE}\n  - invariant: ${DEBT_CLAIM}\n  - origin: app.txt:1\n  - narrow fix: bind this finding\n`
  + '  - proof: app.txt#red case\n  - residual exposure: general callers remain - not live\n';
const UNCLAIMED_INVARIANT = 'an invariant no debt row states';
const UNCLAIMED_REFUSAL = 'fold-scope: REFUSE new-invariant-row-absent — "an invariant no debt row states"\n'
  + '  no queue row carries this literal.\n'
  + '  a deferral owes a row carrying all five fields: invariant, origin, narrow fix, proof, residual exposure, that exposure declared NOT live.\n'
  + '  if the exposure IS live, this is not a deferral at all — it is --class blocking.';
const UNBOUND_RED_PROOF = 'the red-proof does not bind the round head base, the current tree and the resolved queue row proof';
const FOREIGN_CONSULT = 'the consult-attestation proof is not bound to this round, landed dispatch and quoted finding';
const UNBOUND_CONSULT = 'consult-attestation proposedFixDigest does not equal sha256(itemDigest + "\\n" + claim)';
const FIRST_ITEM = '[blocker] first item';
const SECOND_ITEM = '[major] second item';
const VETO = Object.freeze({ verdict: 'revise', blocking: 2, findings: `${FIRST_ITEM}\n${SECOND_ITEM}\nVerdict: revise\n` });
const BASE_CHARACTER = 'b';
const DIGEST_CHARACTER = 'd';
const BASE_LENGTH = 40;
const DIGEST_LENGTH = 64;
const UNDISPATCHED_NONCE = 'a-nonce-no-dispatch-carries';
const foreignDigest = DIGEST_CHARACTER.repeat(DIGEST_LENGTH);
const unboundRedProofs = Object.freeze([
  Object.freeze({ base: BASE_CHARACTER.repeat(BASE_LENGTH) }),
  Object.freeze({ testId: 'app.txt#a case the row never names' }),
  Object.freeze({ fingerprint: foreignDigest }),
]);
const READ_OUTCOME = 'ok';
const RETIRED_FLAGS = Object.freeze(['--debt-id', '--debt-digest']);
const uncoveredItemsRefusal = `uncovered blocking items:\n${hashBytes(FIRST_ITEM)}  ${FIRST_ITEM}\n${hashBytes(SECOND_ITEM)}  ${SECOND_ITEM}\n`
  + 'recovery: round-land --dispose <folded|queued|rejected|escalated> --finding <the item text> on the SAME tree';

const composeQueuedCall = ({ finding, proofKind, proof, claim = DEBT_CLAIM }) =>
  composeDisposition(QUEUED, { finding, claim, proofKind, proofDigest: canonicalFlowDigest(proof) });
const composeQueuedEntry = ({ finding, proofKind, proof }) => ({
  findingDigest: hashBytes(finding), action: QUEUED, debtId: DEBT_TITLE, debtDigest: hashBytes(DEBT_ROW),
  claim: DEBT_CLAIM, proofKind, proofDigest: canonicalFlowDigest(proof),
});
const composeFixDigest = (finding) => hashBytes(`${hashBytes(finding)}${LINE_FEED}${DEBT_CLAIM}`);
const attestConsult = (root, { backend, dispatchNonce, proposedFixDigest }) => {
  assertAccepted(root, [CONSULT_ATTESTATION, PLAN_ID, BACKEND_FLAG, backend, NONCE_FLAG, dispatchNonce, PROPOSED_FIX_FLAG, proposedFixDigest]);
  return readFlowRecords(root).at(-1);
};

const locateStore = (root) => join(root, GIT_DIRECTORY, FLOW_STORE_BASENAME);
const checkQueuedRefusals = (root, queued) => {
  const storeBytes = readFileSync(locateStore(root));
  for (const flag of RETIRED_FLAGS) {
    const argumentsList = [...composeQueuedCall(queued), flag, DEBT_TITLE];
    assertRefused(root, { argumentsList, detail: `unknown argument "${flag}"`, code: USAGE_EXIT });
  }
  assertRefused(root, { argumentsList: composeQueuedCall({ ...queued, claim: UNCLAIMED_INVARIANT }), detail: UNCLAIMED_REFUSAL });
  assert.deepEqual(readFileSync(locateStore(root)), storeBytes);
};

const checkUnboundRedProofs = (root) => {
  for (const brokenInput of unboundRedProofs) {
    const proof = appendEvidence(root, composeRedProof(root, brokenInput));
    assertRefused(root, {
      argumentsList: composeQueuedCall({ finding: FIRST_ITEM, proofKind: RED_PROOF, proof }), detail: UNBOUND_RED_PROOF, brokenInput,
    });
  }
};

const composeRedProofQueue = (root, { finding, base }) =>
  ({ finding, proofKind: RED_PROOF, proof: appendEvidence(root, composeRedProof(root, { base })) });
const queueWithRedProof = (root, queued) => {
  const report = assertAccepted(root, composeQueuedCall(queued));
  assert.equal(report.at(-1), `  disposition queued findingDigest=${hashBytes(FIRST_ITEM)}`);
};

// The writer mints a consult for the open round alone, so one of another round is laid in the store as a line.
const checkConsultOfAnotherRound = (root, queued) => {
  const proof = { ...queued.proof, round: queued.proof.round + 1 };
  appendFileSync(locateStore(root), JSON.stringify(proof) + LINE_FEED);
  const storeBytes = readFileSync(locateStore(root));
  assertRefused(root, { argumentsList: composeQueuedCall({ ...queued, proof }), detail: FOREIGN_CONSULT });
  assert.deepEqual(readFileSync(locateStore(root)), storeBytes);
};

const queueWithConsult = (root) => {
  const { fingerprint, dispatches: [{ dispatchNonce }] } = readLastRound(root);
  const proposedFixDigest = composeFixDigest(SECOND_ITEM);
  const composeQueue = (consult) => ({ finding: SECOND_ITEM, proofKind: CONSULT_ATTESTATION, proof: attestConsult(root, { backend: CODEX, ...consult }) });
  writeManifest(root, { backend: CODEX, dispatchNonce: UNDISPATCHED_NONCE, fingerprint, findings: VETO.findings });
  const foreign = composeQueue({ dispatchNonce: UNDISPATCHED_NONCE, proposedFixDigest });
  assertRefused(root, { argumentsList: composeQueuedCall(foreign), detail: FOREIGN_CONSULT });
  const unbound = composeQueue({ dispatchNonce, proposedFixDigest: foreignDigest });
  assertRefused(root, { argumentsList: composeQueuedCall(unbound), detail: UNBOUND_CONSULT });
  const queued = composeQueue({ dispatchNonce, proposedFixDigest });
  checkConsultOfAnotherRound(root, queued);
  assertAccepted(root, composeQueuedCall(queued));
  return queued;
};

const checkPreRungEntries = (round, { receipt, manifestBytes }) => {
  const [{ receiptDigest }] = round.dispatches;
  const judgeCap = (dispositions) => capIssue({
    heads: [round, { ...round, round: round.round + 1, dispositions }],
    receipts: new Map([[receiptDigest, receipt]]),
    readManifest: () => ({ outcome: READ_OUTCOME, bytes: manifestBytes, manifest: JSON.parse(manifestBytes) }),
  });
  const preRungEntries = round.dispositions.map(({ findingDigest, action, debtId, debtDigest }) => ({ findingDigest, action, debtId, debtDigest }));
  assert.deepEqual(judgeCap(round.dispositions), { issue: null, advisories: [] });
  assert.deepEqual(judgeCap(preRungEntries), { issue: uncoveredItemsRefusal, advisories: [] });
};

const copyIndebtedRepository = (home, directory) =>
  copyRepositoryTemplate({ template: join(home, INDEBTED_DIRECTORY), directory: join(home, directory), runner: runGit });

const checkQueuedFindings = (home) => {
  const root = copyIndebtedRepository(home, QUEUED_DIRECTORY);
  openFirstRound(root, [CODEX]);
  const { [CODEX]: delivery } = landRound(root, { [CODEX]: VETO });
  checkUnboundRedProofs(root);
  const { base } = readLastRound(root);
  const queuedWithRedProof = composeRedProofQueue(root, { finding: FIRST_ITEM, base });
  checkQueuedRefusals(root, queuedWithRedProof);
  queueWithRedProof(root, queuedWithRedProof);
  const queued = [queuedWithRedProof, queueWithConsult(root)];
  const round = readLastRound(root);
  assert.deepEqual(round.dispositions, queued.map(composeQueuedEntry));
  checkPreRungEntries(round, delivery);
};

const SHIP_ITEM = '1. ship-side item';
const SHIP_WITH_AN_ITEM = Object.freeze({ findings: `### Verdict\nSHIP\n\n### Blocking\n${SHIP_ITEM}\n` });
const VETOED_ROUND = Object.freeze({ [CODEX]: VETO, [AGY]: SHIP_WITH_AN_ITEM });
const REJECTION_REASON = 'not a defect on this axis';
const SHIP_QUOTE = 'SHIP';
const OTHER_SHIP_QUOTE = 'none';
const CONSULTED_SHIP_QUOTE = '### Blocking';
const EMPTY_COMMIT_ARGUMENTS = Object.freeze(['commit', '--quiet', '--allow-empty', '--message', 'a commit after the round opened']);
const MISSING_MANIFEST = 'absent';
const NOT_A_VETO = 'the raiser did not veto this receipt — dispose it as folded, queued or rejected';
const NO_LOSS = 'no loss to record — this receipt manifest reads cleanly and matches its landed digest';
const LOSS_ALREADY_RECORDED = 'this receipt already has a custody-lost disposition';

const rejectFinding = (root, finding) => assertAccepted(root, composeDisposition(REJECTED, { finding, reason: REJECTION_REASON }));

const checkFoldWalk = (root) => {
  const round = readLastRound(root);
  assertAccepted(root, ATTESTATION_CALL);
  assertWalkOwed(root, { round });
  attestWalk(root, EMPTY_LIST);
  writeFileSync(join(root, TRACKED_FILE), FOLDED_TEXT);
  const fingerprint = computeTreeFingerprint(root);
  assert.notEqual(fingerprint, round.fingerprint);
  assertWalkOwed(root, { round });
  attestWalk(root, EMPTY_LIST);
  assertAccepted(root, composeRoundOpening(COUNCIL));
  const { round: openedRound, fingerprint: openedFingerprint } = readLastRound(root);
  assert.deepEqual({ openedRound, openedFingerprint }, { openedRound: round.round + 1, openedFingerprint: fingerprint });
};

const checkItemCap = (root) => {
  attestWalk(root, EMPTY_LIST);
  assertRefused(root, { argumentsList: composeRoundOpening(COUNCIL), detail: uncoveredItemsRefusal });
};

// The override command refuses a ship verdict, while the store admits a well-formed record of one.
const checkOverrideOfAShip = (root, override) => {
  const { receiptDigest } = readLastRound(root).dispatches.find(({ backend }) => backend === AGY);
  const record = { ...override, backend: AGY, verdict: SHIP_QUOTE, vetoReceiptDigest: receiptDigest };
  appendFlowRecord({ cwd: root, record });
  const overrideDigest = canonicalFlowDigest(record);
  assertRefused(root, { argumentsList: composeDisposition(ESCALATED, { finding: SHIP_ITEM, overrideDigest }), detail: NOT_A_VETO });
};

const checkEscalation = (root) => {
  assertAccepted(root, OVERRIDE_CALL);
  const override = readFlowRecords(root).at(-1);
  const overrideDigest = canonicalFlowDigest(override);
  assertAccepted(root, composeDisposition(ESCALATED, { finding: FIRST_ITEM, overrideDigest }));
  assertRefused(root, { argumentsList: composeDisposition(ESCALATED, { finding: SHIP_ITEM, overrideDigest }), detail: NOT_A_VETO });
  checkOverrideOfAShip(root, override);
  rejectFinding(root, SHIP_ITEM);
  const proofDigest = canonicalFlowDigest(appendEvidence(root, composeRedProof(root)));
  assertAccepted(root, composeDisposition(FOLDED, { finding: SECOND_ITEM, proofKind: RED_PROOF, proofDigest }));
  assert.deepEqual(readLastRound(root).dispositions, [
    { findingDigest: hashBytes(FIRST_ITEM), action: ESCALATED, overrideDigest },
    { findingDigest: hashBytes(SHIP_ITEM), action: REJECTED, reason: REJECTION_REASON },
    { findingDigest: hashBytes(SECOND_ITEM), action: FOLDED, proofKind: RED_PROOF, proofDigest },
  ]);
};

const composeConsultedShipQuote = (root, { dispatchNonce }) => {
  const consult = { backend: AGY, dispatchNonce, proposedFixDigest: composeFixDigest(CONSULTED_SHIP_QUOTE) };
  return { finding: CONSULTED_SHIP_QUOTE, proofKind: CONSULT_ATTESTATION, proof: attestConsult(root, consult) };
};
const moveTreeAndHead = (root) => {
  runGit([GIT_WORKING_DIRECTORY_OPTION, root, ...EMPTY_COMMIT_ARGUMENTS]);
  writeFileSync(join(root, TRACKED_FILE), TRACKED_TEXT);
};

const checkCustodyLoss = (root) => {
  const { dispatches, base } = readLastRound(root);
  const [lost, intact] = COUNCIL.map((name) => dispatches.find(({ backend }) => backend === name));
  const { receiptDigest, findingManifestDigest } = lost;
  unlinkSync(join(root, GIT_DIRECTORY, findingManifestBasename(CODEX, lost.dispatchNonce)));
  const consulted = composeConsultedShipQuote(root, intact);
  moveTreeAndHead(root);
  const unbound = composeRedProofQueue(root, { finding: SHIP_QUOTE, base: readHead(root) });
  const queued = composeRedProofQueue(root, { finding: SHIP_QUOTE, base });
  const recordLoss = composeDisposition(CUSTODY_LOST, { receipt: receiptDigest });
  assertRefused(root, {
    argumentsList: composeQueuedCall(queued),
    detail: 'the landed manifest is no longer cleanly readable or no longer matches findingManifestDigest; record custody-lost for the broken '
      + `carrier before any quote-bearing disposition: round-land --dispose custody-lost --receipt ${receiptDigest}`,
  });
  assertRefused(root, { argumentsList: composeDisposition(CUSTODY_LOST, { receipt: intact.receiptDigest }), detail: NO_LOSS });
  assert.equal(assertAccepted(root, recordLoss).at(-1), `  disposition custody-lost receiptDigest=${receiptDigest}`);
  assertRefused(root, { argumentsList: recordLoss, detail: LOSS_ALREADY_RECORDED });
  assertRefused(root, { argumentsList: composeQueuedCall(unbound), detail: UNBOUND_RED_PROOF });
  assertAccepted(root, composeQueuedCall(queued));
  rejectFinding(root, OTHER_SHIP_QUOTE);
  assertAccepted(root, composeQueuedCall(consulted));
  assert.deepEqual(readLastRound(root).dispositions, [
    { action: CUSTODY_LOST, receiptDigest, findingManifestDigest, reason: MISSING_MANIFEST },
    composeQueuedEntry(queued),
    { findingDigest: hashBytes(OTHER_SHIP_QUOTE), action: REJECTED, reason: REJECTION_REASON },
    composeQueuedEntry(consulted),
  ]);
};

const checkCap = (home) => {
  const root = copyIndebtedRepository(home, CAP_DIRECTORY);
  openFirstRound(root, COUNCIL);
  landRound(root, VETOED_ROUND);
  rejectFinding(root, FIRST_ITEM);
  rejectFinding(root, SECOND_ITEM);
  checkFoldWalk(root);
  landRound(root, VETOED_ROUND);
  checkItemCap(root);
  checkEscalation(root);
  assertAccepted(root, composeRoundOpening(COUNCIL));
  landRound(root);
  checkCustodyLoss(root);
};

const cases = [
  [WALK_CASE, checkWalks],
  [QUEUED_CASE, checkQueuedFindings],
  [CAP_CASE, checkCap],
];

describe(SUITE_NAME, { skip: skipWithoutGit }, () => {
  it(RUN_TITLE, async (context) => {
    const home = makeTemporaryDirectory(context);
    const environment = composeEnvironment({ home });
    runInEnvironment(environment, () => adoptRepository(join(home, INDEBTED_DIRECTORY), { debt: DEBT_ROW }));
    for (const [name, check] of cases) await context.test(name, () => runInEnvironment(environment, () => check(home)));
  });
});
