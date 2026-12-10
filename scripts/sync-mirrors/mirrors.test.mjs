import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BRIDGE_FAMILY_PREFIX, KIT_BRIDGES, KIT_DIRECTORY, BRIDGE_MANIFEST_FILE, PAYLOAD_PRUNE_FAMILY, REFERENCE_SCRIPTS_FAMILY, TEMPLATES_FAMILY,
  TEXT_ENCODING, makeRoot, seedFamily,
} from './fixture.mjs';
import { BRIDGE_DIRECTORIES } from './manifest.mjs';
import { planAllMirrors, syncBridgeMirror } from './mirrors.mjs';

const BUMPED_MANIFEST = '{"version":"9.9.9"}\n';
const OTHER_MANIFEST = '{"version":"8.8.8"}\n';

describe('syncBridgeMirror — the root-parameterized --bump hook (D5)', () => {
  it('re-syncs exactly the named bridge and returns the applied changes', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    writeFileSync(join(root, BRIDGE_DIRECTORIES[0], BRIDGE_MANIFEST_FILE), BUMPED_MANIFEST);
    writeFileSync(join(root, BRIDGE_DIRECTORIES[1], BRIDGE_MANIFEST_FILE), OTHER_MANIFEST);
    const changes = syncBridgeMirror(root, BRIDGE_DIRECTORIES[0]);
    assert.equal(changes.length, 1);
    assert.equal(readFileSync(join(root, KIT_BRIDGES, BRIDGE_DIRECTORIES[0], BRIDGE_MANIFEST_FILE), TEXT_ENCODING), BUMPED_MANIFEST, 'the named bridge mirror is byte-identical again');
    assert.notEqual(readFileSync(join(root, KIT_BRIDGES, BRIDGE_DIRECTORIES[1], BRIDGE_MANIFEST_FILE), TEXT_ENCODING), OTHER_MANIFEST, 'the OTHER bridge mirror is untouched');
  });
  it('rejects a non-bridge dir loudly', (testContext) => {
    assert.throws(() => syncBridgeMirror(makeRoot(testContext), KIT_DIRECTORY), /not a bridge dir/);
  });
});
describe('planAllMirrors covers every family', () => {
  it('reports the bridge and existing shared families in order, with no retired root-scripts family', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const families = planAllMirrors(root).map((plan) => plan.family);
    const existing = [
      `${BRIDGE_FAMILY_PREFIX}${BRIDGE_DIRECTORIES[0]}`, `${BRIDGE_FAMILY_PREFIX}${BRIDGE_DIRECTORIES[1]}`, REFERENCE_SCRIPTS_FAMILY, TEMPLATES_FAMILY,
      PAYLOAD_PRUNE_FAMILY,
    ];
    assert.deepEqual(families.filter((family) => existing.includes(family)), existing);
    assert.equal(families.includes('root-scripts'), false);
  });
});
