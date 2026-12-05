import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as door from './index.mjs';
import * as flatCatalog from './flat-catalog.mjs';
import * as kitFolderCatalog from './kit-folder-catalog.mjs';
import * as classifier from './classify.mjs';

const PUBLIC_NAMES = Object.freeze([
  'CHECKER_PAIR', 'KIT_FOLDER_PRIORS', 'PRIOR_FILES', 'READER_PAIR',
  'SCRIPT_PRIORS', 'classifyDeployedScript', 'digestOf',
]);
const DOOR = './index.mjs';
const OLD_ENTRY = 'script-priors.mjs';
const TEMPORARY_PREFIX = 'script-priors-import-';
const EVALUATION_FLAGS = Object.freeze(['--input-type=module', '--eval']);
const IMPORT_COMPLETED = 'import completed';
const LINE_END = '\n';
const TEXT_ENCODING = 'utf8';
const EMPTY = '';
const SUCCESS = 0;

describe('spec:script-priors/S1 — the module door', () => {
  it('exports exactly its seven public names as the exports of their own files', () => {
    assert.deepEqual(Object.keys(door).sort(), PUBLIC_NAMES);
    assert.equal(door.CHECKER_PAIR, flatCatalog.CHECKER_PAIR);
    assert.equal(door.PRIOR_FILES, flatCatalog.PRIOR_FILES);
    assert.equal(door.READER_PAIR, flatCatalog.READER_PAIR);
    assert.equal(door.SCRIPT_PRIORS, flatCatalog.SCRIPT_PRIORS);
    assert.equal(door.KIT_FOLDER_PRIORS, kitFolderCatalog.KIT_FOLDER_PRIORS);
    assert.equal(door.classifyDeployedScript, classifier.classifyDeployedScript);
    assert.equal(door.digestOf, classifier.digestOf);
  });

  it('importing from an empty directory only prints the completion line and writes nothing', (testContext) => {
    const directory = mkdtempSync(join(tmpdir(), TEMPORARY_PREFIX));
    testContext.after(() => rmSync(directory, { recursive: true, force: true }));
    const command = `await import(${JSON.stringify(new URL(DOOR, import.meta.url).href)}); console.log(${JSON.stringify(IMPORT_COMPLETED)})`;
    const child = spawnSync(process.execPath, [...EVALUATION_FLAGS, command], {
      cwd: directory, env: { HOME: directory, TMPDIR: directory, XDG_CONFIG_HOME: directory }, encoding: TEXT_ENCODING,
    });
    assert.ifError(child.error);
    assert.equal(child.status, SUCCESS, child.stderr);
    assert.equal(child.stdout, `${IMPORT_COMPLETED}${LINE_END}`);
    assert.equal(child.stderr, EMPTY);
    assert.deepEqual(readdirSync(directory, { recursive: true }), []);
  });

  it('leaves no entry at the old flat module path', () => {
    assert.ok(!readdirSync(new URL('../', import.meta.url)).includes(OLD_ENTRY), OLD_ENTRY);
  });
});
