import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKER_CLAIM, classifyCheckerClaim } from './checker-claim.mjs';
import { CI_ROW } from './ci-suite/ci-suite-harness.test.mjs';
import { FLOW_SCHEMA_VERSION } from './orchestration-config.mjs';

const loaded = await import('./gates-declaration.mjs').catch(() => ({}));
const HERE = dirname(fileURLToPath(import.meta.url));
const PROJECT = mkdtempSync(join(tmpdir(), 'gates-declaration-'));
after(() => rmSync(PROJECT, { recursive: true, force: true }));
const CLAIMS = [
  ['control-bytes', 'control-bytes.mjs', 'control-bytes.mjs', '--check'],
  ['plan-shape', 'plan-shape-cli.mjs', 'plan-shape-cli.mjs', '--check --in-flight'],
  ['spec-check', 'spec-check-cli.mjs', 'spec-check-cli.mjs', '--all'],
  ['spec-coverage', 'spec-coverage-cli.mjs', 'spec-coverage-cli.mjs', '--check'],
  ['project-rules', 'rules-cli.mjs', 'project-rules/rules-cli.mjs', '--check'],
];
const claims = () => {
  assert.ok(Array.isArray(loaded.KIT_CHECKER_CLAIMS), 'gates-declaration.mjs KIT_CHECKER_CLAIMS is absent');
  return loaded.KIT_CHECKER_CLAIMS;
};
const gate = (cmd) => ({ id: 'any', title: 'any', cmd });
const canonicalCmd = (path, tail) => `node "${join(HERE, path)}" ${tail}`;
const vendoredCmd = (basename, tail) => {
  const copy = join(PROJECT, 'vendor', basename);
  mkdirSync(dirname(copy), { recursive: true });
  writeFileSync(copy, '// a copy\n');
  return `node "${copy}" ${tail}`;
};

describe('spec:checker-gates/S13 the kit-owned predicate learns the declarable checkers', () => {
  it('exports KIT_CHECKER_CLAIMS in candidate order, each a frozen { id, basename, path, tail, screen } at the tools dir joined with path', () => {
    const table = claims();
    assert.ok(Object.isFrozen(table));
    assert.deepEqual(table.map(({ id, basename, path, tail }) => [id, basename, path, tail]), CLAIMS);
    for (const claim of table) {
      assert.ok(Object.isFrozen(claim), claim.id);
      assert.deepEqual(Reflect.ownKeys(claim).sort(), ['basename', 'id', 'path', 'screen', 'tail']);
      assert.equal(claim.basename, claim.path.split('/').at(-1), claim.id);
      assert.equal(claim.screen.canonical, join(HERE, claim.path));
      assert.equal(classifyCheckerClaim(claim.screen, canonicalCmd(claim.path, claim.tail), PROJECT), CHECKER_CLAIM.CANONICAL);
    }
  });

  it('answers yes for the canonical claim of each claim entry', () => {
    for (const [id, , path, tail] of CLAIMS) {
      assert.equal(loaded.isKitOwnedCheckerGate(gate(canonicalCmd(path, tail)), PROJECT), true, id);
    }
  });

  it('answers no for a tool-elsewhere copy, a wrong tail and another command', () => {
    for (const [id, basename, path, tail] of CLAIMS) {
      assert.equal(loaded.isKitOwnedCheckerGate(gate(canonicalCmd(path, tail)), PROJECT), true, `${id} canonical`);
      assert.equal(loaded.isKitOwnedCheckerGate(gate(vendoredCmd(basename, tail)), PROJECT), false, `${id} elsewhere`);
      assert.equal(loaded.isKitOwnedCheckerGate(gate(canonicalCmd(path, `${tail} --help`)), PROJECT), false, `${id} masked`);
    }
    assert.equal(loaded.isKitOwnedCheckerGate(gate('npm test'), PROJECT), false);
  });

  it('keeps the review-dependent predicate and FINAL_CORE_CHECKS as they were', () => {
    for (const [id, , path, tail] of CLAIMS) {
      assert.equal(loaded.isReviewDependentGate(gate(canonicalCmd(path, tail)), PROJECT), false, id);
    }
    assert.equal(loaded.isReviewDependentGate(gate(canonicalCmd('review-state.mjs', '--check')), PROJECT), true);
    assert.deepEqual(loaded.FINAL_CORE_CHECKS.map(({ name }) => name), ['review-state', 'coverage-check']);
    assert.equal(loaded.isKitOwnedCheckerGate(gate(canonicalCmd('source-size-check.mjs', '--check')), PROJECT), true);
  });
});

