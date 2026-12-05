import { createHash } from 'node:crypto';
import { KIT_FOLDER_PRIORS } from './kit-folder-catalog.mjs';

const HASH_ALGORITHM = 'sha256';
const DIGEST_ENCODING = 'hex';
const CURRENT = 'current';
const PRIOR = 'prior';
const CUSTOM = 'custom';

export const digestOf = (bytes) => createHash(HASH_ALGORITHM).update(bytes).digest(DIGEST_ENCODING);

export const classifyDeployedScript = ({ deployedBytes, path, bundleBytes, catalog = KIT_FOLDER_PRIORS }) => {
  const deployedDigest = digestOf(deployedBytes);
  if (deployedDigest === digestOf(bundleBytes)) return CURRENT;
  return catalog.some((row) => row.path === path && row.sha256 === deployedDigest) ? PRIOR : CUSTOM;
};
