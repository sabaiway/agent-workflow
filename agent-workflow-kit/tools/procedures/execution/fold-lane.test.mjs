import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AUTHORING, CODEX_EXEC, CONTRACT_HEADER, EPIC, EXECUTE_SLOT, EXECUTION, FEEDBACK_TRIAGE, JSON_FLAG, LINE_END, LINE_SEPARATOR, OVERRIDE, PLACED, ROUTINE, SUCCESS, TASK, buildContext, detect, surveyExecutor } from '../harness.test.mjs';
import { CONFIG_REL } from '../../orchestration-config.mjs';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import {
  buildDispatch, buildRegistration, buildThread, createFixtureRepo, digestOf,
  removeFixtureRepo, writeFixtureLedger,
} from '../../delegation-harness.test.mjs';

const DELEGATION_STORE_VARIABLE = 'AW_DELEGATION_STORE';
const runFold = async (commandArguments, { workingDirectory, environment = {}, seams = {} }) => {
  const { runProcedures } = await import('../index.mjs');
  const context = buildContext({ workingDirectory, codex: READY, agy: NEEDS_SKILL });
  return runProcedures(commandArguments, {
    ...context,
    environment: { ...context.environment, ...environment },
    ...seams,
  });
};

const useFixtureRepository = async (options, body) => {
  const workingDirectory = createFixtureRepo(options);
  try {
    return await body(workingDirectory);
  } finally {
    removeFixtureRepo(workingDirectory);
  }
};

const buildHeldRecords = (sessionId = 'session-held') => [
  buildRegistration(),
  ...buildThread({
    dispatch: { nonce: 'held', timestamp: '2030-01-01T00:00:01.000Z' },
    returned: { sessionId, postTreeDigest: digestOf('b1') },
  }),
];

const buildSubstitutedRecords = () => [
  ...buildHeldRecords(),
  ...buildThread({
    dispatch: {
      nonce: 'substituted', baselineClean: false, contractDigest: digestOf('c2'),
      preTreeDigest: digestOf('a2'), timestamp: '2030-01-01T00:00:04.000Z',
    },
    returned: { sessionId: 'session-new', postTreeDigest: digestOf('b2') },
  }),
];

const LANE_HEADER = 'Fold lane (execute = delegated)';
const lanePattern = LANE_HEADER.replace(/[()]/g, '\\$&');
const omittedLaneCases = [
  { options: { execute: 'solo' }, activity: EXECUTION },
  { options: { execute: 'subagent' }, activity: EXECUTION, seams: { surveyExecutorVehicle: surveyExecutor(PLACED) }, recipe: 'subagent' },
  { options: {}, activity: AUTHORING },
];
const readLane = async (workingDirectory, additionalInputs = {}) => {
  const answer = await runFold([EXECUTION, JSON_FLAG], { workingDirectory, ...additionalInputs });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  return JSON.parse(answer.stdout).foldLane;
};

describe('procedures fold lane — spec:held-session/S5', () => {
  it("renders one line after the execute contract block, resuming the run's session from its exec receipt", () => useFixtureRepository({}, async (workingDirectory) => {
    const ledger = writeFixtureLedger(workingDirectory, buildHeldRecords());
    const answer = await runFold([EXECUTION], { workingDirectory, environment: { [DELEGATION_STORE_VARIABLE]: ledger } });
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const lane = await readLane(workingDirectory, { environment: { [DELEGATION_STORE_VARIABLE]: ledger } });
    assert.equal(lane.length, 1, `S5: the fold lane is not one line: ${lane.join(' | ')}`);
    const [line] = lane;
    assert.ok(line.includes(LANE_HEADER), 'S5: the line does not name the fold lane');
    assert.match(line, /codex-exec --resume <session id>/u, "S5: the line does not resume the run's session");
    assert.match(line, /\bexec receipt\b/u, "S5: the session id is not read from the run's exec receipt");
    for (const retired of ['session-held', '<held id>', '<fold-brief>', 'caveat:', 'dispatch open']) assert.ok(!line.includes(retired), `S5: the line still renders ${retired}`);
    assert.ok(answer.stdout.split(LINE_END).includes(line), 'S5: the human render is not the JSON line');
    assert.ok(answer.stdout.indexOf(`${CODEX_EXEC} ${CONTRACT_HEADER}`) < answer.stdout.indexOf(LANE_HEADER), 'S5: the lane does not follow the execute contract block');
    assert.doesNotMatch(answer.stdout, /caveat:/u, 'S5: the human render still carries a caveat');
  }));

  it('renders the same line whatever the ledger holds, the exit code untouched', () => useFixtureRepository({}, async (workingDirectory) => {
    const writeStore = (name, records) => writeFixtureLedger(workingDirectory, records, name);
    const baseline = await readLane(workingDirectory, { environment: { [DELEGATION_STORE_VARIABLE]: join(workingDirectory, 'absent.jsonl') } });
    const malformed = join(workingDirectory, 'malformed.jsonl');
    writeFileSync(malformed, 'not json\n');
    const duplicate = buildDispatch({ nonce: 'duplicate' });
    for (const [label, additionalInputs] of [
      ['a held session', { environment: { [DELEGATION_STORE_VARIABLE]: writeStore('held.jsonl', buildHeldRecords()) } }],
      ['no folded code thread', { environment: { [DELEGATION_STORE_VARIABLE]: writeStore('open.jsonl', [buildRegistration(), buildDispatch({ nonce: 'open' })]) } }],
      ['a substitution', { environment: { [DELEGATION_STORE_VARIABLE]: writeStore('substituted.jsonl', buildSubstitutedRecords()) } }],
      ['a malformed store', { environment: { [DELEGATION_STORE_VARIABLE]: malformed } }],
      ['an audit-refused store', { environment: { [DELEGATION_STORE_VARIABLE]: writeStore('duplicate.jsonl', [buildRegistration(), duplicate, { ...duplicate, timestamp: '2030-01-01T00:00:02.000Z' }]) } }],
      ['an unreadable store', { environment: { [DELEGATION_STORE_VARIABLE]: workingDirectory } }],
      ['an id a one-line render cannot carry', { environment: { [DELEGATION_STORE_VARIABLE]: writeStore('separator.jsonl', buildHeldRecords(`session${LINE_SEPARATOR}held`)) } }],
    ]) assert.deepEqual(await readLane(workingDirectory, additionalInputs), baseline, `S5: ${label} changes the fold lane`);
    assert.equal(baseline.length, 1, 'S5: the fold lane is not one line');
  }));

  it('omits the lane for solo, subagent and every other activity', async () => {
    for (const { options, activity, seams, recipe } of omittedLaneCases) {
      await useFixtureRepository(options, async (workingDirectory) => {
        const jsonRender = JSON.parse((await runFold([activity, JSON_FLAG], { workingDirectory, seams })).stdout);
        if (recipe) assert.equal(jsonRender.slots.execute.recipe, recipe);
        assert.deepEqual(jsonRender.foldLane, []);
      });
    }
  });
});