const GREEN_CHECK = { id: 'green-check', title: 'Green check', cmd: 'true' };
const reviewState = { id: 'review-state', title: 'Review state', cmd: canonicalCmd('review-state.mjs', '--check') };
const coverageChecker = { id: 'coverage-check', title: 'Coverage check', cmd: canonicalCmd('coverage-check.mjs', '--check') };
const ciDeclarations = [
  {
    name: "a row at another kit's path is left out, against code that counts it as any gate or asks for this kit's own path",
    gates: [reviewState, GREEN_CHECK, CI_ROW, coverageChecker], subset: [GREEN_CHECK],
  },
  {
    name: 'with the coverage checker absent the row stays, against code that reads the row alone',
    gates: [reviewState, GREEN_CHECK, CI_ROW], subset: [GREEN_CHECK, CI_ROW],
  },
  {
    name: 'with the coverage checker not last the row stays, against code that asks only whether a checker is declared',
    gates: [reviewState, CI_ROW, coverageChecker, GREEN_CHECK], subset: [CI_ROW, GREEN_CHECK],
  },
  {
    name: 'with review-state absent and the coverage checker last the row stays, against code that asks only whether the last gate is the checker',
    gates: [GREEN_CHECK, CI_ROW, coverageChecker], subset: [GREEN_CHECK, CI_ROW],
  },
];
const subsetIdRows = [
  {
    name: 'the row is left out of the ids too, against a factory that derives a subset of its own',
    gates: [reviewState, GREEN_CHECK, CI_ROW, coverageChecker], expectedIds: [GREEN_CHECK.id],
  },
  {
    name: 'with the coverage checker absent the row stays in the ids too, against a factory that reads the row alone',
    gates: [reviewState, GREEN_CHECK, CI_ROW], expectedIds: [GREEN_CHECK.id, CI_ROW.id],
  },
];
const writeCiProject = (gates, pregateExclude) => {
  const project = mkdtempSync(join(PROJECT, 'ci-row-'));
  const settings = join(project, 'docs', 'ai');
  mkdirSync(settings, { recursive: true });
  writeFileSync(join(settings, 'gates.json'), JSON.stringify({ gates }));
  writeFileSync(join(settings, 'orchestration.json'), JSON.stringify({ flow: { schema: FLOW_SCHEMA_VERSION, pregateExclude } }));
  return project;
};

// spec:run-gates/S12
describe('the gate that asks CI is left to the final run', () => {
  for (const { name, gates, subset } of ciDeclarations) {
    it(`derivePregateSubsetGates: ${name}`, () => {
      assert.deepEqual(loaded.derivePregateSubsetGates(gates, [], PROJECT), subset);
    });
  }

  for (const { name, gates, expectedIds } of subsetIdRows) {
    it(`derivePregateSubsetIds: ${name}`, () => {
      assert.deepEqual(loaded.derivePregateSubsetIds(writeCiProject(gates, [])), expectedIds);
    });
  }

  it('derivePregateSubsetIds: a row flow.pregateExclude names too changes nothing, against code that takes the row out before it checks the named ids', () => {
    const project = writeCiProject([reviewState, GREEN_CHECK, CI_ROW, coverageChecker], [CI_ROW.id]);
    assert.deepEqual(loaded.derivePregateSubsetIds(project), [GREEN_CHECK.id]);
  });
});
