import { join } from 'node:path';
import { deriveScriptEntries } from '../gates-init.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import { escapeForLine } from '../source-size-refusal.mjs';
import { READ_OUTCOMES, readScriptGates, SCRIPT_STATES } from './read.mjs';

export const SCRIPT_GATE_ID = 'script-gate';
const scriptGateWhats = Object.freeze({
  [SCRIPT_GATE_ID]: "no declared gate carries the project's lint or type-check script id — the apply PREVIEWS its declaration and writes nothing",
});
const scriptGateBenefits = Object.freeze({
  [SCRIPT_GATE_ID]: 'code rules — the project script runs in the gate matrix and a red run fails the commit where the commit guard is armed',
});
export { scriptGateWhats as SCRIPT_GATE_WHATS, scriptGateBenefits as SCRIPT_GATE_BENEFITS };

const cliPath = join(import.meta.dirname, 'cli.mjs');
export const CWD_FLAG = '--cwd';
export const DECLARE_FLAG = '--declare';
const [, offeredState] = SCRIPT_STATES;
const [readOutcome, stoppedOutcome] = READ_OUTCOMES;

export const composeCommandLine = (root, names) => [
  'node', shellQuoteArg(cliPath), CWD_FLAG, shellQuoteArg(root),
  ...names.flatMap((name) => [DECLARE_FLAG, shellQuoteArg(name)]),
].join(' ');

export const probeScriptGate = ({ root, deps = {}, add, skip, shared = {} }) => {
  try {
    const reading = readScriptGates({ root, deps });
    if (reading.outcome === stoppedOutcome) throw new Error(reading.cause);
    if (reading.outcome !== readOutcome) return;
    const offered = reading.scripts.filter(({ state }) => state === offeredState);
    if (!offered.length) return;
    const fillIds = shared.gatesDeclarationRendered === true ? deriveScriptEntries(root, deps).map(({ id }) => id) : [];
    const excluded = new Set([...fillIds, ...(shared.fillPreviewIds ?? [])]);
    const scripts = offered.filter(({ id }) => !excluded.has(id));
    if (!scripts.length) return;
    const apply = composeCommandLine(root, scripts.map(({ name }) => name));
    const detail = scripts.map(({ name, id, body }) => `${name} (id: ${id}): ${escapeForLine(body)}`).join('; ');
    add(SCRIPT_GATE_ID, scriptGateWhats[SCRIPT_GATE_ID], apply, SCRIPT_GATE_ID, detail);
  } catch (error) {
    skip(SCRIPT_GATE_ID, error);
  }
};
