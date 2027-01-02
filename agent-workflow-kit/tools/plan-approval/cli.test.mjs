import assert from 'node:assert/strict';
import childProcess, { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { makeFixtureRepo } from '../../../scripts/testing/fixture-repo.mjs';
import { SPEC_SCHEMA, readSpecDocument } from '../../references/scripts/spec-schema/index.mjs';
import { RECEIPTS_BASENAME } from '../core-evidence-receipts.mjs';
import { canonicalFlowDigest } from '../flow-record-identity.mjs';
import { stripGitLocationEnv } from '../git-env.mjs';
import { judgePlan, readPlanDocument } from '../plan-shape-facts.mjs';
import { buildStoryEpic, makeOtherPlan, makeTree, planWith, write } from '../plan-shape-harness.test.mjs';
import { escapeForDisplay } from '../repo-lex.mjs';
import { getRevisionHomePath } from '../spec-check-ops.mjs';
import {
  approvalCommand, approvedPlanBody, CONTRACT, DIRECTORY_FLAG as CWD_FLAG, ESSENCE_FILENAME, FRONTMATTER, mockEnvironment,
  RECEIPTS_VARIABLE, RECORD_BASENAME as BASENAME, REPORT, specPath, STRUCTURE_REFUSAL,
  composeAcceptedLine, composeContractPlan, composeErrorLine, composeMalformedEntryLine, composeRefusedLine, recordApproval, recordApprovalOfEssence, writeApprovedPlan,
} from './approved-plan-harness.test.mjs';

const CLI = join(import.meta.dirname, 'cli.mjs');
const PLAN = 'docs/plans/guide.md';
const RENAMED = 'docs/plans/renamed.md';
const NAVIGATOR = SPEC_SCHEMA.storePrefix + SPEC_SCHEMA.navigatorFile;
const ESSENCE = 'Keep the guide current.\n';
const RECORD_KEYS = ['schema', 'plan', 'date', 'planDigest', 'contractsDigest', 'contracts', 'essence', 'from', 'approval'].sort();
const HEX = /^[a-f0-9]{64}$/;
const RECORD_COMMAND = /plan-approval\/cli\.mjs\s+record\b/;
const NEW_YES_STEP = /new yes.*plan-approval\/cli\.mjs\s+record\b/s;
const ACCEPT_EXIT = 0;
const REFUSE_EXIT = 1;
const ERROR_EXIT = 2;
const RECORD = 'record';
const CHECK = 'check';
const ESSENCE_FLAG = '--essence-file';
const DIGEST_FLAG = '--digest';
const usageLine = `Usage: ${approvalCommand} record <plan> --essence-file <file> | check <plan> [--digest <approval>] | report [--cwd <dir>]\n`;
const outputOf = (result) => result.stdout + result.stderr;
const NAV_BODY = `${FRONTMATTER}maxLines: 80
kind: index
---
# Specs

${SPEC_SCHEMA.upLinkLine}

## Children
- [guide](./guide.md)
`;
const navigatorRow = `R3 | modify | ${NAVIGATOR} | update the listing | ${specPath}:1`;
const cleanEnv = () => {
  const env = stripGitLocationEnv(process.env);
  delete env.NODE_TEST_CONTEXT;
  delete env.AW_REVIEW_RECEIPTS;
  return env;
};
const git = (argv, cwd) => {
  const result = spawnSync('git', argv, { cwd, env: cleanEnv(), encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
};
const makeRoot = (t) => {
  const root = makeTree('plan-approval-cli');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  write(root, 'docs/readme.md', 'Guide.\n');
  write(root, PLAN, approvedPlanBody);
  return root;
};
const makeRepo = (t, initArgs = []) => makeFixtureRepo((argv) => git(argv), makeRoot(t), initArgs);
const recordPath = (root) => {
  const receipt = join(git(['rev-parse', '--absolute-git-dir'], root).trimEnd(), RECEIPTS_BASENAME);
  return join(dirname(receipt), BASENAME);
};
const readRecords = (root, path = recordPath(root)) => fs.readFileSync(path, 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line));
const writeRecords = (root, entries) => fs.writeFileSync(recordPath(root), entries.map((entry) => JSON.stringify(entry)).join('\n') + '\n');
const essenceFile = (t, essence = ESSENCE) => {
  const scratch = makeTree('plan-approval-cli-essence');
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  write(scratch, 'essence.txt', essence);
  return join(scratch, 'essence.txt');
};
const recordArgs = (plan, file) => ['record', plan, '--essence-file', file];
const invoke = async (main, cwd, argv, env = cleanEnv()) => {
  const output = { stdout: '', stderr: '' };
  const status = await main(argv, {
    cwd,
    env,
    stdout: (chunk) => { output.stdout += chunk; },
    stderr: (chunk) => { output.stderr += chunk; },
  });
  return { status, ...output };
};
const commandsFor = (main, root, file, env = cleanEnv()) => ({
  record: (plan = PLAN) => invoke(main, root, recordArgs(plan, file), env),
  check: (plan = PLAN, ...args) => invoke(main, root, ['check', plan, ...args], env),
});
const raceRecord = (root, plan, file) => new Promise((resolve) => {
  execFile(process.execPath, [CLI, ...recordArgs(plan, file)], { cwd: root, env: cleanEnv(), encoding: 'utf8' },
    (error, stdout, stderr) => resolve({ status: error ? (error.code ?? error.signal) : 0, stdout, stderr }));
});
const expect = (result, status, ...names) => {
  const output = outputOf(result);
  assert.equal(result.status, status, output);
  for (const name of names) assert.ok(output.includes(name), output);
};
const expectNoMatch = (result, plan = PLAN) => {
  expect(result, 1, plan, 'record');
  assert.match(outputOf(result), RECORD_COMMAND);
};
const expectNoEntryStep = (result, plan = PLAN) => {
  expectNoMatch(result, plan);
  assert.match(outputOf(result), /--essence-file/);
  assert.match(outputOf(result), /new yes/i);
};
const expectChangedContract = (result, plan = PLAN) => {
  expectNoMatch(result, plan);
  assert.match(outputOf(result), NEW_YES_STEP);
};
const expectWrongApproval = (result, approved) => {
  expect(result, 1, approved, 'dispatch part');
  assert.doesNotMatch(outputOf(result), RECORD_COMMAND);
};
const putContract = (root, body = CONTRACT) => {
  assert.deepEqual(readSpecDocument(body, 'guide.md').errors, []);
  write(root, specPath, body);
  write(root, PLAN, composeContractPlan());
};
const EPIC_PATH = 'docs/ai/epics/ALPHA.md';
const CLAIM_PATH = 'docs/readme.md';
const STORY_PATH = 'docs/story/guide.md';
const STORY_GOAL = 'Spec: not adopted.\nStory: S1 of ALPHA';
const getStoryPlan = (path = STORY_PATH) => planWith({ goal: STORY_GOAL, ledger: `R1 | modify | ${path} | update the story | ${path}:1` });
const putClaimPlans = (root, field = 'owns', claim = CLAIM_PATH) => {
  write(root, EPIC_PATH, buildStoryEpic(claim, field));
  write(root, STORY_PATH, 'Story document.\n');
  write(root, RENAMED, getStoryPlan());
};
const expectStart = (result, held, step) => {
  expect(result, 1, held, step);
  assert.doesNotMatch(outputOf(result), RECORD_COMMAND);
};
const getEntry = async (root, plan, { legacy = false, from = 'approval' } = {}) => {
  const { approvedParts, composeEntry, digestPlan } = await import('./index.mjs');
  const verdict = judgePlan(root, readPlanDocument(root, plan));
  assert.equal(verdict.accepted, true, JSON.stringify(verdict.result.findings));
  const { goal, rows, verification } = approvedParts(verdict.text, verdict);
  const planDigest = legacy ? canonicalFlowDigest({ goal, rows, verification }) : digestPlan(verdict.text, verdict);
  return composeEntry({ plan, date: '2026-11-24', planDigest, contractsDigest: canonicalFlowDigest([]), contracts: [], essence: ESSENCE, from });
};

describe('spec:plan-approval/S4 record command', () => {
  it('appends exactly the strict nine fields beside review receipts and preserves the essence bytes', async (t) => {
    const gitDirectory = makeTree('plan-approval-git-dir');
    t.after(() => fs.rmSync(gitDirectory, { recursive: true, force: true }));
    const root = makeRepo(t, ['--separate-git-dir', gitDirectory]);
    const essence = '  Caf\u00e9 \u8a08\u753b\r\n\n';
    expect(await raceRecord(root, PLAN, essenceFile(t, essence)), 0);
    const [entry, ...extra] = readRecords(root);
    assert.deepEqual(extra, []);
    assert.deepEqual(Object.keys(entry).sort(), RECORD_KEYS);
    assert.equal(entry.schema, 1);
    assert.equal(entry.plan, PLAN);
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(entry.planDigest, HEX);
    assert.match(entry.contractsDigest, HEX);
    assert.deepEqual(entry.contracts, []);
    assert.equal(entry.contractsDigest, canonicalFlowDigest([]));
    assert.equal(entry.essence, essence);
    assert.equal(entry.from, 'approval');
    assert.equal(entry.approval, canonicalFlowDigest({ planDigest: entry.planDigest, contractsDigest: entry.contractsDigest, essence }));
    assert.equal(dirname(recordPath(root)), gitDirectory);
    assert.ok(!fs.existsSync(join(root, 'docs/plans', BASENAME)));
    assert.match(fs.readFileSync(join(import.meta.dirname, 'record.mjs'), 'utf8'), /import\s*\{[^}]*\bcreateStoreAppendLane\b[^}]*\}\s*from\s*['"]\.\.\/store-append\.mjs['"]/);
  });

  it('does not write a repeated approval and plan on the same or another date', (t) => {
    const root = makeRepo(t);
    recordApprovalOfEssence(root, { planPath: PLAN, essence: ESSENCE });
    const path = recordPath(root);
    const initial = fs.readFileSync(path, 'utf8');
    recordApprovalOfEssence(root, { planPath: PLAN, essence: ESSENCE });
    assert.equal(fs.readFileSync(path, 'utf8'), initial);
    const [entry] = readRecords(root);
    writeRecords(root, [{ ...entry, date: '2000-01-01' }]);
    const older = fs.readFileSync(path, 'utf8');
    recordApprovalOfEssence(root, { planPath: PLAN, essence: ESSENCE });
    assert.equal(fs.readFileSync(path, 'utf8'), older);
  });

  it('serializes two concurrent identical records and exits zero for both', async (t) => {
    const root = makeRepo(t);
    const file = essenceFile(t);
    const results = await Promise.all([raceRecord(root, PLAN, file), raceRecord(root, PLAN, file)]);
    results.forEach((result) => expect(result, 0));
    assert.equal(readRecords(root).length, 1);
  });

  it('records the same approval under a renamed plan and the new path matches', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    recordApprovalOfEssence(root, { planPath: PLAN, essence: ESSENCE });
    fs.renameSync(join(root, PLAN), join(root, RENAMED));
    recordApprovalOfEssence(root, { planPath: RENAMED, essence: ESSENCE });
    const entries = readRecords(root);
    assert.deepEqual(entries.map(({ plan }) => plan), [PLAN, RENAMED]);
    assert.equal(entries[0].approval, entries[1].approval);
    expect(await invoke(main, root, ['check', RENAMED, '--digest', entries[1].approval]), 0);
  });

  it('keeps both distinct plans recorded concurrently', async (t) => {
    const root = makeRepo(t);
    const file = essenceFile(t);
    write(root, RENAMED, approvedPlanBody.replace('Keep the guide current.', 'Improve the guide.'));
    const results = await Promise.all([raceRecord(root, PLAN, file), raceRecord(root, RENAMED, file)]);
    results.forEach((result) => expect(result, 0));
    const entries = readRecords(root);
    assert.deepEqual(entries.map(({ plan }) => plan).sort(), [PLAN, RENAMED].sort());
    assert.notEqual(entries[0].approval, entries[1].approval);
  });

  it('refuses a plan without approved parts and unreadable or refused contracts at exit one', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    const args = recordArgs(PLAN, essenceFile(t));
    write(root, PLAN, approvedPlanBody.replace('## Verification', '## Missing verification'));
    expect(await invoke(main, root, args), 1, PLAN);
    write(root, PLAN, composeContractPlan());
    expect(await invoke(main, root, args), 1, specPath);
    write(root, specPath, CONTRACT.replace('## Scenarios', '## Missing scenarios'));
    expect(await invoke(main, root, args), 1, specPath);
    assert.ok(!fs.existsSync(recordPath(root)));
  });

  it('reports unreadable plan, unreadable essence and empty or blank essence at exit two', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    const missing = 'docs/plans/missing.md';
    expect(await invoke(main, root, recordArgs(missing, essenceFile(t))), 2, missing);
    const absentEssence = join(root, 'absent.txt');
    expect(await invoke(main, root, recordArgs(PLAN, absentEssence)), 2, absentEssence);
    for (const text of ['', ' \t\n\r\n']) {
      const file = essenceFile(t, text);
      expect(await invoke(main, root, recordArgs(PLAN, file)), 2, file);
    }
    assert.ok(!fs.existsSync(recordPath(root)));
  });

  it('reports no git directory at exit two', async (t) => {
    const { main } = await import('./cli.mjs');
    const root = makeRoot(t);
    const result = await invoke(main, root, recordArgs(PLAN, essenceFile(t)));
    expect(result, 2);
    assert.match(result.stdout + result.stderr, /git (?:dir|repository|work tree)/i);
  });

  it('reports a record the store cannot write at exit two and writes nothing', { skip: process.getuid?.() === 0 ? 'root writes a read-only directory' : false }, async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    const gitDirectory = dirname(recordPath(root));
    const args = recordArgs(PLAN, essenceFile(t));
    fs.chmodSync(gitDirectory, 0o555);
    const result = await invoke(main, root, args).finally(() => fs.chmodSync(gitDirectory, 0o755));
    expect(result, 2, PLAN);
    assert.ok(!fs.existsSync(recordPath(root)));
  });

  it('appendApproval refuses an entry that is not an approval record at exit two and writes nothing', async (t) => {
    const root = makeRepo(t);
    const { appendApproval } = await import('./index.mjs');
    const result = appendApproval({ cwd: root, env: cleanEnv(), entry: { schema: 1, plan: PLAN } });
    assert.equal(result.exitCode, 2, JSON.stringify(result));
    assert.match(result.reason, /malformed/);
    assert.ok(!fs.existsSync(recordPath(root)));
  });
});

