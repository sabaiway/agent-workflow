// Contract: docs/ai/specs/kit/advisor-waits.md
import { GATES, PACKAGE_JSON, SOURCE_SIZE } from '../../references/scripts/shared/index.mjs';

const ENFORCEMENT_WAIT = `the enforcement item is applied, which places the hook installer; that item is offered only while no ${PACKAGE_JSON} stands`;
const WAIT_TEXTS = Object.freeze({
  'gates-declaration': `gates-init has a gate to offer, as from a ${PACKAGE_JSON} script it can declare, or you declare one in ${GATES}`,
  'gates-inert.no-verification': 'git tracks a file like src/main.py, gates-init finds a project check or you declare one. The gates run no project test, lint or build yet',
  'source-size': `git tracks a project file with an extension outside the kit's list of document and settings types, or you add ${SOURCE_SIZE}`,
  'commit-guard': ENFORCEMENT_WAIT,
  'hook-checks': ENFORCEMENT_WAIT,
});

export const composeWait = (key) => {
  if (!Object.hasOwn(WAIT_TEXTS, key)) throw new Error(`no waiting text stands for the key ${key}`);
  return { key, until: WAIT_TEXTS[key] };
};

export const renderWait = ({ key, until }) => `  … waiting item ${key} — until ${until}`;
