import { lstatSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { useTemporaryFolder } from './candidate.mjs';
import { callProgram, ENDED, FAILED, GH_PROGRAM, isText, PAGE_SIZE, READ, readList } from './runs.mjs';

export const TAKEN = 'taken';
export const EXPIRED = 'expired';

const BOOLEAN_TYPE = 'boolean';
const ARTIFACT_LIST_FIELD = 'artifacts';

const artifactFields = Object.freeze([
  { field: 'name', isHeld: ({ name }) => isText(name) },
  { field: 'expired', isHeld: ({ expired }) => typeof expired === BOOLEAN_TYPE },
]);

const isAnswerFile = (path) => {
  const status = lstatSync(path);
  return status.isFile() && status.size > 0;
};

const putFileInPlace = (folder, coveragePath) => {
  const paths = readdirSync(folder).map((fileName) => join(folder, fileName));
  if (paths.length !== 1 || !isAnswerFile(paths[0])) {
    return { kind: FAILED, cause: `the download folder ${folder} does not hold exactly one regular file that is not empty` };
  }
  renameSync(paths[0], coveragePath);
  return { kind: TAKEN };
};

const download = async ({ target, artifact, run, coveragePath, folder }, dependencies) => {
  const { host, owner, name } = target;
  const argumentsList = ['run', 'download', String(run.id), '-R', `${host}/${owner}/${name}`, '-n', artifact, '-D', folder];
  const answer = await callProgram({ program: GH_PROGRAM, argumentsList }, dependencies);
  return answer.kind === ENDED ? putFileInPlace(folder, coveragePath) : answer;
};

const findListRefusal = (entries, { workflow, artifact, run }) => {
  const unexpiredCount = entries.filter(({ expired }) => !expired).length;
  if (unexpiredCount === 1) return undefined;
  if (entries.length === 0) return { kind: FAILED, cause: `the run ${run.id} of ${workflow} is green and never listed the artifact "${artifact}": the workflow uploads none of that name` };
  if (unexpiredCount === 0) return { kind: EXPIRED, cause: `the artifact "${artifact}" of the run ${run.id} is expired` };
  return { kind: FAILED, cause: `the run ${run.id} lists ${unexpiredCount} artifacts named "${artifact}": its upload needs overwrite: true` };
};

export const takeArtifact = async (request, dependencies) => {
  const { target, artifact, run, coveragePath } = request;
  const query = new URLSearchParams({ name: artifact, per_page: PAGE_SIZE });
  const answer = await readList({
    target, resource: `actions/runs/${run.id}/artifacts?${query}`, listField: ARTIFACT_LIST_FIELD, fields: artifactFields,
  }, dependencies);
  if (answer.kind !== READ) return { ...answer, notes: [] };
  const refusal = findListRefusal(answer.entries.filter(({ name }) => name === artifact), request);
  if (refusal !== undefined) return { ...refusal, notes: [] };
  return useTemporaryFolder(dirname(coveragePath), (folder) => download({ target, artifact, run, coveragePath, folder }, dependencies));
};
