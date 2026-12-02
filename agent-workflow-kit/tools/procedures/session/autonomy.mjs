import { AUTONOMY_REL, loadAutonomy, resolveAutonomy, isSparseSeedConfig } from '../../autonomy-config.mjs';
import { describeFailure } from '../failures.mjs';

const NO_POLICY = 'none';
const SANDBOX = 'sandbox';
const REDLINE_SEPARATOR = ', ';
const SANDBOX_IMPLICATION = 'the OS sandbox confines and auto-allows confined commands — work runs to the next checkpoint without per-command prompts';
const PROMPT_IMPLICATION = 'every non-allowlisted command prompts (the sandbox, where enabled, still confines)';

export const autonomyStates = Object.freeze({ readable: 'readable', malformed: 'malformed' });
export const readAutonomyFacts = ({ workingDirectory, readFile, lstat }) => {
  try {
    const { config, source } = loadAutonomy(workingDirectory, readFile, lstat);
    const defaultsEquivalent = source !== NO_POLICY && isSparseSeedConfig(config);
    return { state: autonomyStates.readable, source, defaultsEquivalent, ...resolveAutonomy(config) };
  } catch (error) {
    return { state: autonomyStates.malformed, failure: describeFailure(error) };
  }
};
const describeOrigin = (facts) => {
  if (facts.source === NO_POLICY) return `computed defaults — no ${AUTONOMY_REL}`;
  if (facts.defaultsEquivalent) return `computed defaults — ${AUTONOMY_REL} is the sparse defaults-equivalent seed`;
  return `from ${facts.source}`;
};
export const composeAutonomy = (activity, facts) => {
  if (facts.state === autonomyStates.malformed) return [`Autonomy (${AUTONOMY_REL}): MALFORMED — ${facts.failure} — STOP and fix the policy file, never guess around it.`];
  const level = facts.activities?.[activity]?.autonomy;
  if (!level) return [];
  const redlines = Object.entries(facts.redlines).map(([key, setting]) => `${key}=${setting}`).join(REDLINE_SEPARATOR);
  const implication = level === SANDBOX ? SANDBOX_IMPLICATION : PROMPT_IMPLICATION;
  return [
    `Autonomy for "${activity}" (${describeOrigin(facts)}): ${level} — ${implication}.`,
    `  red-lines (always): ${redlines} — commit/push/publish keep their maintainer asks regardless of level.`,
  ];
};
