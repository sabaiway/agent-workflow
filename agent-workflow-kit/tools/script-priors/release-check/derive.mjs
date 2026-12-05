import { digestOf } from '../classify.mjs';

export const KIT_PACKAGE = 'agent-workflow-kit';
export const MEMORY_PACKAGE = 'agent-workflow-memory';
const PACKAGE_FOLDERS = Object.freeze([KIT_PACKAGE, MEMORY_PACKAGE]);
const FIRST_INDEX = 0;
const PREVIOUS_DISTANCE = 1;
const NOT_FOUND = -1;

const selectReleaseSnapshots = (snapshots, packageFolder) => {
  const versions = snapshots.map((snapshot) => snapshot.readVersion(packageFolder));
  return snapshots.filter((snapshot, index) => index === FIRST_INDEX || versions[index] !== versions[index - PREVIOUS_DISTANCE]);
};

const readReleaseRows = ({ snapshots, packageFolder, todayPaths, workingTree }) =>
  selectReleaseSnapshots(snapshots, packageFolder).flatMap((snapshot) => {
    const paths = snapshot === workingTree && packageFolder === KIT_PACKAGE
      ? [...todayPaths]
      : snapshot.readDeployedPaths(packageFolder);
    return paths.filter((path) => todayPaths.has(path)).map((path) => ({
      path, sha256: digestOf(snapshot.readBody({ packageFolder, path })),
    }));
  });

const collectDistinctRows = (rows) => {
  const digestsByPath = new Map();
  return rows.filter(({ path, sha256 }) => {
    if (!digestsByPath.has(path)) digestsByPath.set(path, new Set());
    const digests = digestsByPath.get(path);
    if (digests.has(sha256)) return false;
    digests.add(sha256);
    return true;
  });
};

export const deriveKitFolderSet = ({ startCommit, views }) => {
  const startIndex = views.chain.indexOf(startCommit);
  if (startIndex === NOT_FOUND) throw new Error(`Start commit ${startCommit} is not on the first-parent chain of HEAD`);
  const { workingTree } = views;
  const todayPaths = new Set(workingTree.readDeployedPaths(KIT_PACKAGE));
  const snapshots = [
    ...views.chain.slice(FIRST_INDEX, startIndex + PREVIOUS_DISTANCE).reverse().map((commit) => views.readCommit(commit)),
    workingTree,
  ];
  return collectDistinctRows(PACKAGE_FOLDERS.flatMap((packageFolder) =>
    readReleaseRows({ snapshots, packageFolder, todayPaths, workingTree })));
};