describe('spec:plan-approval/S5 check command', () => {
  it('refuses absent record and empty store, then accepts the recorded plan and rejects an incorrect approval', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    const check = (...extra) => invoke(main, root, ['check', PLAN, ...extra]);
    expectNoEntryStep(await check());
    fs.writeFileSync(recordPath(root), '');
    expectNoEntryStep(await check());
    writeApprovedPlan(root, PLAN);
    const [entry] = readRecords(root);
    expect(await check(), 0);
    expect(await check('--digest', entry.approval), 0);
    const wrong = await check('--digest', 'f'.repeat(64));
    expectWrongApproval(wrong, entry.approval);
    write(root, PLAN, approvedPlanBody.replace('Keep the guide current.', 'Retire the guide.'));
    expectNoEntryStep(await check());
  });

  it('excludes navigator rows from the contracts and refuses a contract changed after approval', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    const { digestContract } = await import('./index.mjs');
    putContract(root);
    assert.deepEqual(readSpecDocument(NAV_BODY, SPEC_SCHEMA.navigatorFile).errors, []);
    write(root, NAVIGATOR, NAV_BODY);
    write(root, PLAN, composeContractPlan(navigatorRow));
    recordApproval(root, PLAN);
    const [entry] = readRecords(root);
    assert.deepEqual(entry.contracts, [specPath]);
    assert.equal(entry.contractsDigest, canonicalFlowDigest([[specPath, digestContract(CONTRACT)]]));
    write(root, NAVIGATOR, NAV_BODY.replace('# Specs', '# Contracts'));
    expect(await invoke(main, root, ['check', PLAN]), 0);
    write(root, specPath, CONTRACT.replace('Keep the guide current.', 'Retire the guide.'));
    const changed = await invoke(main, root, ['check', PLAN]);
    expectChangedContract(changed);
  });

  it('uses the recorded plan revision home before the store even when the plan is renamed', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    const { digestContract } = await import('./index.mjs');
    putContract(root, CONTRACT.replace('status: draft', 'status: live'));
    const revision = CONTRACT.replace('Keep the guide current.', 'Improve the guide.').replace('revision: 1', 'revision: 2');
    const homePath = getRevisionHomePath(PLAN, specPath);
    write(root, homePath, revision);
    recordApproval(root, PLAN);
    const [entry] = readRecords(root);
    assert.deepEqual(entry.contracts, [specPath]);
    assert.equal(entry.contractsDigest, canonicalFlowDigest([[specPath, digestContract(revision)]]));
    fs.renameSync(join(root, PLAN), join(root, RENAMED));
    write(root, getRevisionHomePath(RENAMED, specPath), CONTRACT);
    expect(await invoke(main, root, ['check', RENAMED]), 0);
    write(root, homePath, revision.replace('Improve the guide.', 'Retire the guide.'));
    const changed = await invoke(main, root, ['check', RENAMED]);
    expectChangedContract(changed, RENAMED);
  });

  it('names a malformed line and never lets an entry with extra keys match', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    recordApproval(root, PLAN);
    const [entry] = readRecords(root);
    const twice = JSON.stringify(entry).replace(`"plan":${JSON.stringify(entry.plan)}`, `"plan":${JSON.stringify(entry.plan)},"plan":${JSON.stringify(entry.plan)}`);
    assert.notEqual(twice, JSON.stringify(entry));
    for (const line of [JSON.stringify({ ...entry, extra: true }), JSON.stringify({ ...entry, schema: '1' }), 'not JSON', twice]) {
      fs.writeFileSync(recordPath(root), line + '\n');
      const result = await invoke(main, root, ['check', PLAN]);
      expectNoMatch(result);
      assert.match(result.stdout + result.stderr, /(?:line\s+1\b|:1\b)/i);
    }
  });

  it('refuses unchanged plan bytes when the live structure verdict changes', async (t) => {
    const root = makeRepo(t);
    const { main } = await import('./cli.mjs');
    recordApproval(root, PLAN);
    expect(await invoke(main, root, ['check', PLAN]), 0);
    const broken = 'docs/ai/epics/BROKEN.md';
    write(root, broken, '---\ntype: epic\n---\n# Epic: Incomplete\n');
    assert.equal(fs.readFileSync(join(root, PLAN), 'utf8'), approvedPlanBody);
    assert.equal(judgePlan(root, readPlanDocument(root, PLAN)).accepted, false);
    const result = await invoke(main, root, ['check', PLAN]);
    expect(result, 1, broken, 'story-store');
    assert.doesNotMatch(outputOf(result), RECORD_COMMAND);
  });
});

