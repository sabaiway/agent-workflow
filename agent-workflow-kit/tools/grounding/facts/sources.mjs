import { readFileSync, realpathSync } from 'node:fs';
import { parse, resolve } from 'node:path';
import { AGENTS_FILE, fail } from '../../../references/scripts/shared/index.mjs';
import { PLAN_FLAG } from '../arguments.mjs';
import { describeFailureCode, describeUnreadable, STOP } from '../failures.mjs';
import { isWithin, workTreeState } from '../location/index.mjs';

const UTF_ENCODING = 'utf8';
const PLAN_LABEL = 'plan file';

const readSource = ({ path, shown, label }) => {
  try {
    return readFileSync(path, UTF_ENCODING);
  } catch (failure) {
    throw fail(STOP, describeUnreadable({ subject: `${label} '${shown}'`, cause: describeFailureCode(failure) }));
  }
};

export const readConstraints = (workingDirectory) => readSource({ path: resolve(workingDirectory, AGENTS_FILE), shown: AGENTS_FILE, label: `root ${AGENTS_FILE}` });

const resolvePlan = (plan, workingDirectory) => {
  try {
    return realpathSync(resolve(workingDirectory, plan));
  } catch (failure) {
    throw fail(STOP, describeUnreadable({ subject: `${PLAN_LABEL} '${plan}'`, cause: describeFailureCode(failure) }));
  }
};

export const readPlan = (plan, { workingDirectory, location }) => {
  const path = resolvePlan(plan, workingDirectory);
  const inRepository = location.state === workTreeState;
  const root = inRepository ? location.top : realpathSync(workingDirectory);
  const forbiddenRoot = !inRepository && root === parse(root).root;
  if (forbiddenRoot || !isWithin(root, path)) throw fail(STOP, `${PLAN_FLAG} '${plan}' resolves outside the git work tree (${path}) — plans live in-repo (docs/plans); refusing to read outside-tree content into the facts payload`);
  return readSource({ path, shown: plan, label: PLAN_LABEL });
};
