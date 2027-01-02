import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPEC_SCHEMA, readSpecDocument } from '../../references/scripts/spec-schema/index.mjs';
import { resolveReceiptsPath } from '../core-evidence-receipts.mjs';
import { canonicalFlowDigest } from '../flow-record-identity.mjs';
import { isHex64 } from '../flow-vocabulary.mjs';
import { readRegularFileNoFollow } from '../fs-read-nofollow.mjs';
import { checkStoryStart } from '../plan-shape-ownership.mjs';
import { judgePlan, readPlanDocument } from '../plan-shape-facts.mjs';
import { escapeForDisplay, isSeedablePathToken, lexicalRepoRelative, shellQuoteArg } from '../repo-lex.mjs';
import { getRevisionHomePath } from '../spec-check-ops.mjs';
import { createStoreAppendLane } from '../store-append.mjs';
import { APPROVAL_RECORD_BASENAME, approvedParts, composeEntry, digestContract, digestPlan, findMatch, parseEntries } from './entries.mjs';

const RECORD = 'record';
const CHECK = 'check';
const REPORT = 'report';
const ESSENCE_FLAG = '--essence-file';
const DIGEST_FLAG = '--digest';
const DIRECTORY_FLAG = '--cwd';
const EXIT_ACCEPT = 0;
const EXIT_REFUSE = 1;
const EXIT_USAGE = 2;
const LINE_ENDING = '\n';

const COMMAND_FILENAME = './cli.mjs';
const LOCK_SUFFIX = '.lock';
const EMPTY_TEXT = '';
const REASON_SEPARATOR = '; ';
const FLAG_PREFIX = '-';
const STRING_TYPE = 'string';
const APPROVAL_ORIGIN = 'approval';
const PROVISION_ORIGIN = 'provision';
const CONTRACT_VERBS = Object.freeze(['create', 'modify']);
const NAVIGATOR_KIND = 'index';
const READ_OK = 'ok';
const READ_ABSENT = 'absent';
const START_REFUSED = 'start-refused';
const OWN_FIELD = 'own';
const DATE_SEPARATOR = '-';
const DATE_PADDING = '0';
const YEAR_WIDTH = 4;
const DAY_MONTH_WIDTH = 2;

const NO_GIT_DIRECTORY = 'no git directory for the approval record';
const INVALID_OPERAND = 'invalid plan operand or approval digest';
const STRUCTURE_REFUSAL = 'the plan structure does not accept; follow the findings below and check again';
const FIX_CONTRACT = 'fix the contract and check again';
const NO_START_GROUND = 'approval entry needs its start ground';
const TWIN_RECORDED = 'approval already recorded for this plan';

const commandPath = fileURLToPath(new URL(COMMAND_FILENAME, import.meta.url));
const commandToken = isSeedablePathToken(commandPath) ? commandPath : shellQuoteArg(commandPath);

export const OUTCOME_LINES = Object.freeze({
  usage: () => `Usage: node ${escapeForDisplay(commandToken)} ${RECORD} <plan> ${ESSENCE_FLAG} <file> | ${CHECK} <plan> [${DIGEST_FLAG} <approval>] | ${REPORT} [${DIRECTORY_FLAG} <dir>]`,
  accepted: (plan, approval) => `plan-approval: ACCEPT — ${escapeForDisplay(plan)} (${escapeForDisplay(approval)})`,
  recorded: ({ plan, approval, recordPath }) =>
    `plan-approval: RECORDED — ${escapeForDisplay(plan)} (${escapeForDisplay(approval)}) at ${escapeForDisplay(recordPath)}`,
  refused: (plan, reason) => `plan-approval: REFUSE — ${escapeForDisplay(plan)}: ${escapeForDisplay(reason)}`,
  error: (plan, reason) => `plan-approval: ERROR — ${escapeForDisplay(plan)}: ${escapeForDisplay(reason)}`,
  finding: (plan, { line, code, message }) =>
    `${escapeForDisplay(plan)}:${escapeForDisplay(line)}: ${escapeForDisplay(code)}: ${escapeForDisplay(message)}`,
  malformed: (recordPath, line) => `plan-approval: malformed entry at ${escapeForDisplay(recordPath)}: line ${escapeForDisplay(line)}`,
  counted: ({ inFlight, accepted, refused, untitled }) =>
    `plan-approval: plans in flight: ${escapeForDisplay(inFlight)}, accepted: ${escapeForDisplay(accepted)}, refused: ${escapeForDisplay(refused)}, files with no plan title: ${escapeForDisplay(untitled)}`,
  noneInFlight: (untitled) => `plan-approval: no plan in flight, files with no plan title: ${escapeForDisplay(untitled)}`,
});

