import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY_TEXT, LINE_FEED, TEXT_ENCODING } from '../../../scripts/testing/process-text/index.mjs';
import { GIT_DIRECTORY } from '../../../scripts/testing/repository-builders/index.mjs';
import { EVIDENCE_BASENAME } from '../core-evidence.mjs';
import { CHAIN_KIND } from '../flow-record.mjs';
import { FLOW_STORE_BASENAME } from '../flow-store.mjs';

// What the review wrappers write is spelled here on its own, the two file names and the two schemas: a reader's change must fail here, not adapt.
const RECEIPTS_FILE = 'agent-workflow-review-receipts.jsonl';
const MANIFEST_FILE_PREFIX = 'agent-workflow-finding-manifest-';
const MANIFEST_FILE_EXTENSION = '.json';
const NAME_SEPARATOR = '-';
const ROUND_PURPOSE = 'round';

export const WRAPPER_MANIFEST_SCHEMA = 1;
const WRAPPER_RECEIPT_SCHEMA = 1;
const RECEIPT_ARTIFACT = 'code';
const WRAPPER_VERSION = '0.0.0-dogfood';
const WRAPPER_FORMS = Object.freeze({
  codex: Object.freeze({
    verdict: 'ship',
    receiptFields: Object.freeze({ posture: Object.freeze({ model: 'codex-dogfood-model', effort: 'xhigh', tier: null }) }),
    findings: 'Verdict: ship\n\nNo blocking findings (codex dogfood).\n',
  }),
  agy: Object.freeze({
    verdict: 'SHIP',
    receiptFields: Object.freeze({ posture: Object.freeze({ model: 'agy-dogfood-model' }), delivery: 'inline' }),
    findings: '### Verdict\nSHIP\n\n### Blocking\nnone\n',
  }),
});
const MILLISECOND_PART = /\.\d{3}(?=Z$)/u;

const locateInGitDirectory = (root, file) => join(root, GIT_DIRECTORY, file);
const appendLine = (file, record) => appendFileSync(file, JSON.stringify(record) + LINE_FEED);

export const appendReceipt = (root, { backend, dispatchNonce: nonce, fingerprint, timestamp, verdict = WRAPPER_FORMS[backend].verdict, blocking = 0 }) => {
  const receipt = {
    schema: WRAPPER_RECEIPT_SCHEMA, artifact: RECEIPT_ARTIFACT, fresh: true, backend, verdict, grounded: true, factsHash: null,
    wrapperVersion: WRAPPER_VERSION, probe: false, ...WRAPPER_FORMS[backend].receiptFields, nonce, fingerprint,
    timestamp: timestamp.replace(MILLISECOND_PART, EMPTY_TEXT), blocking,
  };
  appendLine(locateInGitDirectory(root, RECEIPTS_FILE), receipt);
  return receipt;
};

// The manifest's digest is taken over its raw bytes, so the wrapper's field order and closing line feed are part of the form.
export const writeManifest = (root, { backend, dispatchNonce: nonce, fingerprint, findings = WRAPPER_FORMS[backend].findings }) => {
  const manifest = { schema: WRAPPER_MANIFEST_SCHEMA, backend, nonce, fingerprint, findings };
  const bytes = Buffer.from(JSON.stringify(manifest) + LINE_FEED);
  const file = MANIFEST_FILE_PREFIX + backend + NAME_SEPARATOR + nonce + MANIFEST_FILE_EXTENSION;
  writeFileSync(locateInGitDirectory(root, file), bytes);
  return bytes;
};

export const appendEvidence = (root, record) => {
  appendLine(locateInGitDirectory(root, EVIDENCE_BASENAME), record);
  return record;
};

export const readFlowRecords = (root) => readFileSync(locateInGitDirectory(root, FLOW_STORE_BASENAME), TEXT_ENCODING)
  .split(LINE_FEED).filter(Boolean).map((line) => JSON.parse(line));

export const readLastRound = (root) =>
  readFlowRecords(root).findLast(({ kind, purpose }) => kind === CHAIN_KIND && purpose === ROUND_PURPOSE);

const REMOVED_VARIABLE = /^(?:AW_|GIT_|XDG_)|^(?:NODE_TEST_CONTEXT|NODE_OPTIONS)$/u;
const GIT_CONFIGURATION_FILE = '.gitconfig';
const CONFIGURATION_DIRECTORY = 'xdg';
const NO_SYSTEM_FILE = '1';
const FIXTURE_NAME = 'T';
const FIXTURE_EMAIL = 't@e';

export const composeEnvironment = ({ home, inherited }) => ({
  ...Object.fromEntries(Object.entries({ ...process.env, ...inherited }).filter(([name]) => !REMOVED_VARIABLE.test(name))),
  HOME: home, XDG_CONFIG_HOME: join(home, CONFIGURATION_DIRECTORY),
  GIT_CONFIG_GLOBAL: join(home, GIT_CONFIGURATION_FILE), GIT_CONFIG_NOSYSTEM: NO_SYSTEM_FILE, GIT_ATTR_NOSYSTEM: NO_SYSTEM_FILE,
  GIT_AUTHOR_NAME: FIXTURE_NAME, GIT_AUTHOR_EMAIL: FIXTURE_EMAIL, GIT_COMMITTER_NAME: FIXTURE_NAME, GIT_COMMITTER_EMAIL: FIXTURE_EMAIL,
});

// The variables change in place: Node 24.24 gives a child started with no `env` the process's own ones, never an object put in place of `process.env`.
const replaceVariables = (variables) => {
  for (const name of Object.keys(process.env)) delete process.env[name];
  Object.assign(process.env, variables);
};

// The action must be synchronous: the process environment is put back as soon as it returns.
export const runInEnvironment = (environment, action) => {
  const ambient = { ...process.env };
  try {
    replaceVariables(environment);
    return action();
  } finally {
    replaceVariables(ambient);
  }
};
