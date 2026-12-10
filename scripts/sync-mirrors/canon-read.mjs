import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXIT_FAILURE, fail } from './failure.mjs';
import { BRIDGE_DIRECTORIES, composeManifestPath } from './manifest.mjs';
import { validatePostureModel } from './posture-defaults.mjs';
import { decodeStrictUtf8 } from './text.mjs';

const readCanonManifest = (manifestPath) => {
  try {
    return JSON.parse(decodeStrictUtf8(readFileSync(manifestPath)));
  } catch (error) {
    throw fail(EXIT_FAILURE, `${manifestPath}: cannot read or parse canon manifest: ${error.message}`);
  }
};

// Each manifest is checked right after its parse, so every family reads checked fields.
const readCheckedManifest = (root, bridge) => {
  const manifestPath = join(root, composeManifestPath(bridge));
  const manifest = readCanonManifest(manifestPath);
  if (!Array.isArray(manifest?.services)) throw fail(EXIT_FAILURE, `${manifestPath}: the canon manifest names no services list`);
  validatePostureModel(bridge, manifest.posture);
  return manifest;
};

export const readBridgeManifests = (root) => new Map(BRIDGE_DIRECTORIES.map((bridge) => [bridge, readCheckedManifest(root, bridge)]));