const isOperand = (operand) => typeof operand === STRING_TYPE && operand.length > 0 && !operand.startsWith(FLAG_PREFIX);

const composeRecordCommand = (plan) => `node ${commandToken} ${RECORD} ${shellQuoteArg(plan)} ${ESSENCE_FLAG} <file>`;
const composeRecordStep = (plan) =>
  `if the approved text stands, record from its essence file; otherwise obtain a new yes, then ${composeRecordCommand(plan)}`;

const refuse = (exitCode, reason) => ({ exitCode, reason });

const isCompleteRead = ({ outcome, closeFailure }) => outcome === READ_OK && !closeFailure;
const isAbsentFile = ({ outcome, closeFailure }) => outcome === READ_ABSENT && !closeFailure;
const describeReadFailure = ({ closeFailure, code, className, outcome }) => closeFailure ?? code ?? className ?? outcome;

const resolveRecordPath = (directory, environment) => {
  const receiptsPath = resolveReceiptsPath(directory, environment);
  return receiptsPath === null ? undefined : join(dirname(receiptsPath), APPROVAL_RECORD_BASENAME);
};

const readRecord = (directory, environment) => {
  const recordPath = resolveRecordPath(directory, environment);
  if (recordPath === undefined) return refuse(EXIT_USAGE, NO_GIT_DIRECTORY);
  const recordRead = readRegularFileNoFollow(resolve(directory, recordPath));
  if (!isCompleteRead(recordRead) && !isAbsentFile(recordRead)) {
    return { ...refuse(EXIT_USAGE, `cannot read ${recordPath} (${describeReadFailure(recordRead)})`), recordPath };
  }
  return { ...parseEntries(recordRead.content ?? EMPTY_TEXT), recordPath, exitCode: EXIT_ACCEPT };
};

const getHeldDigests = (entries) => new Set(entries.map(({ planDigest }) => planDigest));
const getApprovalFacts = (entries) => ({ digestPlan, heldDigests: getHeldDigests(entries) });

export const readApprovalFacts = ({ cwd, env }) => {
  const record = readRecord(cwd, env);
  if (record.exitCode !== EXIT_ACCEPT && record.reason !== NO_GIT_DIRECTORY) throw new Error(record.reason);
  return getApprovalFacts(record.entries ?? []);
};

const readJudgedPlan = ({ directory, plan, record }) => {
  try {
    const document = readPlanDocument(directory, plan);
    const isRecordRead = record.exitCode === EXIT_ACCEPT;
    const verdict = judgePlan(directory, document,
      isRecordRead ? { plan: document.identity, approvalFacts: getApprovalFacts(record.entries) } : {});
    const planDigest = digestPlan(verdict.text, verdict);
    if (!isRecordRead) return { ...record, verdict, planDigest };
    return { verdict, planDigest, ...(planDigest === null ? refuse(EXIT_REFUSE, STRUCTURE_REFUSAL) : { exitCode: EXIT_ACCEPT }) };
  } catch (error) {
    return refuse(EXIT_USAGE, error.message);
  }
};

const digestContractText = (path, text) => {
  try {
    return { exitCode: EXIT_ACCEPT, pairs: [[path, digestContract(text)]] };
  } catch (error) {
    return refuse(EXIT_REFUSE, `cannot digest contract ${path}: ${error.message}`);
  }
};