describe("spec:story-flow/S18 the fold lane is one resume line from the run's exec receipt, names the new prompt's approval block and reads no delegation ledger", () => {
  it('composes the one line from the slots alone, with no project, environment or home to read a ledger from', async () => {
    const { composeFoldLane } = await import('./fold-lane.mjs');
    const lane = composeFoldLane({ activity: EXECUTION, slots: [{ slot: EXECUTE_SLOT, recipe: 'delegated' }], config: {}, detection: detect(READY, NEEDS_SKILL)() });
    assert.equal(lane.length, 1, 'S18: the fold lane is not one line');
    assert.match(lane[0], /codex-exec --resume <session id>[^\n]*\bexec receipt\b|\bexec receipt\b[^\n]*codex-exec --resume <session id>/u, "S18: the line does not resume the session read from the run's exec receipt");
    assert.match(lane[0], /aw-plan-approval/u, 'S18: the new prompt carries the approval block');
  });
});

describe('procedures execute slots — spec:carriers/S20', () => {
  for (const [name, activities, config, count, flags = [], unavailable = false, placement] of [
    ['cell 1: task alone supplies the plan lane', [EXECUTION], { [EXECUTION]: { execute: 'solo' }, task: { execute: 'delegated' } }, 1, [], false, new RegExp(`  execute: solo[^\\n]*\\n[\\s\\S]*${lanePattern}[\\s\\S]*  review:`, 'u')],
    ['cell 2: both slots supply one plan lane', [EXECUTION], { [EXECUTION]: { execute: 'delegated' }, task: { execute: 'delegated' } }, 1],
    ['cell 3: plan override leaves the task lane', [EXECUTION], { [EXECUTION]: { execute: 'delegated' }, task: { execute: 'delegated' } }, 1, [OVERRIDE, 'execute=solo']],
    ['cell 4: task supplies its own lane', [TASK], { task: { execute: 'delegated' } }, 1, [], false, new RegExp(`  execute: delegated[^\\n]*\\n[\\s\\S]*${lanePattern}`, 'u')],
    ['cell 5: both slots supply one task lane', [TASK], { [EXECUTION]: { execute: 'delegated' }, task: { execute: 'delegated' } }, 1],
    ['cell 6: task override removes its lane', [TASK], { task: { execute: 'delegated' } }, 0, [OVERRIDE, 'execute=solo']],
    ['cell 7: task ignores the plan slot', [TASK], { [EXECUTION]: { execute: 'delegated' }, task: { execute: 'solo' } }, 0],
    ['cell 8: author supplies no lane', [EXECUTION, TASK], { [EXECUTION]: { execute: 'solo' }, task: { author: 'delegated', execute: 'solo' } }, 0],
    ['cell 9: degraded execute supplies no lane', [EXECUTION, TASK], { [EXECUTION]: { execute: 'solo' }, task: { execute: 'delegated' } }, 0, [], true],
    ['cell 10: other activities read no execute slot', [AUTHORING, ROUTINE, FEEDBACK_TRIAGE, EPIC], { task: { execute: 'delegated' } }, 0],
  ]) {
    for (const activity of activities) {
      it(`${name} (${activity})`, () => useFixtureRepository({}, async (workingDirectory) => {
        writeFileSync(join(workingDirectory, CONFIG_REL), JSON.stringify(config));
        const additionalInputs = { environment: { [DELEGATION_STORE_VARIABLE]: writeFixtureLedger(workingDirectory, buildHeldRecords()) }, seams: { detectBackends: unavailable ? detect(NEEDS_SKILL, NEEDS_SKILL) : detect(READY, NEEDS_SKILL) } };
        const answer = await runFold([activity, ...flags], { workingDirectory, ...additionalInputs });
        const jsonAnswer = await runFold([activity, ...flags, JSON_FLAG], { workingDirectory, ...additionalInputs });
        for (const { code, stderr } of [answer, jsonAnswer]) assert.equal(code, SUCCESS, stderr);
        const jsonRender = JSON.parse(jsonAnswer.stdout);
        assert.equal(answer.stdout.split(LANE_HEADER).length - 1, count);
        if (count) assert.ok(jsonRender.foldLane.length > 0);
        else assert.deepEqual(jsonRender.foldLane, []);
        if (placement) assert.match(answer.stdout, placement);
      }));
    }
  }
});
