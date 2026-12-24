import { lstatNoFollowRead, readFlowStore, resolveFlowStorePath } from '../../flow-store-read.mjs';
import { CHAIN_KIND } from '../../flow-record.mjs';
import { escapeForDisplay } from '../../repo-lex.mjs';

const NO_MALFORMED_LINES = 0;
const DEBT_QUEUE_KEY = 'debtQueue';
const CONVERGENCE_SUMMARY_KEY = 'convergenceSummary';
const UNSET = '(unset)';
const NONE_DECLARED = '(none declared)';
const ADOPTION = 'adoption';
const ABSENT_CHAIN_LINE = '  chain: UNARMED — no flow store file yet';
const ADOPTED_CHAIN_LINE = '  chain: ARMED — the flow store carries an adoption record';
const UNADOPTED_CHAIN_LINE = '  chain: UNARMED — a store file exists but no chain is adopted (semantic arms stay inert, #52)';
const EXCLUDED_BOOKKEEPING = 'DECLARED-EXCLUDED (loud, #31)';
const TRACKED_BOOKKEEPING = 'declared non-excluded (the tracked-file floor verifies on the set-flow arming path, #37)';

export const FLOW_STATES = Object.freeze({ absent: 'absent', unadopted: 'unadopted', armed: 'armed', broken: 'broken' });
export const FLOW_ARMED_HALVES_HEADER = 'Flow (schema 1) — armed halves (config · chain · bookkeeping):';
const absentStore = Object.freeze({ state: FLOW_STATES.absent });
const composeBrokenStore = (storePath, cause) => ({ state: FLOW_STATES.broken, failure: `${storePath}: ${cause}` });
export const probeFlowStore = (workingDirectory, readStatusWithoutFollowingLinks) => {
  const storePath = resolveFlowStorePath(workingDirectory, {});
  if (storePath == null) return absentStore;
  try {
    if (lstatNoFollowRead(storePath, readStatusWithoutFollowingLinks) === null) return absentStore;
  } catch (error) {
    return composeBrokenStore(storePath, `cannot be stat-ed (${error?.code ?? error})`);
  }
  const storeRead = readFlowStore(storePath);
  if (storeRead.readError != null) return composeBrokenStore(storePath, storeRead.readError);
  const [firstReason] = storeRead.malformedReasons;
  if (storeRead.malformed > NO_MALFORMED_LINES) return composeBrokenStore(storePath, `${storeRead.malformed} malformed line(s) (${firstReason})`);
  const adopted = storeRead.records.some((record) => record.kind === CHAIN_KIND && record.purpose === ADOPTION);
  return { state: adopted ? FLOW_STATES.armed : FLOW_STATES.unadopted };
};
const describeBroken = (probe) => `store BROKEN — ${escapeForDisplay(probe.failure)}; every composed checker fails closed on it`;
const describeChain = (probe) => {
  if (probe.state === FLOW_STATES.broken) return `  chain: ${describeBroken(probe)}`;
  if (probe.state === FLOW_STATES.absent) return ABSENT_CHAIN_LINE;
  if (probe.state === FLOW_STATES.armed) return ADOPTED_CHAIN_LINE;
  return UNADOPTED_CHAIN_LINE;
};
const describeBookkeeping = ([key, path, excluded]) => {
  if (path == null) return `  bookkeeping.${key}: (undeclared)`;
  const description = excluded === true ? EXCLUDED_BOOKKEEPING : TRACKED_BOOKKEEPING;
  return `  bookkeeping.${key}: ${path} — ${description}`;
};
export const composeFlowHalves = (flow, probe) => {
  if (flow == null || probe == null) return undefined;
  const bookkeeping = [
    [DEBT_QUEUE_KEY, flow.debtQueue, flow.debtQueueExcluded],
    [CONVERGENCE_SUMMARY_KEY, flow.convergenceSummary, flow.convergenceSummaryExcluded],
  ].map(describeBookkeeping);
  return [
    FLOW_ARMED_HALVES_HEADER,
    `  config: ARMED — preset ${flow.preset ?? UNSET} · councilRounds ${flow.councilRounds ?? UNSET} · kitMinVersion ${flow.kitMinVersion ?? NONE_DECLARED}`,
    describeChain(probe),
    ...bookkeeping,
  ];
};
export const listStoreWarnings = (flow, probe) => {
  if (flow != null || probe?.state !== FLOW_STATES.broken) return [];
  return [`flow ${describeBroken(probe)}; the fold ask is never skipped`];
};
