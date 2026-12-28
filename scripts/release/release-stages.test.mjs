import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NON_INTERACTIVE_ENV } from '../../agent-workflow-kit/tools/git-process/index.mjs';
import { GIT_COMMAND } from '../testing/repository-builders/index.mjs';
import { EXIT, liveOutcome, RELEASE_IDENTITY, stageCommand, STAGES, verifyOutcome } from './release-stages.mjs';

const REF = 'release/test';
const RECEIPT_HEAD = 'ffffffffffffffffffffffffffffffffffffffff';
const TOKEN_FILE = '/tmp/token file';
const MESSAGE_FILE = '/tmp/message file';
const NODE_COMMAND = 'node';
const UNKNOWN_STAGE = 'absent-stage';
const RECORD = Object.freeze({
  ref: REF,
  expect: Object.freeze({ memory: '7.1.3', engine: '4.4.1', kit: '10.5.1' }),
  tokenFile: TOKEN_FILE,
  messageFile: MESSAGE_FILE,
  smoke: Object.freeze([
    Object.freeze({ kind: 'line', value: 'bridge ready' }),
    Object.freeze({ kind: 'file', value: '.codex/state.json=ready' }),
  ]),
});
const RECORD_WITH_HEAD = Object.freeze({ ...RECORD, head: RECEIPT_HEAD });
const BASE_ENVIRONMENT = Object.freeze({
  KEEP: 'yes',
  GIT_TERMINAL_PROMPT: 'inherited',
  GIT_AUTHOR_NAME: 'wrong',
  GIT_AUTHOR_EMAIL: 'wrong@example.test',
  GIT_COMMITTER_NAME: 'wrong',
  GIT_COMMITTER_EMAIL: 'wrong@example.test',
});
const COMMITTER = Object.freeze({ name: 'coder-tool', email: 'coder-tools@proton.me' });
const commitIdentity = Object.freeze({
  GIT_AUTHOR_NAME: COMMITTER.name,
  GIT_AUTHOR_EMAIL: COMMITTER.email,
  GIT_COMMITTER_NAME: COMMITTER.name,
  GIT_COMMITTER_EMAIL: COMMITTER.email,
});
const EXIT_CODES = Object.freeze({ ok: 0, failed: 1, usage: 2, refusal: 3 });
const ORDERED_STAGES = Object.freeze([
  'commit', 'preflight-remote', 'push', 'smoke-candidate', 'await-ci', 'live', 'verify', 'smoke-init',
]);
const DISPATCH_ARGUMENTS = Object.freeze([
  'scripts/release/dispatch-publish.mjs', 'all', '--ref', REF,
  '--expect', 'memory=7.1.3', '--expect', 'engine=4.4.1', '--expect', 'kit=10.5.1',
  '--token-file', TOKEN_FILE,
]);
const NODE_STAGE_ROWS = Object.freeze([
  {
    title: 'preflight-remote names the ref', name: 'preflight-remote', record: RECORD,
    argv: ['scripts/release/preflight-remote.mjs', '--ref', REF],
  },
  {
    title: 'smoke-candidate takes no argument', name: 'smoke-candidate', record: RECORD,
    argv: ['scripts/release/smoke-candidate.mjs'],
  },
  {
    title: 'await-ci names the receipt head, where a mutable HEAD asks CI about another commit', name: 'await-ci', record: RECORD_WITH_HEAD,
    argv: ['scripts/release/await-ci.mjs', '--ref', REF, '--head', RECEIPT_HEAD, '--token-file', TOKEN_FILE],
  },
  {
    title: 'await-ci shows HEAD before the commit exists, where an absent head renders undefined', name: 'await-ci', record: RECORD,
    argv: ['scripts/release/await-ci.mjs', '--ref', REF, '--head', 'HEAD', '--token-file', TOKEN_FILE],
  },
  {
    title: 'live publishes', name: 'live', record: RECORD,
    argv: [...DISPATCH_ARGUMENTS, '--live'],
  },
  {
    title: 'verify dispatches nothing', name: 'verify', record: RECORD,
    argv: [...DISPATCH_ARGUMENTS, '--verify-only'],
  },
  {
    title: 'smoke-init expects the kit version and then every smoke operand in order', name: 'smoke-init', record: RECORD,
    argv: [
      'scripts/release/smoke-init.mjs', '--expect-line', 'installed v10.5.1',
      '--expect-line', 'bridge ready', '--expect-file', '.codex/state.json=ready',
    ],
  },
]);
const gitStageRows = Object.freeze([
  {
    title: 'commit keeps the message bytes and sets its identity last, where an inherited one wins', name: 'commit', record: RECORD,
    argv: ['commit', '--cleanup=verbatim', '-F', MESSAGE_FILE], identity: commitIdentity,
  },
  {
    title: 'push sends the receipt head, where a mutable HEAD sends another commit', name: 'push', record: RECORD_WITH_HEAD,
    argv: ['push', 'origin', `${RECEIPT_HEAD}:refs/heads/${REF}`], identity: {},
  },
  {
    title: 'push shows HEAD before the commit exists, where an absent head renders undefined', name: 'push', record: RECORD,
    argv: ['push', 'origin', `HEAD:refs/heads/${REF}`], identity: {},
  },
]);
const LIVE_ROWS = Object.freeze([
  [0, { status: 'pass', exit: 0 }],
  [9, { status: 'pass', exit: 9 }],
  [2, { status: 'fail', exit: 2, resumable: true }],
  [3, { status: 'fail', exit: 3, resumable: true }],
  [1, { status: 'fail', exit: 1, dispatched: 'unknown' }],
  [8, { status: 'fail', exit: 8, dispatched: 'unknown' }],
]);
const VERIFY_ROWS = Object.freeze([
  [0, false, { status: 'pass', exit: 0 }],
  [9, false, { status: 'pass', exit: 9, inconclusive: true }],
  [9, true, { status: 'fail', exit: 9 }],
  [1, false, { status: 'fail', exit: 1 }],
  [8, true, { status: 'fail', exit: 8 }],
]);

