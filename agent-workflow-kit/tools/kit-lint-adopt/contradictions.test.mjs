import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, it } from 'node:test';
import { execCmdFor } from '../gates-init.mjs';
import { shellQuoteArg } from '../review-state.mjs';
import * as lint from '../../references/scripts/kit-lint/index.mjs';
import { CONFIG_PATH, deploy, isKitCall, newRoot, printAnswer, recordSpawn, runFiles, spawnAnswer, write, writeInstalled } from './project-harness.test.mjs';

const PM = 'npm';
const OWN = 'eslint.config.mjs';
const OWN_CONFIG_BODY = 'export default [];';
const ID = 'no-var';
const OTHER_ID = 'max-params';
const PRINT = '--print-config';
const FIRST = 'src/a file.js';
const FILES = runFiles(['src/z.js', 'src/z.ts', FIRST, 'src/a.ts']);
const oneFile = runFiles([FIRST]);
const commandFor = (path, kit) => execCmdFor(PM, ['eslint', kit ? `--config ${CONFIG_PATH}` : '', PRINT, shellQuoteArg(path)].filter(Boolean).join(' ')).cmd;
const project = (context, name = OWN) => {
  const root = deploy(newRoot(context));
  write(root, { path: name, body: OWN_CONFIG_BODY });
  for (const path of FILES.files) write(root, { path, body: 'export const value = 1;' });
  return root;
};
const probe = (probeContradictions, { root, files = oneFile, answer }) => {
  const { calls, spawnSync } = recordSpawn(answer);
  const result = probeContradictions({ root, pm: PM, runFiles: files, deps: { spawnSync } });
  return { result, calls };
};
const assertCommands = ({ calls, root, paths }) => {
  const actual = calls.map(({ file, args, options }) => {
    assert.equal(file, 'bash');
    assert.equal(options.cwd, root);
    assert.equal(options.encoding, 'utf8');
    assert.equal(args[0], '-c');
    assert.equal(args.length, 2);
    return args[1];
  });
  const expected = paths.flatMap((path) => [commandFor(path, false), commandFor(path, true)]);
  assert.deepEqual(actual.sort(), expected.sort());
};

