import { readFileSync } from 'node:fs';
import { SCRIPT_PRIORS } from '../../agent-workflow-kit/tools/script-priors/index.mjs';
import { compareSemver } from '../../agent-workflow-kit/tools/semver-lite.mjs';

export const LAST_FLAT_VERSION = '9.0.0';
const FIXTURE_SUFFIX = '.txt';
const ONE_MATCH = 1;
const EQUAL_ORDER = 0;

export const fixtureRoot = new URL('../../agent-workflow-kit/test/fixtures/script-priors/', import.meta.url);

const isAtMost = (version, ceiling) => {
  const order = compareSemver(version, ceiling);
  return order !== null && order <= EQUAL_ORDER;
};

export const getPriorFixturePath = ({ file, firstShipped }) => `${firstShipped}/${file}${FIXTURE_SUFFIX}`;

export const readFixtureBody = (fixturePath) => readFileSync(new URL(fixturePath, fixtureRoot));

export const readPriorBody = (row) => readFixtureBody(getPriorFixturePath(row));

export const readLastFlatBody = (name) => {
  const matches = SCRIPT_PRIORS.filter(({ file, firstShipped, lastShipped }) => file === name
    && isAtMost(firstShipped, LAST_FLAT_VERSION) && isAtMost(LAST_FLAT_VERSION, lastShipped));
  if (matches.length !== ONE_MATCH) {
    throw new Error(`Expected one script prior for ${name} at ${LAST_FLAT_VERSION}, found ${matches.length}`);
  }
  const [match] = matches;
  return readPriorBody(match);
};
