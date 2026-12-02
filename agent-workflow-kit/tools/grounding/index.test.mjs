import { it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  EMPTY, LINE_END, SUCCESS, TEXT_ENCODING, makeTemporaryDirectory,
} from './harness.test.mjs';

const IMPORT_COMPLETED = 'import completed';
const OLD_ENTRY = '../grounding.mjs';
const DOOR = './index.mjs';
const evaluationFlags = ['--input-type=module', '--eval'];
const publicNames = ['DEFAULT_MAX_PROMPT_BYTES', 'assertScratchDestination', 'runGrounding', 'trimToBudget'];

it('spec:grounding/S1 — the door exports only its public names and importing it has no effect', async (testContext) => {
  const module = await import('./index.mjs');
  assert.deepEqual(Object.keys(module).sort(), publicNames);
  const directory = makeTemporaryDirectory(testContext);
  const before = readdirSync(directory, { recursive: true }).sort();
  const command = `await import(${JSON.stringify(new URL(DOOR, import.meta.url).href)}); console.log(${JSON.stringify(IMPORT_COMPLETED)})`;
  const child = spawnSync(process.execPath, [...evaluationFlags, command], {
    cwd: directory, env: { HOME: directory, TMPDIR: directory, XDG_CONFIG_HOME: directory }, encoding: TEXT_ENCODING,
  });
  assert.ifError(child.error);
  assert.equal(child.status, SUCCESS, child.stderr);
  assert.equal(child.stdout, `${IMPORT_COMPLETED}${LINE_END}`);
  assert.equal(child.stderr, EMPTY);
  assert.deepEqual(readdirSync(directory, { recursive: true }).sort(), before);
  assert.equal(existsSync(join(import.meta.dirname, OLD_ENTRY)), false);
});
