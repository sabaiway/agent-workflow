import { GIT_COMMAND, NON_INTERACTIVE_ENV } from '../../agent-workflow-kit/tools/git-process/index.mjs';

const COMMIT_STAGE = 'commit';
const PREFLIGHT_STAGE = 'preflight-remote';
const PUSH_STAGE = 'push';
const SMOKE_CANDIDATE_STAGE = 'smoke-candidate';
const AWAIT_CI_STAGE = 'await-ci';
const LIVE_STAGE = 'live';
const VERIFY_STAGE = 'verify';
const SMOKE_INIT_STAGE = 'smoke-init';

const NODE_COMMAND = 'node';
const PREFLIGHT_SCRIPT = 'scripts/release/preflight-remote.mjs';
const SMOKE_CANDIDATE_SCRIPT = 'scripts/release/smoke-candidate.mjs';
const AWAIT_CI_SCRIPT = 'scripts/release/await-ci.mjs';
const DISPATCH_SCRIPT = 'scripts/release/dispatch-publish.mjs';
const SMOKE_INIT_SCRIPT = 'scripts/release/smoke-init.mjs';

const COMMIT_ARGUMENTS = Object.freeze(['commit', '--cleanup=verbatim', '-F']);
const PUSH_ARGUMENTS = Object.freeze(['push', 'origin']);
const BRANCH_REFERENCE_PREFIX = 'refs/heads/';
const UNCOMMITTED_HEAD = 'HEAD';
const ALL_PACKAGES = 'all';
const DISPATCHED_PACKAGES = Object.freeze(['memory', 'engine', 'kit']);
const REF_FLAG = '--ref';
const HEAD_FLAG = '--head';
const EXPECT_FLAG = '--expect';
const TOKEN_FILE_FLAG = '--token-file';
const LIVE_FLAG = '--live';
const VERIFY_ONLY_FLAG = '--verify-only';
const SMOKE_FLAGS = Object.freeze({ line: '--expect-line', file: '--expect-file' });
const INSTALLED_LINE_OPENING = 'installed v';

const PASSED = 'pass';
const FAILED = 'fail';
const UNKNOWN_DISPATCH = 'unknown';

export const INCONCLUSIVE_EXIT = 9;

export const STAGES = Object.freeze([
  COMMIT_STAGE,
  PREFLIGHT_STAGE,
  PUSH_STAGE,
  SMOKE_CANDIDATE_STAGE,
  AWAIT_CI_STAGE,
  LIVE_STAGE,
  VERIFY_STAGE,
  SMOKE_INIT_STAGE,
]);

export const RELEASE_IDENTITY = Object.freeze({
  name: 'coder-tool',
  email: 'coder-tools@proton.me',
});

export const EXIT = Object.freeze({ ok: 0, failed: 1, usage: 2, refusal: 3 });

const buildGitEnvironment = (baseEnv) => ({ ...baseEnv, ...NON_INTERACTIVE_ENV });

const buildIdentityEnvironment = (baseEnv) => ({
  ...buildGitEnvironment(baseEnv),
  GIT_AUTHOR_NAME: RELEASE_IDENTITY.name,
  GIT_AUTHOR_EMAIL: RELEASE_IDENTITY.email,
  GIT_COMMITTER_NAME: RELEASE_IDENTITY.name,
  GIT_COMMITTER_EMAIL: RELEASE_IDENTITY.email,
});

const nameReleasedCommit = (record) => record.head ?? UNCOMMITTED_HEAD;

const buildPushArguments = (record) => [
  ...PUSH_ARGUMENTS,
  `${nameReleasedCommit(record)}:${BRANCH_REFERENCE_PREFIX}${record.ref}`,
];

const buildAwaitCiArguments = (record) => [
  AWAIT_CI_SCRIPT, REF_FLAG, record.ref, HEAD_FLAG, nameReleasedCommit(record), TOKEN_FILE_FLAG, record.tokenFile,
];

const buildDispatchArguments = (record, modeFlag) => [
  DISPATCH_SCRIPT,
  ALL_PACKAGES,
  REF_FLAG,
  record.ref,
  ...DISPATCHED_PACKAGES.flatMap((packageName) => [EXPECT_FLAG, `${packageName}=${record.expect[packageName]}`]),
  TOKEN_FILE_FLAG,
  record.tokenFile,
  modeFlag,
];

const buildSmokeArguments = (record) => [
  SMOKE_INIT_SCRIPT,
  SMOKE_FLAGS.line,
  `${INSTALLED_LINE_OPENING}${record.expect.kit}`,
  ...record.smoke.flatMap((entry) => [SMOKE_FLAGS[entry.kind], entry.value]),
];

export const stageCommand = ({ name, record, baseEnv = {} }) => {
  const buildNodeCommand = (argv) => ({ command: NODE_COMMAND, argv, env: { ...baseEnv } });
  switch (name) {
    case COMMIT_STAGE:
      return { command: GIT_COMMAND, argv: [...COMMIT_ARGUMENTS, record.messageFile], env: buildIdentityEnvironment(baseEnv) };
    case PREFLIGHT_STAGE:
      return buildNodeCommand([PREFLIGHT_SCRIPT, REF_FLAG, record.ref]);
    case PUSH_STAGE:
      return { command: GIT_COMMAND, argv: buildPushArguments(record), env: buildGitEnvironment(baseEnv) };
    case SMOKE_CANDIDATE_STAGE:
      return buildNodeCommand([SMOKE_CANDIDATE_SCRIPT]);
    case AWAIT_CI_STAGE:
      return buildNodeCommand(buildAwaitCiArguments(record));
    case LIVE_STAGE:
      return buildNodeCommand(buildDispatchArguments(record, LIVE_FLAG));
    case VERIFY_STAGE:
      return buildNodeCommand(buildDispatchArguments(record, VERIFY_ONLY_FLAG));
    case SMOKE_INIT_STAGE:
      return buildNodeCommand(buildSmokeArguments(record));
    default:
      throw new Error(`unknown release stage: ${name}`);
  }
};

export const liveOutcome = (exit) => {
  if (exit === EXIT.ok || exit === INCONCLUSIVE_EXIT) return { status: PASSED, exit };
  if (exit === EXIT.usage || exit === EXIT.refusal) return { status: FAILED, exit, resumable: true };
  return { status: FAILED, exit, dispatched: UNKNOWN_DISPATCH };
};

export const verifyOutcome = (exit, { liveUnknown = false } = {}) => {
  if (exit === EXIT.ok) return { status: PASSED, exit };
  if (exit === INCONCLUSIVE_EXIT && !liveUnknown) return { status: PASSED, exit, inconclusive: true };
  return { status: FAILED, exit };
};