it('spec:plan-approval/S12 first recorded yes wins, including twins and locked preflight', async (t) => {
  const { main } = await import('./cli.mjs');
  const { appendApproval } = await import('./index.mjs');
  const file = essenceFile(t);
  const record = (root, plan, env) => commandsFor(main, root, file, env).record(plan);
  const check = (root, plan, env) => commandsFor(main, root, file, env).check(plan);
  for (const field of ['owns', 'shared']) {
    for (const [first, second] of [[PLAN, RENAMED], [RENAMED, PLAN]]) {
      const root = makeRepo(t);
      putClaimPlans(root, field);
      const body = fs.readFileSync(join(root, first));
      const directory = join(root, 'receipts');
      fs.mkdirSync(directory);
      const overridePath = join(directory, BASENAME);
      const env = { ...cleanEnv(), AW_REVIEW_RECEIPTS: join(directory, RECEIPTS_BASENAME) };
      for (const plan of [first, second]) {
        const draft = await check(root, plan, env);
        expectNoMatch(draft, plan);
        assert.doesNotMatch(outputOf(draft), /story-owns|story-shared/);
      }
      expect(await record(root, first, env), 0);
      const step = first === PLAN ? 'narrow the claim if the story does not need the path' :
        field === 'owns' ? 'carry the change in ALPHA S1 (revise its plan; the yes is asked again)' : 'name the story that carries the file';
      expectStart(await record(root, second, env), first, `wait for ${first}'s Cleanup, or ${step}`);
      assert.equal(readRecords(root, overridePath).length, 1);
      assert.ok(!fs.existsSync(recordPath(root)));
      fs.rmSync(join(root, first));
      expect(await record(root, second, env), 0);
      assert.equal(readRecords(root, overridePath).length, 2);
      fs.writeFileSync(join(root, first), body);
      expectStart(await record(root, RENAMED, env), PLAN, "wait for " + PLAN + "'s Cleanup");
    }
  }
  for (const twin of [false, true]) {
    const root = makeRepo(t);
    putClaimPlans(root);
    const competitor = await getEntry(root, PLAN);
    const candidate = await getEntry(root, RENAMED);
    const inserted = twin ? [competitor, candidate] : [competitor];
    const lock = recordPath(root) + '.lock';
    const open = fs.openSync;
    const attempts = [];
    t.mock.method(fs, 'openSync', (path, flags, ...args) => {
      if (path === lock && flags === 'wx') {
        attempts.push(path);
        writeRecords(root, inserted);
      }
      return open(path, flags, ...args);
    });
    syncBuiltinESMExports();
    try {
      expectStart(await record(root, RENAMED), PLAN, `wait for ${PLAN}'s Cleanup`);
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.equal(attempts.length, 1);
    assert.deepEqual(readRecords(root), inserted);
  }
  const racing = makeRepo(t);
  putClaimPlans(racing);
  const races = await Promise.all([raceRecord(racing, PLAN, file), raceRecord(racing, RENAMED, file)]);
  assert.ok(races.some(({ status }) => status === 0));
  assert.ok(races.every(({ status }) => status === 0 || status === 1));
  const checks = await Promise.all([check(racing, PLAN), check(racing, RENAMED)]);
  assert.ok(checks.filter(({ status }) => status === 0).length <= 1);

  const same = makeRepo(t);
  putClaimPlans(same);
  const copy = getStoryPlan();
  write(same, PLAN, copy);
  expect(await record(same, RENAMED), 0);
  expect(await check(same, PLAN), 0);
  expect(await check(same, RENAMED), 0);
  write(same, PLAN, getStoryPlan(CLAIM_PATH));
  const heldStep = `carry the change in ${RENAMED} (revise it; the yes is asked again)`;
  expectStart(await record(same, PLAN), RENAMED, heldStep);
  const restored = await getEntry(same, PLAN);
  writeRecords(same, [...readRecords(same), restored]);
  for (const [plan, other] of [[PLAN, RENAMED], [RENAMED, PLAN]]) {
    expectStart(await check(same, plan), other, `carry the change in ${other} (revise it; the yes is asked again)`);
  }
  const door = makeRepo(t);
  putClaimPlans(door);
  const candidate = await getEntry(door, RENAMED);
  expect(await record(door, PLAN), 0);
  const previous = readRecords(door);
  assert.equal(appendApproval({ cwd: door, env: cleanEnv(), entry: candidate }).exitCode, 2);
  assert.deepEqual(readRecords(door), previous);
  const own = judgePlan(door, readPlanDocument(door, RENAMED)).story;
  const otherPlans = [makeOtherPlan({ identity: PLAN, digest: previous[0].planDigest, paths: [CLAIM_PATH] })];
  const unlistedGround = Object.defineProperty({ otherPlans }, 'own', { value: own });
  assert.equal(appendApproval({ cwd: door, env: cleanEnv(), entry: candidate, start: unlistedGround }).exitCode, REFUSE_EXIT);
  assert.deepEqual(readRecords(door), previous);
  const carried = { ...candidate, from: 'provision' };
  assert.equal(appendApproval({ cwd: door, env: cleanEnv(), entry: carried, start: { own, otherPlans } }).exitCode, 0);
  assert.deepEqual(readRecords(door), [...previous, carried]);
  const carriedCopy = { ...carried, plan: 'docs/plans/carried-copy.md' };
  assert.equal(appendApproval({ cwd: door, env: cleanEnv(), entry: carriedCopy }).exitCode, 0);
  assert.deepEqual(readRecords(door), [...previous, carried, carriedCopy]);
  fs.rmSync(recordPath(door));
  fs.mkdirSync(recordPath(door));
  expect(await record(door, PLAN), 2, BASENAME);
  expect(await check(door, PLAN), 2, BASENAME);
  const flaky = makeRepo(t);
  putClaimPlans(flaky);
  expect(await record(flaky, RENAMED), 0);
  writeRecords(flaky, [...readRecords(flaky), await getEntry(flaky, PLAN)]);
  const held = readRecords(flaky);
  const spawn = childProcess.spawnSync;
  for (const run of [check, record]) {
    const faults = [];
    t.mock.method(childProcess, 'spawnSync', (command, argv, ...rest) => {
      if (faults.length || command !== 'git' || argv?.[0] !== 'rev-parse' || argv[1] !== '--absolute-git-dir') return spawn(command, argv, ...rest);
      faults.push(argv);
      return { status: 128, stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    });
    syncBuiltinESMExports();
    try {
      expect(await run(flaky, PLAN), 2, 'no git directory');
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.equal(faults.length, 1);
  }
  assert.deepEqual(readRecords(flaky), held);
  const flakyRecord = recordPath(flaky);
  const open = fs.openSync;
  const reads = [];
  t.mock.method(fs, 'openSync', (path, ...args) => {
    if (path === flakyRecord) reads.push(path);
    return open(path, ...args);
  });
  syncBuiltinESMExports();
  try {
    expect(await check(flaky, PLAN), 1, 'story-owns');
    expect(await check(flaky, RENAMED), 0);
  } finally {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  }
  assert.equal(reads.length, 2);
});

it('spec:plan-approval/S13 checks running claims at record and check, including amendments and renames', async (t) => {
  const { main } = await import('./cli.mjs');
  const root = makeRepo(t);
  const file = essenceFile(t);
  const { record, check } = commandsFor(main, root, file);
  putClaimPlans(root);
  expect(await record(PLAN), 0);
  expect(await check(PLAN), 0);
  for (const cross of [false, true]) {
    const separate = makeRepo(t);
    putClaimPlans(separate, 'shared');
    const otherStory = cross ? 'Story: S1 of BETA' : 'Story: S2 of ALPHA';
    const epic = buildStoryEpic(CLAIM_PATH, 'shared');
    if (cross) write(separate, 'docs/ai/epics/BETA.md', epic.replace('Row ALPHA', 'Row BETA'));
    else write(separate, EPIC_PATH, epic.replace('## Queue', `- S2 | Follow-up | depends-on: S1 | owns: none | shared: ${CLAIM_PATH} | state: planned\n## Queue`));
    write(separate, PLAN, getStoryPlan(CLAIM_PATH).replace('Story: S1 of ALPHA', otherStory));
    const calls = commandsFor(main, separate, file);
    for (const plan of [RENAMED, PLAN]) expect(await calls.record(plan), 0);
    for (const plan of [RENAMED, PLAN]) expect(await calls.check(plan), 0);
  }
  fs.rmSync(join(root, PLAN));
  expect(await record(RENAMED), 0);
  expect(await check(RENAMED), 0);
  write(root, PLAN, approvedPlanBody);
  const step = `wait for ${RENAMED}'s Cleanup, or carry the change in ALPHA S1 (revise its plan; the yes is asked again)`;
  for (const body of [approvedPlanBody, planWith({ ledger: `R1 | modify | ${STORY_PATH} | update | ${STORY_PATH}:1\namendments:\nA1 | modify | ${CLAIM_PATH} | update | ${CLAIM_PATH}:1` })]) {
    write(root, PLAN, body);
    for (const result of [await record(PLAN), await check(PLAN)]) {
      expectStart(result, RENAMED, step);
      assert.match(outputOf(result), /story-owns/);
    }
  }
  const moved = 'docs/plans/moved.md';
  fs.renameSync(join(root, RENAMED), join(root, moved));
  expect(await check(moved), 0);
  expectStart(await check(PLAN), moved, `wait for ${moved}'s Cleanup`);
  fs.renameSync(join(root, moved), join(root, RENAMED));
  write(root, RENAMED, getStoryPlan().replace('update the story', 'revise the story'));
  write(root, PLAN, approvedPlanBody);
  expect(await check(PLAN), 0);
});

it('spec:plan-approval/S14 re-records changed claims from the same essence and restores the earlier digest', async (t) => {
  const { main } = await import('./cli.mjs');
  const root = makeRepo(t);
  const file = essenceFile(t);
  const { record, check } = commandsFor(main, root, file);
  putClaimPlans(root, 'owns', STORY_PATH);
  expect(await record(PLAN), 0);
  const legacy = await getEntry(root, RENAMED, { legacy: true });
  writeRecords(root, [...readRecords(root), legacy]);
  expectNoEntryStep(await check(RENAMED), RENAMED);
  expect(await record(RENAMED), 0);
  expect(await check(RENAMED), 0);
  const initial = readRecords(root).at(-1);
  const widened = 'docs/';
  write(root, EPIC_PATH, buildStoryEpic(widened));
  expectNoEntryStep(await check(RENAMED), RENAMED);
  expectStart(await record(RENAMED), PLAN, `wait for ${PLAN}'s Cleanup`);
  assert.equal(readRecords(root).at(-1).approval, initial.approval);
  const separateClaim = 'docs/story/';
  write(root, EPIC_PATH, buildStoryEpic(separateClaim));
  expectNoEntryStep(await check(RENAMED), RENAMED);
  expect(await record(RENAMED), 0);
  expect(await check(RENAMED), 0);
  const widenedEntry = readRecords(root).at(-1);
  assert.notEqual(widenedEntry.planDigest, initial.planDigest);
  assert.equal(widenedEntry.essence, initial.essence);
  const amendmentPath = 'docs/appendix.md';
  write(root, amendmentPath, 'Appendix.\n');
  const expanded = `${separateClaim}, ${amendmentPath}`;
  write(root, EPIC_PATH, buildStoryEpic(expanded));
  write(root, RENAMED, getStoryPlan().replace('## Verification', `amendments:\nA1 | modify | ${amendmentPath} | update appendix | ${STORY_PATH}:1\n\n## Verification`));
  expectNoEntryStep(await check(RENAMED), RENAMED);
  expect(await record(RENAMED), 0);
  expect(await check(RENAMED), 0);
  assert.notEqual(readRecords(root).at(-1).planDigest, initial.planDigest);
  assert.notEqual(readRecords(root).at(-1).planDigest, widenedEntry.planDigest);
  assert.equal(readRecords(root).at(-1).essence, initial.essence);
  write(root, RENAMED, getStoryPlan());
  write(root, EPIC_PATH, buildStoryEpic(STORY_PATH));
  expect(await check(RENAMED, '--digest', initial.approval), 0);
  expect(await check(PLAN), 0);
});

it('spec:plan-approval/S15 refused lines carry only the step for their cause', async (t) => {
  const { main } = await import('./cli.mjs');
  const root = makeRepo(t);
  const file = essenceFile(t);
  const { record, check } = commandsFor(main, root, file);
  putContract(root);
  expectNoEntryStep(await check());
  expect(await record(), 0);
  const [accepted] = readRecords(root);
  const wrong = await check(PLAN, '--digest', 'f'.repeat(64));
  expectWrongApproval(wrong, accepted.approval);
  write(root, specPath, CONTRACT.replace('Keep the guide current.', 'Retire the guide.'));
  const changed = await check();
  expectChangedContract(changed);
  for (const body of [null, 'not a contract']) {
    if (body === null) fs.rmSync(join(root, specPath));
    else write(root, specPath, body);
    for (const result of [await record(), await check()]) {
      expect(result, 1, specPath);
      assert.match(outputOf(result), /fix/i);
      assert.doesNotMatch(outputOf(result), RECORD_COMMAND);
    }
  }
  write(root, specPath, CONTRACT);
  write(root, EPIC_PATH, '---\ntype: epic\n---\n# Broken\n');
  const structure = await check();
  expect(structure, 1, EPIC_PATH, 'story-store');
  assert.doesNotMatch(outputOf(structure), RECORD_COMMAND);
  fs.rmSync(join(root, EPIC_PATH));
  putClaimPlans(root);
  write(root, PLAN, approvedPlanBody);
  recordApproval(root, RENAMED);
  expectStart(await record(), RENAMED, `wait for ${RENAMED}'s Cleanup`);
});

it('spec:plan-approval/S7 executor stops unapproved slices before writes and preserves the slice list', () => {
  const path = 'agent-workflow-kit/references/agents/executor.md';
  const root = join(import.meta.dirname, '../../..');
  const body = fs.readFileSync(join(root, path), 'utf8');
  const previous = git(['show', `HEAD:${path}`], root);
  const sliceList = (text) => text.match(/^- \*\*One slice,[\s\S]*?(?=\n- )/m)?.[0];
  assert.ok(sliceList(previous));
  assert.equal(sliceList(body), sliceList(previous));
  const stop = body.split(/\n(?=- )/).find((bullet) => /dispatch part|aw-plan-approval/.test(bullet));
  assert.ok(stop, 'missing the dispatch approval stop');
  for (const fact of [
    /code or test slice/i, /(?:only|must|requires?)[^.]*brief[^.]*(?:dispatch part|aw-plan-approval)/i,
    /render(?:ed|er)/i, /before any write/i, /check command/i,
    /\bplan\b/, /\bapproval\b/, /(?:non-zero|exit but 0|exit other than 0|exit[^.]*not 0)/i,
    /brief[^.]*plan[^.]*block[^.]*plan/i, /(?:neither|no)[^.]*approved row[^.]*amendment entry[^.]*cover/i,
    /sweep[^.]*concrete paths/i, /(?:stop|refuse)/i, /routine or task slice/i, /kit command/i, /generat/i,
    /(?:hand-writ|hand writ)[^.]*source[^.]*test/i, /outside/i,
  ]) assert.match(stop.replace(/\s+/g, ' '), fact);
});

const FIRST_PLAN = 'docs/plans/first.md';
const SECOND_PLAN = 'docs/plans/second.md';
const THIRD_PLAN = 'docs/plans/third.md';
const MALFORMED_ENTRY = 'not an approval entry';
const UNREADABLE_CONTRACT = 'not a contract';
const changedContract = CONTRACT.replace('Keep the guide current.', 'Retire the guide.');
const wrongApproval = 'f'.repeat(64);
const FIRST_ESSENCE = 'First yes.\n';
const SECOND_ESSENCE = 'Second yes.\n';
const TWO_APPROVALS = Object.freeze([{ plan: PLAN, essence: FIRST_ESSENCE }, { plan: PLAN, essence: SECOND_ESSENCE }]);
const ROW_TASK = 'update the story';
const PHYSICAL_DIRECTORY = 'physical';
const LINKED_DIRECTORY = 'linked';
const RECEIPTS_DIRECTORY = 'receipts';
const LOCK_SUFFIX = '.lock';
const EXCLUSIVE_FLAG = 'wx';
const LOCK_FAILURE = 'denied';
const ACCESS_DENIED = 'EACCES';
const START_REFUSAL = `ALPHA S1 owns docs/readme.md meets docs/plans/guide.md path docs/readme.md; wait for docs/plans/guide.md's Cleanup, or narrow the claim if the story does not need the path`;

const composeAcceptance = ({ plan = PLAN, approval, malformed = '' }) =>
  ({ status: ACCEPT_EXIT, stdout: `${composeAcceptedLine(plan, approval)}\n`, stderr: malformed });
const composeRefusal = ({ plan = PLAN, reason, malformed = '', findings = '' }) =>
  ({ status: REFUSE_EXIT, stdout: '', stderr: `${malformed}${composeRefusedLine(plan, reason)}\n${findings}` });
const composeError = ({ plan = PLAN, reason, malformed = '', findings = '' }) =>
  ({ status: ERROR_EXIT, stdout: '', stderr: `${malformed}${composeErrorLine(plan, reason)}\n${findings}` });
const composeMalformedLine = (root) => `${composeMalformedEntryLine(recordPath(root), 1)}\n`;

const composeContractRows = (...paths) => planWith({
  goal: `Spec: ${specPath}`,
  ledger: paths.map((path, index) => `R${index + 1} | modify | ${path} | revise the contract | ${path}:1`).join('\n'),
});
const putApprovals = async (root, approvals) => {
  const { composeEntry, digestContract } = await import('./index.mjs');
  putContract(root);
  const { planDigest, date } = await getEntry(root, PLAN);
  const contractsDigest = canonicalFlowDigest([[specPath, digestContract(CONTRACT)]]);
  approvals.filter(({ home }) => home).forEach(({ plan, home }) => write(root, getRevisionHomePath(plan, specPath), home));
  return approvals.map(({ plan, essence = ESSENCE, from }) =>
    composeEntry({ plan, date, planDigest, contractsDigest, contracts: [specPath], essence, from }));
};
const putRefusedStructure = (root) => {
  write(root, PLAN, approvedPlanBody.replace('## Verification', '## Missing verification'));
  const { findings } = judgePlan(root, readPlanDocument(root, PLAN)).result;
  assert.ok(findings.length > 0);
  return findings.map(({ line, code, message }) => `${PLAN}:${line}: ${code}: ${message}\n`).join('');
};
const putHeldPlans = async (root, bodies) => {
  Object.entries(bodies).forEach(([plan, body]) => write(root, plan, body));
  const entries = await Promise.all(Object.keys(bodies).map((plan) => getEntry(root, plan)));
  writeRecords(root, [MALFORMED_ENTRY, ...entries]);
};
const failLock = () => { throw Object.assign(new Error(LOCK_FAILURE), { code: ACCESS_DENIED }); };
const mockLock = (context, { path, onOpen, onRelease = () => {} }) => {
  const { openSync, rmSync } = fs;
  const lock = path + LOCK_SUFFIX;
  context.after(() => {
    context.mock.restoreAll();
    syncBuiltinESMExports();
  });
  context.mock.method(fs, 'openSync', (...operands) => {
    const [target, flags] = operands;
    if (target === lock && flags === EXCLUSIVE_FLAG) onOpen();
    return openSync(...operands);
  });
  context.mock.method(fs, 'rmSync', (...operands) => {
    if (operands[0] === lock) onRelease();
    return rmSync(...operands);
  });
  syncBuiltinESMExports();
};

const composeArguments = ({ command, plan, context }) => command === RECORD ? recordArgs(plan, essenceFile(context)) : [CHECK, plan];
const arrangeRefusedStructure = (command) => ({ context, root }) => {
  writeRecords(root, [MALFORMED_ENTRY]);
  const findings = putRefusedStructure(root);
  return {
    argv: composeArguments({ command, plan: PLAN, context }),
    ...composeRefusal({ reason: STRUCTURE_REFUSAL, findings }),
  };
};
const arrangeUnreadablePlan = (command) => ({ context, root }) => {
  fs.mkdirSync(recordPath(root));
  const plan = 'docs/plans/missing.md';
  return {
    argv: composeArguments({ command, plan, context }),
    ...composeError({ plan, reason: `${join(root, plan)} must be a readable regular plan file (absent)` }),
  };
};

const checkRows = Object.freeze([
  ['S5 a check that stops at the first of two approvals refuses the digest of the second', async ({ root }) => {
    const entries = await putApprovals(root, TWO_APPROVALS);
    writeRecords(root, entries);
    const [, { approval }] = entries;
    return { argv: [CHECK, PLAN, DIGEST_FLAG, approval], ...composeAcceptance({ approval }) };
  }],
  ['S5 a check with no digest that answers the last of two approvals', async ({ root }) => {
    const entries = await putApprovals(root, TWO_APPROVALS);
    writeRecords(root, [MALFORMED_ENTRY, ...entries]);
    return { argv: [CHECK, PLAN], ...composeAcceptance({ approval: entries[0].approval, malformed: composeMalformedLine(root) }) };
  }],
  ['S15 a wrong digest that names the last of two approvals', async ({ root }) => {
    const entries = await putApprovals(root, TWO_APPROVALS);
    writeRecords(root, [MALFORMED_ENTRY, ...entries]);
    return {
      argv: [CHECK, PLAN, DIGEST_FLAG, wrongApproval],
      ...composeRefusal({ reason: `accepted approval ${entries[0].approval}; render the dispatch part again`, malformed: composeMalformedLine(root) }),
    };
  }],
  ['S5 an unreadable contract of one entry that stops the check before the entry that matches', async ({ root }) => {
    const entries = await putApprovals(root, [{ plan: FIRST_PLAN, home: UNREADABLE_CONTRACT }, { plan: SECOND_PLAN, essence: SECOND_ESSENCE }]);
    writeRecords(root, entries);
    return { argv: [CHECK, PLAN], ...composeAcceptance({ approval: entries[1].approval }) };
  }],
  ['S15 a changed or unreadable contract that hides the approval a wrong digest missed', async ({ root }) => {
    const entries = await putApprovals(root, [
      { plan: FIRST_PLAN, home: changedContract }, { plan: SECOND_PLAN, home: UNREADABLE_CONTRACT }, { plan: THIRD_PLAN, essence: FIRST_ESSENCE },
    ]);
    writeRecords(root, entries);
    return {
      argv: [CHECK, PLAN, DIGEST_FLAG, wrongApproval],
      ...composeRefusal({ reason: `accepted approval ${entries[2].approval}; render the dispatch part again` }),
    };
  }],
  ['S15 a changed contract that hides the unreadable ones, or only the first of them named', async ({ root }) => {
    const entries = await putApprovals(root, [
      { plan: FIRST_PLAN, home: changedContract }, { plan: SECOND_PLAN, home: UNREADABLE_CONTRACT }, { plan: THIRD_PLAN, home: UNREADABLE_CONTRACT },
    ]);
    writeRecords(root, [MALFORMED_ENTRY, ...entries]);
    return {
      argv: [CHECK, PLAN],
      ...composeRefusal({
        reason: 'contract docs/ai/specs/guide.md at docs/plans/second.specs/guide.md: missing YAML frontmatter; '
          + 'contract docs/ai/specs/guide.md at docs/plans/third.specs/guide.md: missing YAML frontmatter; fix the contract and check again',
        malformed: composeMalformedLine(root),
      }),
    };
  }],
  ['S15 a changed contract that loses the malformed line of the record', async ({ root }) => {
    const entries = await putApprovals(root, [{ plan: FIRST_PLAN, home: changedContract }]);
    writeRecords(root, [MALFORMED_ENTRY, ...entries]);
    return {
      argv: [CHECK, PLAN],
      ...composeRefusal({
        reason: `the contract changed since the yes; obtain a new yes, then ${approvalCommand} record docs/plans/guide.md --essence-file <file>`,
        malformed: composeMalformedLine(root),
      }),
    };
  }],
  ['S5 a provision entry whose contract is read', async ({ root }) => {
    const entries = await putApprovals(root, [{ plan: FIRST_PLAN, home: UNREADABLE_CONTRACT, from: 'provision' }]);
    writeRecords(root, entries);
    return { argv: [CHECK, PLAN], ...composeAcceptance({ approval: entries[0].approval }) };
  }],
  ['S15 a missing entry named before the held plans of its story, or only the first of them named', async ({ root }) => {
    putClaimPlans(root);
    await putHeldPlans(root, {
      [PLAN]: getStoryPlan().replace(ROW_TASK, 'revise the story'),
      [THIRD_PLAN]: getStoryPlan().replace(ROW_TASK, 'rewrite the story'),
    });
    return {
      argv: [CHECK, RENAMED],
      ...composeRefusal({
        plan: RENAMED,
        reason: 'ALPHA S1 is held by docs/plans/guide.md; carry the change in docs/plans/guide.md (revise it; the yes is asked again); '
          + 'ALPHA S1 is held by docs/plans/third.md; carry the change in docs/plans/third.md (revise it; the yes is asked again)',
        malformed: composeMalformedLine(root),
      }),
    };
  }],
  ['S15 a structure refused at check on standard output, or with a malformed line its answer does not carry', arrangeRefusedStructure(CHECK)],
  ['S5 a plan unreadable at check on standard output, or hidden by an unreadable record', arrangeUnreadablePlan(CHECK)],
  ['S12 an unreadable record that hides the findings of a refused structure', ({ root }) => {
    fs.mkdirSync(recordPath(root));
    const findings = putRefusedStructure(root);
    return { argv: [CHECK, PLAN], ...composeError({ reason: `cannot read ${recordPath(root)} (directory)`, findings }) };
  }],
]);

const recordRows = Object.freeze([
  ['S4 a new record on standard error, or under the linked spelling of its path', async ({ context, root }) => {
    const physicalReceipts = join(root, PHYSICAL_DIRECTORY, RECEIPTS_DIRECTORY);
    fs.mkdirSync(physicalReceipts, { recursive: true });
    fs.symlinkSync(PHYSICAL_DIRECTORY, join(root, LINKED_DIRECTORY));
    const path = join(fs.realpathSync(physicalReceipts), BASENAME);
    const { approval } = await getEntry(root, PLAN);
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      env: { ...cleanEnv(), [RECEIPTS_VARIABLE]: join(root, LINKED_DIRECTORY, RECEIPTS_DIRECTORY, RECEIPTS_BASENAME) },
      status: ACCEPT_EXIT, stdout: `plan-approval: RECORDED — docs/plans/guide.md (${approval}) at ${path}\n`, stderr: '',
    };
  }],
  ['S4 a plan recorded under the absolute path it was given by, or its essence sought outside the given directory', async ({ root }) => {
    const plan = join(root, PLAN);
    const file = ESSENCE_FILENAME;
    write(root, file, ESSENCE);
    const { approval } = await getEntry(root, PLAN);
    return {
      argv: recordArgs(plan, file),
      status: ACCEPT_EXIT, stdout: `plan-approval: RECORDED — ${plan} (${approval}) at ${recordPath(root)}\n`, stderr: '',
    };
  }],
  ['S4 an approval already present answered as recorded, or without the malformed line', async ({ context, root }) => {
    const entry = await getEntry(root, PLAN);
    writeRecords(root, [MALFORMED_ENTRY, entry]);
    return { argv: recordArgs(PLAN, essenceFile(context)), ...composeAcceptance({ approval: entry.approval, malformed: composeMalformedLine(root) }) };
  }],
  ['S15 a structure refused at record on standard output, or with a malformed line its answer does not carry', arrangeRefusedStructure(RECORD)],
  ['S4 a plan unreadable at record on standard output, or hidden by an unreadable record', arrangeUnreadablePlan(RECORD)],
  ['S4 a plan outside the repository handed on to the entry check', ({ context, root }) => {
    const cwd = join(root, 'nested');
    fs.mkdirSync(cwd);
    const plan = '../docs/plans/guide.md';
    return {
      cwd, argv: recordArgs(plan, essenceFile(context)),
      ...composeError({ plan, reason: 'plan ../docs/plans/guide.md is not repository-relative' }),
    };
  }],
  ['S4 an essence file that cannot be read named without its cause', ({ root }) => {
    const file = join(root, 'absent.txt');
    return { argv: recordArgs(PLAN, file), ...composeError({ reason: `cannot read essence file ${file} (absent)` }) };
  }],
  ['S4 a refused contract that hides the blank essence', ({ context, root }) => {
    putContract(root);
    write(root, specPath, UNREADABLE_CONTRACT);
    const file = essenceFile(context, ' \n');
    return { argv: recordArgs(PLAN, file), ...composeError({ reason: `essence file ${file} has no non-blank line` }) };
  }],
  ['S4 a contract with no revision home read as if it had one', ({ context, root }) => {
    write(root, PLAN, composeContractRows('docs/ai/specs/Guide.md'));
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeRefusal({ reason: 'cannot resolve the revision home for docs/ai/specs/Guide.md; fix the contract and check again' }),
    };
  }],
  ['S4 a revision home that cannot be read passed over for the store path', ({ context, root }) => {
    putContract(root);
    fs.mkdirSync(join(root, 'docs/plans/guide.specs/guide.md'), { recursive: true });
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeRefusal({
        reason: 'cannot read contract docs/ai/specs/guide.md at docs/plans/guide.specs/guide.md (directory); fix the contract and check again',
      }),
    };
  }],
  ['S4 refused contracts named in ledger order, or all at once', ({ context, root }) => {
    write(root, PLAN, composeContractRows('docs/ai/specs/second.md', 'docs/ai/specs/first.md'));
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeRefusal({
        reason: 'cannot read contract docs/ai/specs/first.md at docs/ai/specs/first.md (absent); fix the contract and check again',
      }),
    };
  }],
  ['S4 only the first error of a refused contract named', ({ context, root }) => {
    const body = CONTRACT.replace('maxLines: 150\n', '').replace('## Scenarios', '## Missing scenarios');
    const messages = readSpecDocument(body, 'guide.md').errors.map(({ message }) => message);
    assert.ok(messages.length > 1);
    write(root, specPath, body);
    write(root, PLAN, composeContractPlan());
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeRefusal({ reason: `contract docs/ai/specs/guide.md at docs/ai/specs/guide.md: ${messages.join('; ')}; fix the contract and check again` }),
    };
  }],
  ['S4 a contract its digest cannot read thrown out of the command', ({ context, root }) => {
    putContract(root, CONTRACT.replace('\n---\n# Spec: guide', '\n--- \n# Spec: guide').replace('\n## Scenarios', '\n---\n\n## Scenarios'));
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeRefusal({
        reason: 'cannot digest contract docs/ai/specs/guide.md: document:12: the leading `---` block contains "# Spec: guide", '
          + 'so it is either frontmatter holding a heading or fence, or a thematic break whose closing `---` '
          + 'belongs to the body — and the two are indistinguishable here. Separate them: keep frontmatter '
          + 'free of `#` and fence lines, or put a blank line and prose before the first `---`.; fix the contract and check again',
      }),
    };
  }],
  ['S12 only the first of two held plans named', async ({ context, root }) => {
    putClaimPlans(root);
    await putHeldPlans(root, { [PLAN]: approvedPlanBody, [THIRD_PLAN]: approvedPlanBody.replace('keep the document current', 'rewrite the document') });
    return {
      argv: recordArgs(RENAMED, essenceFile(context)),
      ...composeRefusal({
        plan: RENAMED, reason: `${START_REFUSAL}; ${START_REFUSAL.replaceAll(PLAN, THIRD_PLAN)}`, malformed: composeMalformedLine(root),
      }),
    };
  }],
]);

