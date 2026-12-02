import { resolveEngineDir, readEngineFragment, PROCEDURES_FRAGMENT_REL } from '../engine-source.mjs';
import { fail } from '../../references/scripts/shared/index.mjs';

const CONFIG_ERROR = 1;
const HEADING_PREFIX = '## ';
const LINE_END = '\n';
const MISSING_ENVIRONMENT = 'missing environment';
const MISSING_HOME = 'missing home';
const UPGRADE_HINT = '  (the activity-procedures canon needs agent-workflow-engine shipping references/procedures.md — upgrade the engine if it is installed but older.)';

const readCanonFragment = ({ directory, source }) => {
  try {
    return readEngineFragment(directory, { source, rel: PROCEDURES_FRAGMENT_REL });
  } catch (error) {
    throw fail(CONFIG_ERROR, `${error.message}\n${UPGRADE_HINT}`);
  }
};

export const readProceduresCanon = ({ environment, home } = {}) => {
  if (environment == null) throw fail(CONFIG_ERROR, MISSING_ENVIRONMENT);
  if (home == null) throw fail(CONFIG_ERROR, MISSING_HOME);
  const { dir: directory, source } = resolveEngineDir({ env: environment, home });
  return readCanonFragment({ directory, source });
};

export const extractSection = (text, activity) => {
  const lines = text.split(LINE_END);
  const start = lines.findIndex((line) => line.trim() === HEADING_PREFIX + activity);
  if (start < 0) throw fail(CONFIG_ERROR, `the installed engine's procedures.md has no "## ${activity}" section — upgrade the engine (it predates this activity).`);
  const end = lines.findIndex((line, index) => index > start && line.startsWith(HEADING_PREFIX));
  return lines.slice(start, end < 0 ? lines.length : end).join(LINE_END).replace(/[\r\n]+$/, '');
};