const readContract = ({ directory, plan, path }) => {
  const home = getRevisionHomePath(plan, path);
  if (home === null) return refuse(EXIT_REFUSE, `cannot resolve the revision home for ${path}`);
  const revisionRead = readRegularFileNoFollow(resolve(directory, home));
  const [source, contractRead] = isAbsentFile(revisionRead)
    ? [path, readRegularFileNoFollow(resolve(directory, path))]
    : [home, revisionRead];
  if (!isCompleteRead(contractRead)) {
    return refuse(EXIT_REFUSE, `cannot read contract ${path} at ${source} (${describeReadFailure(contractRead)})`);
  }
  const { kind, errors } = readSpecDocument(contractRead.content, path.slice(SPEC_SCHEMA.storePrefix.length));
  if (errors.length) {
    return refuse(EXIT_REFUSE, `contract ${path} at ${source}: ${errors.map(({ message }) => message).join(REASON_SEPARATOR)}`);
  }
  return kind === NAVIGATOR_KIND ? { exitCode: EXIT_ACCEPT, pairs: [] } : digestContractText(path, contractRead.content);
};

const listContractPaths = (verdict) => [...new Set(approvedParts(verdict.text, verdict).rows
  .filter(({ verb, path }) => CONTRACT_VERBS.includes(verb) && path.startsWith(SPEC_SCHEMA.storePrefix))
  .map(({ path }) => path))].sort();

const readContracts = ({ directory, plan, verdict }) => {
  const answers = listContractPaths(verdict).map((path) => readContract({ directory, plan, path }));
  const refusal = answers.find(({ exitCode }) => exitCode !== EXIT_ACCEPT);
  if (refusal !== undefined) return refusal;
  const contractPairs = answers.flatMap(({ pairs }) => pairs);
  return { exitCode: EXIT_ACCEPT, contracts: contractPairs.map(([path]) => path), contractsDigest: canonicalFlowDigest(contractPairs) };
};

const readEntryContracts = (entry, { directory, verdict }) =>
  entry.from === PROVISION_ORIGIN ? { exitCode: EXIT_ACCEPT } : readContracts({ directory, plan: entry.plan, verdict });

const matchCandidates = (candidates, { directory, verdict, planDigest, plan, approval }) => {
  const judgedEntries = candidates.map((entry) => ({ entry, contractsAnswer: readEntryContracts(entry, { directory, verdict }) }));
  const matches = judgedEntries.filter(({ entry, contractsAnswer: { exitCode, contractsDigest } }) =>
    exitCode === EXIT_ACCEPT && findMatch([entry], { planDigest, contractsDigest }) !== null).map(({ entry }) => entry);
  const match = matches.find((entry) => approval === undefined || entry.approval === approval);
  if (match !== undefined) return { exitCode: EXIT_ACCEPT, match };
  if (matches.length) return refuse(EXIT_REFUSE, `accepted approval ${matches[0].approval}; render the dispatch part again`);
  const contractRefusals = judgedEntries.filter(({ contractsAnswer }) => contractsAnswer.exitCode === EXIT_REFUSE)
    .map(({ contractsAnswer }) => contractsAnswer.reason);
  if (contractRefusals.length) return refuse(EXIT_REFUSE, [...contractRefusals, FIX_CONTRACT].join(REASON_SEPARATOR));
  return {
    ...refuse(EXIT_REFUSE, `the contract changed since the yes; obtain a new yes, then ${composeRecordCommand(plan)}`),
    needsRecording: true,
  };
};

const describeWaits = (ground) => {
  const { waits } = checkStoryStart(ground);
  return waits.length ? waits.map(({ message }) => message).join(REASON_SEPARATOR) : undefined;
};

