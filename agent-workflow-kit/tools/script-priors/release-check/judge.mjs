import { composeRedBlock } from '../../../references/scripts/shared/index.mjs';
import { KIT_PACKAGE } from './derive.mjs';

const CHECK_NAME = 'kit-folder-catalog';
const CATALOG_FILE = `${KIT_PACKAGE}/tools/script-priors/kit-folder-catalog.mjs`;
const APPEND = 'append';
const REMOVE = 'remove';
const REMOVE_DUPLICATES = 'remove duplicate copies of';

const matchPair = (first, second) => first.path === second.path && first.sha256 === second.sha256;
const copyPair = ({ path, sha256 }) => ({ path, sha256 });

const findAbsentPairs = (rows, expected) =>
  rows.filter((row) => !expected.some((candidate) => matchPair(row, candidate))).map(copyPair);

const findDuplicatePairs = (rows) => rows.filter((row, index) => {
  const matches = (candidate) => matchPair(row, candidate);
  return rows.findIndex(matches) === index && rows.findLastIndex(matches) > index;
}).map(copyPair);

const describeFindings = (rows, remedy) => rows.map(({ path, sha256 }) => ({
  place: CATALOG_FILE, text: `${remedy} ${path} ${sha256}`,
}));

const composeFailure = ({ missing, extra, duplicate }) => {
  if (!missing.length && !extra.length && !duplicate.length) return [];
  return composeRedBlock({
    name: CHECK_NAME,
    failed: `${missing.length} missing, ${extra.length} extra, ${duplicate.length} duplicate pairs`,
    findings: [
      ...describeFindings(missing, APPEND),
      ...describeFindings(extra, REMOVE),
      ...describeFindings(duplicate, REMOVE_DUPLICATES),
    ],
    remedies: [`Make ${CATALOG_FILE} equal the distinct release pairs`],
  });
};

export const judgeKitFolderCatalog = ({ rows, derived }) => {
  const missing = findAbsentPairs(derived, rows);
  const extra = findAbsentPairs(rows, derived);
  const duplicate = findDuplicatePairs(rows);
  return { missing, extra, duplicate, lines: composeFailure({ missing, extra, duplicate }) };
};