const lockedRecordRows = Object.freeze([
  ['S4 a twin of another date landing under the lock recorded a second time', async ({ context, root }) => {
    const path = recordPath(root);
    const twin = await getEntry(root, PLAN);
    mockLock(context, { path, onOpen: () => writeRecords(root, [twin]) });
    return { argv: recordArgs(PLAN, essenceFile(context)), ...composeAcceptance({ approval: twin.approval }) };
  }],
  ['S12 a twin read after a lane refusal that answers before the start rule', async ({ context, root }) => {
    putClaimPlans(root);
    const path = recordPath(root);
    const entries = [await getEntry(root, PLAN), await getEntry(root, RENAMED)];
    mockLock(context, { path, onOpen: () => {
      writeRecords(root, entries);
      failLock();
    } });
    return { argv: recordArgs(RENAMED, essenceFile(context)), ...composeRefusal({ plan: RENAMED, reason: START_REFUSAL }) };
  }],
  ['S12 a start refusal under the lock turned into an error once the record is gone', async ({ context, root }) => {
    putClaimPlans(root);
    const path = recordPath(root);
    const competitor = await getEntry(root, PLAN);
    mockLock(context, { path, onOpen: () => writeRecords(root, [competitor]), onRelease: () => fs.unlinkSync(path) });
    return { argv: recordArgs(RENAMED, essenceFile(context)), ...composeRefusal({ plan: RENAMED, reason: START_REFUSAL }) };
  }],
  ['S4 a twin beside a line malformed under the lock lost, or the line unnamed', async ({ context, root }) => {
    const path = recordPath(root);
    const twin = await getEntry(root, PLAN);
    mockLock(context, { path, onOpen: () => writeRecords(root, [MALFORMED_ENTRY, twin]) });
    return { argv: recordArgs(PLAN, essenceFile(context)), ...composeAcceptance({ approval: twin.approval, malformed: composeMalformedLine(root) }) };
  }],
  ['S4 a line malformed under the lock left unnamed by the error', ({ context, root }) => {
    const path = recordPath(root);
    mockLock(context, { path, onOpen: () => writeRecords(root, [MALFORMED_ENTRY]) });
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeError({
        reason: `refusing to append to a plan approval store carrying 1 malformed line(s) (line 1: invalid approval entry) — inspect ${path}; nothing was written (fail closed)`,
        malformed: composeMalformedLine(root),
      }),
    };
  }],
  ['S4 a record unreadable after the lane refusal unnamed, or the malformed line read before it lost', ({ context, root }) => {
    const path = recordPath(root);
    writeRecords(root, [MALFORMED_ENTRY]);
    mockLock(context, { path, onOpen: () => {
      fs.unlinkSync(path);
      fs.mkdirSync(path);
      failLock();
    } });
    return {
      argv: recordArgs(PLAN, essenceFile(context)),
      ...composeError({
        reason: `cannot create the plan-approval lock ${path}.lock (EACCES) — the store's parent dir must exist and be writable; cannot read ${path} (directory)`,
        malformed: composeMalformedLine(root),
      }),
    };
  }],
]);