export const readApproval = ({ cwd, env, plan, approval, contractsCwd = cwd }) => {
  if (!isOperand(plan) || (approval !== undefined && !isHex64(approval))) return refuse(EXIT_USAGE, INVALID_OPERAND);
  const record = readRecord(cwd, env);
  const judgedPlan = readJudgedPlan({ directory: cwd, plan, record });
  if (judgedPlan.exitCode !== EXIT_ACCEPT) return judgedPlan;
  const { verdict, planDigest } = judgedPlan;
  const { entries, malformedLines, recordPath } = record;
  const judgement = { verdict, planDigest, malformedLines, recordPath };
  const waitReason = describeWaits({ own: verdict.story, otherPlans: verdict.otherPlans, stories: verdict.stories, sameStoryOnly: true });
  if (waitReason !== undefined) return { ...judgement, ...refuse(EXIT_REFUSE, waitReason) };
  const candidates = entries.filter((entry) => entry.planDigest === planDigest);
  if (!candidates.length) {
    return {
      ...judgement,
      ...refuse(EXIT_REFUSE, `no matching approval record; ${composeRecordStep(plan)}`),
      missingEntry: true,
      needsRecording: true,
    };
  }
  return { ...judgement, ...matchCandidates(candidates, { directory: contractsCwd, verdict, planDigest, plan, approval }) };
};

const appendLane = createStoreAppendLane({
  nouns: { store: 'plan approval store', adj: 'plan-approval', record: 'plan approval entry' },
  envNames: { store: 'AW_REVIEW_RECEIPTS', waitKnob: 'AW_PLAN_APPROVAL_LOCK_WAIT_MS', pollKnob: 'AW_PLAN_APPROVAL_LOCK_POLL_MS' },
  stop: (message) => new Error(message),
  resolveStorePath: resolveRecordPath,
  resolveLockPath: (path) => `${path}${LOCK_SUFFIX}`,
  validateRecord: (entry) => {
    const [reason] = parseEntries(JSON.stringify(entry)).malformedReasons;
    return reason === undefined ? { ok: true } : { ok: false, reason };
  },
  parseStoreText: (text) => {
    const { entries, malformedLines, malformedReasons } = parseEntries(text);
    return { records: entries, malformed: malformedLines.length, malformedReasons };
  },
});

const findTwin = (entries, { approval, plan }) => entries.find((entry) => entry.approval === approval && entry.plan === plan);
const hasStartGround = (start) =>
  Boolean(start) && Object.hasOwn(start, OWN_FIELD) && start.own !== undefined && Array.isArray(start.otherPlans);

const describeStartRefusal = ({ start, entry, entries }) => {
  if (entry.from !== APPROVAL_ORIGIN) return undefined;
  const heldDigests = getHeldDigests(entries);
  const otherPlans = start.otherPlans.filter(({ digest }) => digest !== entry.planDigest)
    .map((plan) => ({ ...plan, held: heldDigests.has(plan.digest) }));
  return describeWaits({ own: start.own, otherPlans, stories: start.stories });
};

const captureEntry = (entry) => {
  try {
    return { ...appendLane.captureRecordSnapshot(entry), exitCode: EXIT_ACCEPT };
  } catch (error) {
    return refuse(EXIT_USAGE, error.message);
  }
};

const assertAppendable = ({ start, entry, entries }) => {
  const startRefusal = describeStartRefusal({ start, entry, entries });
  if (startRefusal !== undefined) throw Object.assign(new Error(startRefusal), { code: START_REFUSED });
  if (findTwin(entries, entry) !== undefined) throw new Error(TWIN_RECORDED);
};

const answerLaneRefusal = (reason, { recordState, latestRecord, start, entry }) => {
  if (latestRecord.exitCode !== EXIT_ACCEPT) {
    return { ...recordState, ...refuse(EXIT_USAGE, [reason, latestRecord.reason].join(REASON_SEPARATOR)) };
  }
  const { entries, recordPath, malformedLines } = latestRecord;
  const startRefusal = describeStartRefusal({ start, entry, entries });
  if (startRefusal !== undefined) return { ...recordState, ...refuse(EXIT_REFUSE, startRefusal) };
  const twin = findTwin(entries, entry);
  if (twin !== undefined) return { recordPath, malformedLines, exitCode: EXIT_ACCEPT, entry: twin, written: false };
  return { ...recordState, ...refuse(EXIT_USAGE, reason), malformedLines };
};

