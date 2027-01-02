import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { EMPTY_TEXT, SUCCESS_EXIT, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import {
  initializeRepository, makeTemporaryDirectory, removeDirectory, GIT_ABSOLUTE_DIRECTORY_OPTION, GIT_COMMAND, GIT_REVISION_COMMAND,
} from '../../../scripts/testing/repository-builders/index.mjs';
import { SPEC_SCHEMA } from '../../references/scripts/spec-schema/index.mjs';
import { RECEIPTS_BASENAME } from '../core-evidence-receipts.mjs';
import { GIT_MAX_BUFFER, stripGitLocationEnv } from '../git-env.mjs';
import { makeTree, planWith, write } from '../plan-shape-harness.test.mjs';
import { isSeedablePathToken, shellQuoteArg } from '../repo-lex.mjs';
import { getRevisionHomePath } from '../spec-check-ops.mjs';
import { main } from './cli.mjs';
import { ESSENCE_FLAG, EXIT_ACCEPT, LINE_ENDING, RECORD } from './record.mjs';

export const GIT_DIRECTORY_ARGUMENTS = Object.freeze([GIT_REVISION_COMMAND, GIT_ABSOLUTE_DIRECTORY_OPTION]);
export const RECEIPTS_VARIABLE = 'AW_REVIEW_RECEIPTS';
export const REPORT = 'report';
export const DIRECTORY_FLAG = '--cwd';
export const RECORD_BASENAME = 'agent-workflow-plan-approvals.jsonl';
const TEST_CONTEXT_VARIABLE = 'NODE_TEST_CONTEXT';
const ENVIRONMENT_PROPERTY = 'env';
const MISSING_GIT_DIRECTORY = 'git returned no path';
const TRAILING_LINE_ENDING = /\n$/u;
const SCRATCH_PREFIX = 'plan-approval-essence';
export const ESSENCE_FILENAME = 'essence.txt';
const DEFAULT_ESSENCE = 'Keep the guide current.';
const REVISED_ESSENCE = 'Improve the guide.';
const APPROVED_PLAN_GOAL = `Spec: not adopted. ${DEFAULT_ESSENCE}`;
const SPEC_FILENAME = 'guide.md';
const DRAFT_STATUS = 'status: draft';
const LIVE_STATUS = 'status: live';
const INITIAL_REVISION = 'revision: 1';
const NEXT_REVISION = 'revision: 2';
const COMMAND_FILENAME = 'cli.mjs';
export const STRUCTURE_REFUSAL = 'the plan structure does not accept; follow the findings below and check again';

const commandPath = join(import.meta.dirname, COMMAND_FILENAME);
export const approvalCommand = `node ${isSeedablePathToken(commandPath) ? commandPath : shellQuoteArg(commandPath)}`;
export const composeAcceptedLine = (plan, approval) => `plan-approval: ACCEPT — ${plan} (${approval})`;
export const composeRefusedLine = (plan, reason) => `plan-approval: REFUSE — ${plan}: ${reason}`;
export const composeErrorLine = (place, reason) => `plan-approval: ERROR — ${place}: ${reason}`;
export const composeMalformedEntryLine = (path, line) => `plan-approval: malformed entry at ${path}: line ${line}`;

export const makeRepository = (context) => initializeRepository(makeTemporaryDirectory(context));

export const approvedPlanBody = planWith({ goal: APPROVED_PLAN_GOAL });

export const specPath = SPEC_SCHEMA.storePrefix + SPEC_FILENAME;
export const FRONTMATTER = `---
type: spec
lastUpdated: 2026-11-24
scope: permanent
staleAfter: 90d
owner: none
`;
export const CONTRACT = `${FRONTMATTER}maxLines: 150
kind: spec
${DRAFT_STATUS}
${INITIAL_REVISION}
---
# Spec: guide

## Contract
- ${DEFAULT_ESSENCE}

## Scenarios
- S1 the guide is current :: unbound

## Out of scope
- Publishing.

## Module
- docs/readme.md
`;
const specRow = `R2 | modify | ${specPath} | revise the contract | ${specPath}:1`;
export const composeContractPlan = (...rows) => planWith({
  goal: `Spec: ${specPath}`,
  ledger: [specRow, ...rows].join(LINE_ENDING),
});

const readGitDirectory = (root, environment) => {
  const { status: exitCode, signal, stdout, stderr, error } = spawnSync(GIT_COMMAND, GIT_DIRECTORY_ARGUMENTS,
    { cwd: root, env: environment, encoding: TEXT_ENCODING, maxBuffer: GIT_MAX_BUFFER });
  const gitDirectory = stdout?.replace(TRAILING_LINE_ENDING, EMPTY_TEXT);
  if (!error && exitCode === SUCCESS_EXIT && gitDirectory) return gitDirectory;

  const termination = signal ? `was killed by ${signal}` : `exited ${exitCode}`;
  const diagnostic = stderr || stdout || EMPTY_TEXT;
  const failureDescription = exitCode === SUCCESS_EXIT ? MISSING_GIT_DIRECTORY : `git ${termination}${LINE_ENDING}${diagnostic}`;
  throw new Error(`cannot find the git directory at ${root}: ${error?.message ?? failureDescription}`, error ? { cause: error } : undefined);
};

export const composeCleanEnvironment = (environment) => Object.fromEntries(Object.entries(stripGitLocationEnv(environment))
  .filter(([name]) => name !== RECEIPTS_VARIABLE && name !== TEST_CONTEXT_VARIABLE));

export const mockEnvironment = (context, overrides = {}) => {
  context.mock.property(process, ENVIRONMENT_PROPERTY, { ...composeCleanEnvironment(process.env), ...overrides });
};

const resolveApprovalEnvironment = (root) => {
  const environment = stripGitLocationEnv(process.env);
  const receiptsOverride = environment[RECEIPTS_VARIABLE];
  const receiptsPath = receiptsOverride
    ? resolve(root, dirname(receiptsOverride), RECEIPTS_BASENAME)
    : join(readGitDirectory(root, environment), RECEIPTS_BASENAME);
  return { ...environment, [RECEIPTS_VARIABLE]: receiptsPath };
};

const recordApprovalWithEnvironment = (root, { planPath, essence, environment }) => {
  const scratch = makeTree(SCRATCH_PREFIX);
  try {
    write(scratch, ESSENCE_FILENAME, essence);
    const collectedStreams = { stdout: EMPTY_TEXT, stderr: EMPTY_TEXT };
    const exitCode = main([RECORD, planPath, ESSENCE_FLAG, join(scratch, ESSENCE_FILENAME)], {
      cwd: root,
      env: environment,
      stdout: (text) => { collectedStreams.stdout += text; },
      stderr: (text) => { collectedStreams.stderr += text; },
    });
    if (exitCode !== EXIT_ACCEPT) {
      throw new Error(`plan-approval record for ${planPath} exited ${exitCode}: ${collectedStreams.stderr}`);
    }
    return collectedStreams;
  } finally {
    removeDirectory(scratch);
  }
};

export const recordApprovalOfEssence = (root, { planPath, essence }) =>
  recordApprovalWithEnvironment(root, { planPath, essence, environment: resolveApprovalEnvironment(root) });

export const recordApproval = (root, planPath) => recordApprovalOfEssence(root, { planPath, essence: DEFAULT_ESSENCE });

const writePlanAndRecordApproval = (root, { planPath, body, environment }) => {
  write(root, planPath, body);
  return recordApprovalWithEnvironment(root, { planPath, essence: DEFAULT_ESSENCE, environment });
};

export const writeApprovedPlan = (root, planPath) =>
  writePlanAndRecordApproval(root, { planPath, body: approvedPlanBody, environment: resolveApprovalEnvironment(root) });

export const writeApprovedContractPlan = (root, planPath) => {
  const environment = resolveApprovalEnvironment(root);
  write(root, specPath, CONTRACT.replace(DRAFT_STATUS, LIVE_STATUS));
  write(root, getRevisionHomePath(planPath, specPath), CONTRACT.replace(DEFAULT_ESSENCE, REVISED_ESSENCE).replace(INITIAL_REVISION, NEXT_REVISION));
  return writePlanAndRecordApproval(root, { planPath, body: composeContractPlan(), environment });
};