describe("spec:kit-lint-adopt/S9 the contradiction probe: with a root flat config and every needed pin fitting, the project's own ESLint prints one config per extension present, on the first run file of that extension, with no --config; a table id it sets otherwise is listed as your config sets X, the kit's check sets Y, a severity read in its numeric or word form alike; an OPPOSITE_PAIRS entry is listed only when both sides are active on the file, a kit id an exception turns off there making no line; a failed or ignored probe is said and lists nothing for it; no flat config runs no probe and says nothing; a needed pin not fitting gives the not-compared note", () => {
  it('compares exactly the first path per extension, through separate own and kit configs', async (context) => {
    const { probeContradictions } = await import('./contradictions.mjs');
    const root = project(context);
    const answer = (call) => printAnswer(isKitCall(call) ? { [ID]: [2] } : { [ID]: ['warn'] });
    const { result, calls } = probe(probeContradictions, { root, files: FILES, answer });
    assertCommands({ calls, root, paths: [FIRST, 'src/a.ts'] });
    assert.equal(result.state, 'listed');
    assert.equal(result.items.length, 2);
    assert.deepEqual(result.notes, []);
    for (const extension of ['.js', '.ts']) {
      const item = result.items.find((line) => line.includes(extension));
      assert.ok(item, extension);
      assert.ok(item.includes(ID));
      assert.match(item, /your config sets/i);
      assert.match(item, /kit.s check sets/i);
      assert.match(item, /warn|\b1\b/i);
      assert.match(item, /error|\b2\b/i);
    }
    assert.equal(readFileSync(join(root, OWN), 'utf8'), OWN_CONFIG_BODY);
  });

  it('compares severity words and numbers alike, but lists a differing option', async (context) => {
    const { probeContradictions } = await import('./contradictions.mjs');
    const root = project(context);
    const own = { [ID]: ['error'], [OTHER_ID]: ['error', { max: 3 }] };
    const kit = { [ID]: [2], [OTHER_ID]: [2, { max: 2 }], 'prefer-const': [2] };
    const answer = (call) => printAnswer(isKitCall(call) ? kit : own);
    const { result } = probe(probeContradictions, { root, answer });
    assert.equal(result.state, 'listed');
    assert.equal(result.items.length, 1);
    assert.ok(result.items[0].includes(OTHER_ID));
    assert.match(result.items[0], /max.*3/);
    assert.match(result.items[0], /max.*2/);
    assert.deepEqual(result.notes, []);
  });

  for (const [ownSeverity, kitSeverity, expected] of [[2, 2, true], ['off', 2, false], [2, 'off', false], ['warn', 2, true], [2, 'warn', false]]) {
    it(`lists opposite pairs only with active own ${ownSeverity} and kit ${kitSeverity}`, async (context) => {
      const { probeContradictions } = await import('./contradictions.mjs');
      const root = project(context);
      for (const pair of lint.OPPOSITE_PAIRS) {
        const own = { [pair.id]: [ownSeverity, ...(pair.option ? [pair.option] : [])] };
        const kit = { [pair.kitId]: [kitSeverity] };
        const answer = (call) => printAnswer(isKitCall(call) ? kit : own);
        const { result } = probe(probeContradictions, { root, answer });
        assert.equal(result.state, 'listed');
        assert.deepEqual(result.notes, []);
        assert.equal(result.items.length, expected ? 1 : 0, pair.id);
        if (expected) {
          assert.ok(result.items[0].includes(pair.kitId));
          assert.match(result.items[0], /opposite/i);
        }
      }
    });
  }

  it('does not list func-style when its option does not demand the opposite form', async (context) => {
    const { probeContradictions } = await import('./contradictions.mjs');
    const root = project(context);
    const pair = lint.OPPOSITE_PAIRS.find(({ option }) => option);
    const answer = (call) => printAnswer(isKitCall(call) ? { [pair.kitId]: [2] } : { [pair.id]: [2, 'expression'] });
    assert.deepEqual(probe(probeContradictions, { root, answer }).result, { state: 'listed', items: [], notes: [] });
  });

  it('does not list a table id turned off by a kit exception', async (context) => {
    const { probeContradictions } = await import('./contradictions.mjs');
    const root = project(context);
    const answer = (call) => printAnswer(isKitCall(call) ? { [ID]: [0] } : { [ID]: [2] });
    assert.deepEqual(probe(probeContradictions, { root, answer }).result, { state: 'listed', items: [], notes: [] });
  });

  for (const [label, failed, cause] of [
    ['non-zero', spawnAnswer({ status: 2, stderr: 'config error' }), /2|config error/i],
    ['non-JSON', spawnAnswer({ stdout: 'not json' }), /JSON/i],
    ['ignored empty answer', spawnAnswer({ stdout: '' }), /ignored|empty|no.*(config|answer)/i],
    ['ignored undefined answer', spawnAnswer({ stdout: 'undefined\n' }), /ignored|undefined|JSON/i],
  ]) {
    for (const side of ['own', 'kit']) {
      it(`reports a single note for ${side} ${label} and keeps the other extension's result`, async (context) => {
        const { probeContradictions } = await import('./contradictions.mjs');
        const root = project(context);
        const answer = (call) => {
          if (call.args[1].includes(shellQuoteArg(FIRST)) && isKitCall(call) === (side === 'kit')) return failed;
          return printAnswer(isKitCall(call) ? { [ID]: [2] } : { [ID]: [1] });
        };
        const { result } = probe(probeContradictions, { root, files: FILES, answer });
        assert.equal(result.state, 'listed');
        assert.equal(result.notes.length, 1);
        assert.ok(result.notes[0].includes(FIRST));
        assert.ok(result.notes[0].includes(extname(FIRST)));
        assert.match(result.notes[0], cause);
        assert.equal(result.items.length, 1);
        assert.match(result.items[0], /\.ts/);
        assert.ok(result.items[0].includes(ID));
      });
    }
  }

  it('answers failed with the cause when the flat config cannot be read', async (context) => {
    const { probeContradictions } = await import('./contradictions.mjs');
    const root = project(context);
    const stat = () => { throw Object.assign(new Error('EACCES: refused'), { code: 'EACCES' }); };
    const { calls, spawnSync } = recordSpawn();
    const result = probeContradictions({ root, pm: PM, runFiles: oneFile, deps: { spawnSync, stat } });
    assert.equal(result.state, 'failed');
    assert.deepEqual(result.items, []);
    assert.ok(result.notes.some((note) => note.includes('EACCES')), result.notes.join('\n'));
    assert.deepEqual(calls, []);
  });

  it('answers failed when every extension probe fails', async (context) => {
    const { probeContradictions } = await import('./contradictions.mjs');
    const root = project(context);
    const answer = () => spawnAnswer({ status: 2, stderr: 'config error' });
    const { result } = probe(probeContradictions, { root, files: FILES, answer });
    assert.equal(result.state, 'failed');
    assert.deepEqual(result.items, []);
    assert.equal(result.notes.length, 2);
  });

  for (const name of [undefined, '.eslintrc.json', 'biome.json', '.oxlintrc.json']) {
    it(`does not probe without a flat config (${name ?? 'none'})`, async (context) => {
      const { probeContradictions } = await import('./contradictions.mjs');
      const root = deploy(newRoot(context));
      if (name) write(root, { path: name, body: '{}' });
      const { result, calls } = probe(probeContradictions, { root });
      assert.deepEqual(result, { state: 'none', items: [], notes: [] });
      assert.deepEqual(calls, []);
    });
  }

  for (const extension of ['js', 'mjs', 'cjs', 'ts', 'mts', 'cts']) {
    it(`recognizes eslint.config.${extension}`, async (context) => {
      const { probeContradictions } = await import('./contradictions.mjs');
      const root = project(context, `eslint.config.${extension}`);
      const { result, calls } = probe(probeContradictions, { root, answer: () => printAnswer({}) });
      assert.equal(result.state, 'listed');
      assertCommands({ calls, root, paths: [FIRST] });
    });
  }

  it('adopt preview says the settings were not compared when a needed pin is missing', async (context) => {
    const { previewAdopt } = await import('./adopt.mjs');
    const root = project(context);
    const [missing, ...pins] = lint.readPins();
    for (const pin of pins) writeInstalled(root, pin);
    const { calls, spawnSync } = recordSpawn();
    const answer = previewAdopt({ root, deps: { spawnSync, readProjectRunFiles: () => oneFile } });
    assert.equal(answer.code, 0, answer.lines.join('\n'));
    const note = answer.lines.find((line) => /not compared/i.test(line));
    assert.ok(note);
    assert.match(note, /missing|not installed|pin/i);
    assert.match(answer.lines.join('\n'), new RegExp(missing.name));
    assert.deepEqual(calls, []);
  });
});