export const appendApproval = ({ cwd, env, entry, start }) => {
  const record = readRecord(cwd, env);
  if (record.exitCode !== EXIT_ACCEPT) return record;
  const { entries, recordPath, malformedLines } = record;
  const recordState = { recordPath, malformedLines };
  const capture = captureEntry(entry);
  if (capture.exitCode !== EXIT_ACCEPT) return { ...recordState, ...capture };
  const { line, snapshot } = capture;
  if (snapshot.from === APPROVAL_ORIGIN && !hasStartGround(start)) return { ...recordState, ...refuse(EXIT_USAGE, NO_START_GROUND) };
  const startRefusal = describeStartRefusal({ start, entry: snapshot, entries });
  if (startRefusal !== undefined) return { ...recordState, ...refuse(EXIT_REFUSE, startRefusal) };
  const twin = findTwin(entries, snapshot);
  if (twin !== undefined) return { ...recordState, exitCode: EXIT_ACCEPT, entry: twin, written: false };
  try {
    const { writtenPath, record: writtenEntry } = appendLane.appendResolvedRecord({
      cwd, env, deps: {}, makeRecord: () => ({ line, snapshot }),
      preflight: ({ records }) => assertAppendable({ start, entry: snapshot, entries: records }),
    });
    return { ...recordState, recordPath: writtenPath, exitCode: EXIT_ACCEPT, entry: writtenEntry, written: true };
  } catch (error) {
    const latestRecord = readRecord(cwd, env);
    if (error.code === START_REFUSED) return { ...recordState, ...refuse(EXIT_REFUSE, error.message) };
    return answerLaneRefusal(error.message, { recordState, latestRecord, start, entry: snapshot });
  }
};

const padDatePart = (part, width) => String(part).padStart(width, DATE_PADDING);

export const getLocalDate = (date = new Date()) => [
  padDatePart(date.getFullYear(), YEAR_WIDTH),
  padDatePart(date.getMonth() + 1, DAY_MONTH_WIDTH),
  padDatePart(date.getDate(), DAY_MONTH_WIDTH),
].join(DATE_SEPARATOR);

const recordApproval = ({ directory, environment, plan, essenceFile }) => {
  const judgedPlan = readJudgedPlan({ directory, plan, record: readRecord(directory, environment) });
  if (judgedPlan.exitCode !== EXIT_ACCEPT) return judgedPlan;
  const { verdict, planDigest } = judgedPlan;
  const { identity, story: own, otherPlans, stories } = verdict;
  if (!lexicalRepoRelative(identity).ok) return refuse(EXIT_USAGE, `plan ${plan} is not repository-relative`);
  const essenceRead = readRegularFileNoFollow(resolve(directory, essenceFile));
  if (!isCompleteRead(essenceRead)) return refuse(EXIT_USAGE, `cannot read essence file ${essenceFile} (${describeReadFailure(essenceRead)})`);
  const essence = essenceRead.content;
  if (!essence.trim()) return refuse(EXIT_USAGE, `essence file ${essenceFile} has no non-blank line`);
  const contractsAnswer = readContracts({ directory, plan: identity, verdict });
  if (contractsAnswer.exitCode !== EXIT_ACCEPT) return refuse(contractsAnswer.exitCode, [contractsAnswer.reason, FIX_CONTRACT].join(REASON_SEPARATOR));
  const { contracts, contractsDigest } = contractsAnswer;
  const entry = composeEntry({ plan: identity, date: getLocalDate(), planDigest, contractsDigest, contracts, essence });
  return appendApproval({ cwd: directory, env: environment, entry, start: { own, otherPlans, stories } });
};

export {
  RECORD, CHECK, REPORT, ESSENCE_FLAG, DIGEST_FLAG, DIRECTORY_FLAG, EXIT_ACCEPT, EXIT_REFUSE, EXIT_USAGE, LINE_ENDING, recordApproval, isOperand,
};