const checkAnswer = (arrange) => async (context) => {
  const root = makeRepo(context);
  const { argv, env, cwd = root, ...answer } = await arrange({ context, root });
  const { main } = await import('./cli.mjs');
  assert.deepEqual(await invoke(main, cwd, argv, env), answer);
};

describe('plan-approval answers each state by its whole lines on their own stream', () => {
  for (const [name, arrange] of [...checkRows, ...recordRows, ...lockedRecordRows]) it(name, checkAnswer(arrange));

  it('S4 a created contract left out, a deleted one read, or the pairs in ledger order', async (context) => {
    mockEnvironment(context);
    const root = makeRepo(context);
    const { digestContract } = await import('./index.mjs');
    const paths = ['docs/ai/specs/appendix.md', specPath];
    paths.forEach((path) => write(root, path, CONTRACT));
    write(root, PLAN, composeContractPlan(
      `R3 | delete | docs/ai/specs/retired.md | drop the contract | —`, `R4 | create | ${paths[0]} | add the contract | ${specPath}:1`,
    ));
    recordApproval(root, PLAN);
    const [{ contracts, contractsDigest }] = readRecords(root);
    assert.deepEqual({ contracts, contractsDigest },
      { contracts: paths, contractsDigest: canonicalFlowDigest(paths.map((path) => [path, digestContract(CONTRACT)])) });
  });

  it('S15 a changed contract that does not ask for a recording, or another refusal that does', async (context) => {
    const root = makeRepo(context);
    const { readApproval } = await import('./index.mjs');
    const entries = await putApprovals(root, [{ plan: PLAN }, { plan: FIRST_PLAN, home: changedContract }, { plan: SECOND_PLAN, home: UNREADABLE_CONTRACT }]);
    const answers = entries.map((entry) => {
      writeRecords(root, [entry]);
      const { exitCode, needsRecording = false, missingEntry = false } = readApproval({ cwd: root, env: cleanEnv(), plan: PLAN, approval: wrongApproval });
      return { exitCode, needsRecording, missingEntry };
    });
    assert.deepEqual(answers, [
      { exitCode: REFUSE_EXIT, needsRecording: false, missingEntry: false },
      { exitCode: REFUSE_EXIT, needsRecording: true, missingEntry: false },
      { exitCode: REFUSE_EXIT, needsRecording: false, missingEntry: false },
    ]);
  });

  it('S12 appendApproval accepts a start ground with a part missing, or reads past an unreadable record', async (context) => {
    const root = makeRepo(context);
    const { appendApproval } = await import('./index.mjs');
    const entry = await getEntry(root, PLAN);
    const append = (start) => {
      const { exitCode, reason } = appendApproval({ cwd: root, env: cleanEnv(), entry, start });
      return { exitCode, reason };
    };
    const missingGround = { exitCode: ERROR_EXIT, reason: 'approval entry needs its start ground' };
    const inheritedGround = Object.assign(Object.create({ own: null }), { otherPlans: [] });
    assert.deepEqual([{ otherPlans: [] }, { own: null }, { own: undefined, otherPlans: [] }, inheritedGround].map(append), [missingGround, missingGround, missingGround, missingGround]);
    assert.ok(!fs.existsSync(recordPath(root)));
    fs.mkdirSync(recordPath(root));
    assert.deepEqual(append({ own: null, otherPlans: [] }), { exitCode: ERROR_EXIT, reason: `cannot read ${recordPath(root)} (directory)` });
  });

  it('S12 a held plan of the same digest and story refuses the entry', async (context) => {
    const root = makeRepo(context);
    const { appendApproval } = await import('./index.mjs');
    putClaimPlans(root);
    const entry = await getEntry(root, RENAMED);
    const held = { ...entry, plan: THIRD_PLAN };
    writeRecords(root, [held]);
    const { story: own } = judgePlan(root, readPlanDocument(root, RENAMED));
    const otherPlans = [makeOtherPlan({ identity: THIRD_PLAN, digest: entry.planDigest, story: { epic: 'ALPHA', id: 'S1' } })];
    assert.equal(appendApproval({ cwd: root, env: cleanEnv(), entry, start: { own, otherPlans } }).exitCode, ACCEPT_EXIT);
    assert.deepEqual(readRecords(root), [held, entry]);
  });
});