describe('release stages', () => {
  // spec:release-run/S6
  it('the stage table is closed, frozen and ordered, where a table without await-ci publishes before CI answers', () => {
    assert.deepEqual(STAGES, ORDERED_STAGES);
    assert.ok(Object.isFrozen(STAGES));
    assert.deepEqual(RELEASE_IDENTITY, COMMITTER);
  });

  for (const { title, name, record, argv } of NODE_STAGE_ROWS) {
    it(`the stage ${title}`, () => {
      assert.deepEqual(stageCommand({ name, record, baseEnv: BASE_ENVIRONMENT }), { command: NODE_COMMAND, argv, env: BASE_ENVIRONMENT });
    });
  }

  for (const { title, name, record, argv, identity } of gitStageRows) {
    it(`the stage ${title}`, () => {
      const stage = stageCommand({ name, record, baseEnv: BASE_ENVIRONMENT });
      assert.deepEqual(stage, { command: GIT_COMMAND, argv, env: { ...BASE_ENVIRONMENT, ...NON_INTERACTIVE_ENV, ...identity } });
    });
  }

  it('a stage outside the table is refused by its name, where a fallback runs another stage', () => {
    assert.throws(
      () => stageCommand({ name: UNKNOWN_STAGE, record: RECORD, baseEnv: BASE_ENVIRONMENT }),
      { message: `unknown release stage: ${UNKNOWN_STAGE}` },
    );
  });

  // spec:release-run/S11
  it('classifies live and verify exits with the two closed state tables', () => {
    assert.deepEqual(EXIT, EXIT_CODES);
    for (const [exit, expected] of LIVE_ROWS) assert.deepEqual(liveOutcome(exit), expected);
    for (const [exit, liveUnknown, expected] of VERIFY_ROWS) assert.deepEqual(verifyOutcome(exit, { liveUnknown }), expected);
    assert.ok(Object.isFrozen(EXIT));
  });
});
