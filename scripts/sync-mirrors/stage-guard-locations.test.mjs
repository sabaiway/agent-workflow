import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CHECK_FLAG, LINE_BREAK, STAGE_GUARD_LOCATIONS_FAMILY, STAGE_GUARD_PATH, STAGE_TABLE_PATH, TEXT_ENCODING, describeRun, makeRoot, run,
  seedFamily,
} from './fixture.mjs';

describe('stage-guard-locations sync', () => {
  it('checks stage guard drift without writes, restores only the generated region, then checks clean', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const path = join(root, STAGE_GUARD_PATH);
    const original = readFileSync(path, TEXT_ENCODING);
    const begin = original.match(/^\/\/[^\n]*generated[^\n]*sync-mirrors\.mjs[^\n]*$/m)?.[0];
    const end = original.match(/^\/\/[^\n]*end[^\n]*generated[^\n]*$/m)?.[0];
    assert.ok(begin && end && original.indexOf(begin) < original.indexOf(end), 'generated region begin and end lines');
    const region = original.slice(original.indexOf(begin), original.indexOf(end) + end.length);
    const expected = original.replace(begin, `// preserved above the generated region${LINE_BREAK}${begin}`).replace(end, `${end}${LINE_BREAK}// preserved below the generated region`);
    const drifted = expected.replace(region, `${begin}${LINE_BREAK}// drifted generated region${LINE_BREAK}${end}`);
    assert.notEqual(drifted, expected);
    writeFileSync(path, drifted);
    const check = run([CHECK_FLAG], root);
    assert.equal(check.code, 1, check.errorText);
    assert.ok(check.text.split(LINE_BREAK).includes(`${STAGE_GUARD_LOCATIONS_FAMILY}: would write ${STAGE_GUARD_PATH}`), check.text);
    assert.deepEqual(readFileSync(path), Buffer.from(drifted));
    const apply = run([], root);
    assert.equal(apply.code, 0, apply.errorText);
    assert.deepEqual(readFileSync(path), Buffer.from(expected));
    const clean = run([CHECK_FLAG], root);
    assert.equal(clean.code, 0, describeRun(clean));
  });
  it('writes the stage ids of the root\'s own table, and refuses by name a table it cannot read or load', (testContext) => {
    const root = makeRoot(testContext);
    seedFamily(root);
    const table = JSON.parse(readFileSync(join(root, STAGE_TABLE_PATH), TEXT_ENCODING));
    assert.ok(readFileSync(join(root, STAGE_GUARD_PATH), TEXT_ENCODING).includes(`const STAGE_IDS = ${JSON.stringify(Object.keys(table.stages))};`));
    rmSync(join(root, STAGE_TABLE_PATH));
    const absent = run([CHECK_FLAG], root);
    assert.equal(absent.code, 1, absent.text);
    assert.ok(describeRun(absent).includes(STAGE_TABLE_PATH), describeRun(absent));
    writeFileSync(join(root, STAGE_TABLE_PATH), '{}\n');
    const refused = run([CHECK_FLAG], root);
    assert.equal(refused.code, 1, refused.text);
    assert.ok(describeRun(refused).includes(STAGE_TABLE_PATH), describeRun(refused));
  });
});