const USAGE_ROWS = Object.freeze([
  ['no command', []],
  ['an unknown command', ['other']],
  ['record with no essence flag', [RECORD, PLAN]],
  ['record with no essence file', [RECORD, PLAN, ESSENCE_FLAG]],
  ['check with no approval after its flag', [CHECK, PLAN, DIGEST_FLAG]],
  ['check with an unknown flag', [CHECK, PLAN, '--unknown']],
  ['report that ignores a further argument', [REPORT, PLAN]],
  ['report that ignores an argument after its --cwd value', [REPORT, CWD_FLAG, PLAN, PLAN]],
  ['report that takes its own directory for an absent --cwd value', [REPORT, CWD_FLAG]],
  ['report that takes its own directory for an empty --cwd value', [REPORT, CWD_FLAG, '']],
]);

describe('spec:plan-approval/S10 IO seam', () => {
  it('returns usage without a read or process exit and uses the exported outcome table', async (t) => {
    const { main, OUTCOME_LINES } = await import('./cli.mjs');
    assert.ok(OUTCOME_LINES && Object.keys(OUTCOME_LINES).length > 0);
    const source = fs.readFileSync(CLI, 'utf8');
    assert.match(fs.readFileSync(join(import.meta.dirname, 'record.mjs'), 'utf8'), /\bescapeForDisplay\b/);
    assert.match(source, /\bisDirectRun\b/);
    assert.match(source, /\bOUTCOME_LINES\s*(?:\.|\[)/);
    assert.doesNotMatch(source, /\b(?:stdout|stderr)\s*\(\s*['"`][A-Za-z]/);
    const root = makeRoot(t);
    const calls = [];
    const forbid = (name) => () => { calls.push(name); throw new Error(name); };
    for (const name of ['readFileSync', 'openSync', 'readdirSync', 'lstatSync', 'statSync', 'realpathSync']) t.mock.method(fs, name, forbid(name));
    t.mock.method(fs.realpathSync, 'native', forbid('realpathSync.native'));
    t.mock.method(childProcess, 'spawnSync', forbid('spawnSync'));
    t.mock.method(process, 'exit', forbid('process.exit'));
    syncBuiltinESMExports();
    try {
      const answers = await Promise.all(USAGE_ROWS.map(async ([name, argv]) => ({ name, ...await invoke(main, root, argv) })));
      assert.deepEqual(answers, USAGE_ROWS.map(([name]) => ({ name, status: ERROR_EXIT, stdout: '', stderr: usageLine })));
      const { readApproval } = await import('./cli.mjs');
      for (const operands of [{ plan: '' }, { plan: '-x' }, { plan: PLAN, approval: 'not-hex' }]) {
        assert.equal(readApproval({ cwd: root, ...operands }).exitCode, 2, JSON.stringify(operands));
      }
    } finally {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    }
    assert.deepEqual(calls, []);
  });

  it('escapes displayed operand values without emitting embedded control characters', async (t) => {
    const { main } = await import('./cli.mjs');
    const root = makeRoot(t);
    const missing = 'docs/plans/line\nbreak.md';
    const result = await invoke(main, root, recordArgs(missing, essenceFile(t)));
    expect(result, 2, escapeForDisplay(missing));
    assert.doesNotMatch((result.stdout + result.stderr).replaceAll('\n', ''), /\p{Cc}/u);
    assert.ok(!(result.stdout + result.stderr).includes(missing));
  });
});
