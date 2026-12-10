import { it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadServiceFragments, mergeServices, renderServiceFacts } from '../../agent-workflow-kit/tools/services/index.mjs';
import {
  CHECK_FLAG, FACTS_FILE, JEV_SERVICE, KIT_BRIDGES, BRIDGE_MANIFEST_FILE, SERVICES_PATH, TEXT_ENCODING, composeFragmentFile, describeRun,
  makeRoot, run, seedFamily, snapshotFiles,
} from './fixture.mjs';
import { BRIDGE_DIRECTORIES } from './manifest.mjs';

it('an unparsable canon bridge manifest fails LOUD naming the file and writes no facts file', (testContext) => {
  const root = makeRoot(testContext);
  seedFamily(root);
  const manifest = join(root, BRIDGE_DIRECTORIES[0], BRIDGE_MANIFEST_FILE);
  writeFileSync(manifest, '{ not json');
  rmSync(join(root, BRIDGE_DIRECTORIES[1], FACTS_FILE));
  const { code, errorText } = run([], root);
  assert.equal(code, 1);
  assert.ok(errorText.includes(`${manifest}: cannot read or parse canon manifest`), errorText);
  assert.equal(existsSync(join(root, BRIDGE_DIRECTORIES[1], FACTS_FILE)), false);
});

it('spec:services/S5 facts drift and absence are read-only checks, then canon and mirrors render from the root tree', (testContext) => {
  const root = makeRoot(testContext);
  seedFamily(root);
  const servicesDirectory = join(root, SERVICES_PATH);
  const fragmentPath = join(servicesDirectory, composeFragmentFile(JEV_SERVICE));
  const fragment = JSON.parse(readFileSync(fragmentPath, TEXT_ENCODING));
  writeFileSync(fragmentPath, JSON.stringify({ ...fragment, hosts: [...fragment.hosts, 'extra.example'] }));
  const before = snapshotFiles(root);
  const check = run([CHECK_FLAG], root);
  assert.equal(check.code, 1, describeRun(check));
  for (const bridge of BRIDGE_DIRECTORIES) assert.ok(check.text.split(/\s+/).includes(`${bridge}/${FACTS_FILE}`), check.text);
  assert.deepEqual(snapshotFiles(root), before);
  rmSync(join(root, BRIDGE_DIRECTORIES[0], FACTS_FILE));
  const afterDelete = snapshotFiles(root);
  const missing = run([CHECK_FLAG], root);
  assert.equal(missing.code, 1, missing.errorText);
  assert.ok(missing.text.split(/\s+/).includes(`${BRIDGE_DIRECTORIES[0]}/${FACTS_FILE}`), missing.text);
  assert.deepEqual(snapshotFiles(root), afterDelete);
  for (const base of [join(root, BRIDGE_DIRECTORIES[0]), join(root, KIT_BRIDGES, BRIDGE_DIRECTORIES[0])]) {
    const path = join(base, BRIDGE_MANIFEST_FILE);
    const manifest = JSON.parse(readFileSync(path, TEXT_ENCODING));
    writeFileSync(path, JSON.stringify({ ...manifest, services: [...manifest.services].reverse() }));
  }
  const apply = run([], root);
  assert.equal(apply.code, 0, apply.errorText);
  for (const bridge of BRIDGE_DIRECTORIES) {
    const manifest = JSON.parse(readFileSync(join(root, bridge, BRIDGE_MANIFEST_FILE), TEXT_ENCODING));
    const expected = renderServiceFacts(mergeServices(manifest.services, loadServiceFragments({ servicesDir: servicesDirectory })));
    const canon = readFileSync(join(root, bridge, FACTS_FILE));
    assert.equal(canon.toString(TEXT_ENCODING), expected);
    assert.deepEqual(readFileSync(join(root, KIT_BRIDGES, bridge, FACTS_FILE)), canon);
  }
});
