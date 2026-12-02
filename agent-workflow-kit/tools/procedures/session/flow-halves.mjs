import { lstatSync } from 'node:fs';
import { resolveFlowStorePath, readFlowStore } from '../../flow-store-read.mjs';
import { CHAIN_KIND } from '../../flow-record.mjs';

const ABSENT = 'ENOENT';
const UNSTATABLE_STORE = 'the store leaf cannot be stat-ed (fail closed)';
const UNSET = '(unset)';
const NONE_DECLARED = '(none declared)';
const ADOPTION = 'adoption';
const ABSENT_CHAIN_LINE = '  chain: UNARMED — no flow store file yet';
const ADOPTED_CHAIN_LINE = '  chain: ARMED — the flow store carries an adoption record';
const UNADOPTED_CHAIN_LINE = '  chain: UNARMED — a store file exists but no chain is adopted (semantic arms stay inert, #52)';
const EXCLUDED_BOOKKEEPING = 'DECLARED-EXCLUDED (loud, #31)';
const TRACKED_BOOKKEEPING = 'declared non-excluded (the tracked-file floor verifies on the set-flow arming path, #37)';

export const flowStates = Object.freeze({ absent: 'absent', unadopted: 'unadopted', armed: 'armed', broken: 'broken' });
export const FLOW_ARMED_HALVES_HEADER = 'Flow (schema 1) — armed halves (config · chain · bookkeeping):';
const absentStore = Object.freeze({ state: flowStates.absent });
export const probeFlowStore = (workingDirectory, lstat = lstatSync) => {
  const storePath = resolveFlowStorePath(workingDirectory, {});
  if (storePath == null) return absentStore;
  try {
    lstat(storePath);
  } catch (error) {
    if (error?.code === ABSENT) return absentStore;
    return { state: flowStates.broken, failure: UNSTATABLE_STORE };
  }
  const storeRead = readFlowStore(storePath);
  if (storeRead.readError != null) return { state: flowStates.broken, failure: storeRead.readError };
  if (storeRead.malformed > 0) return { state: flowStates.broken, failure: `${storeRead.malformed} malformed line(s) (${storeRead.malformedReasons[0]})` };
  const adopted = storeRead.records.some((record) => record.kind === CHAIN_KIND && record.purpose === ADOPTION);
  return { state: adopted ? flowStates.armed : flowStates.unadopted };
};
const describeChain = (probe) => {
  if (probe.state === flowStates.broken) return `  chain: store BROKEN — ${probe.failure}; every composed checker fails closed on it`;
  if (probe.state === flowStates.absent) return ABSENT_CHAIN_LINE;
  if (probe.state === flowStates.armed) return ADOPTED_CHAIN_LINE;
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
    ['debtQueue', flow.debtQueue, flow.debtQueueExcluded],
    ['convergenceSummary', flow.convergenceSummary, flow.convergenceSummaryExcluded],
  ].map(describeBookkeeping);
  return [
    FLOW_ARMED_HALVES_HEADER,
    `  config: ARMED — preset ${flow.preset ?? UNSET} · councilRounds ${flow.councilRounds ?? UNSET} · kitMinVersion ${flow.kitMinVersion ?? NONE_DECLARED}`,
    describeChain(probe),
    ...bookkeeping,
  ];
};
