import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, rmdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  ABSENT, AUTONOMY_FLAG, AUTONOMY_HEADING, FACT_TEXT, HELP_FLAG, LINE_END, PLAN_FLAG, PLAN_PATH, RULES_FLAG, SUCCESS,
  UNREADABLE, UNREADABLE_MODE, assertFactsStop, assertReadStop, buildContext, buildProject, causes,
  closeFailureCases, expectedRules, initializeRepository, makeSubdirectory, planHeadings, redirectRules, rulePaths,
  ruleTexts, rulesText, run, setBudget, skipAsRoot, writeFixture,
} from '../harness.test.mjs';

const REDIRECTED_CAUSE = 'non-local or redirected parent directory';
const NOT_LAID = 'not laid in this project';
const UPGRADE = '/agent-workflow-kit upgrade';
const EFFECTIVE_PATHS = [
  'docs/ai/rules/effective/project-layout.md',
  'docs/ai/rules/effective/code-rules.md',
  'docs/ai/rules/effective/code-rules-js-ts.md',
];

const layRedirectedRules = (project, base) => {
  redirectRules(project, base);
  for (const [index, path] of rulePaths.entries()) project.write(path, ruleTexts[index]);
};

const refusalCases = [
  ['non-regular', (project, path) => mkdirSync(path, { recursive: true }), causes.notRegular],
  ['parent is a file', (project, path) => writeFixture(dirname(path), FACT_TEXT), UNREADABLE],
  ['unreadable', (project, path) => {
    writeFixture(path, ruleTexts[0]);
    chmodSync(path, UNREADABLE_MODE);
  }, causes.deniedFile],
  ['parent redirected inside', (project) => layRedirectedRules(project, project.workingDirectory), REDIRECTED_CAUSE],
  ['parent redirected outside', (project) => layRedirectedRules(project, project.temporaryDirectory), REDIRECTED_CAUSE],
];

describe("spec:review-roster/S19 grounding --rules appends, for each TOUCHED_FILE_THEMES name in its order (project-layout, code-rules, code-rules-js-ts), one line naming its effective file's project path and then that file's bytes verbatim, after the autonomy block and before the plan sections; an absent effective file is the not-laid line naming /agent-workflow-kit upgrade and the run goes on; a non-regular or unreadable one, and one whose resolved parent differs from its expected canonical location, inside the work tree or outside it, is exit 1 naming it; for each no-follow reader outcome carrying closeFailure (absent, foreign, error) the read is exit 1 naming the file, the original failure and the close failure, and an otherwise successful read whose close fails is exit 1 naming the file and the close failure; " +
  "a root that is gone is exit 1 naming the flag and the path; a payload the rules do not fit is exit 1 naming the rules file, never a trimmed brief, checked on the assembled payload agy is dispatched with; --rules alone is accepted; the help names the flag", () => {
  it('reads each rule in theme order with its verbatim bytes', async (testContext) => {
    const project = buildProject(testContext);
    const { readRulesFacts } = await import('./rules-facts.mjs');
    const facts = readRulesFacts(project.workingDirectory);
    assert.deepEqual(facts.map((fact) => fact.path), EFFECTIVE_PATHS);
    assert.deepEqual(facts, expectedRules);
  });

  it('--rules alone reads the work tree top even from a subdirectory', async (testContext) => {
    const project = buildProject(testContext);
    initializeRepository(project.workingDirectory);
    const workingDirectory = makeSubdirectory(project);
    const answer = await run([RULES_FLAG], buildContext({ ...project, workingDirectory }));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.equal(answer.stdout, rulesText);
  });

  it('the assembled agy facts put the exact rules after autonomy and before plan sections', async (testContext) => {
    const project = buildProject(testContext);
    const answer = await run([AUTONOMY_FLAG, RULES_FLAG, PLAN_FLAG, PLAN_PATH], buildContext(project));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const autonomyPosition = answer.stdout.indexOf(AUTONOMY_HEADING);
    const rulesPosition = answer.stdout.indexOf(rulesText);
    const planPosition = answer.stdout.indexOf(planHeadings[0]);
    assert.ok(autonomyPosition >= 0 && autonomyPosition < rulesPosition, answer.stdout);
    assert.ok(rulesPosition + rulesText.length <= planPosition, answer.stdout);
  });

  it('an absent rule names the upgrade and the remaining rules are emitted', async (testContext) => {
    const project = buildProject(testContext, { rules: [undefined, ...ruleTexts.slice(1)] });
    const answer = await run([RULES_FLAG], buildContext(project));
    assert.equal(answer.code, SUCCESS, answer.stderr);
    const [absentLine, ...remainingLines] = answer.stdout.split(LINE_END);
    for (const subject of [rulePaths[0], NOT_LAID, UPGRADE]) assert.ok(absentLine.includes(subject), absentLine);
    assert.equal(remainingLines.join(LINE_END), expectedRules.slice(1).map((rule) => rule.text).join(LINE_END));
  });

  for (const [name, prepare, cause] of refusalCases) {
    it(name, skipAsRoot(cause === causes.deniedFile), async (testContext) => {
      const project = buildProject(testContext, { rules: [] });
      prepare(project, join(project.workingDirectory, rulePaths[0]));
      const answer = await run([RULES_FLAG], buildContext(project));
      assertFactsStop(answer, [RULES_FLAG, rulePaths[0], cause]);
    });
  }

  for (const [name, reading, subjects] of closeFailureCases) {
    it(`close failure: ${name}`, async (testContext) => {
      const project = buildProject(testContext);
      const { readRulesFacts } = await import('./rules-facts.mjs');
      assertReadStop(() => readRulesFacts(project.workingDirectory, () => reading), [RULES_FLAG, rulePaths[0], ...subjects]);
    });
  }

  it('a gone rules root names the flag and the path', async (testContext) => {
    const project = buildProject(testContext, { agents: ABSENT, plan: ABSENT, policy: ABSENT, rules: [] });
    rmdirSync(project.workingDirectory);
    const { readRulesFacts } = await import('./rules-facts.mjs');
    assertReadStop(() => readRulesFacts(project.workingDirectory), [RULES_FLAG, project.workingDirectory]);
  });

  it('rules that fit alone but not with the plan stop on the rule rather than trim', async (testContext) => {
    const project = buildProject(testContext);
    const planAnswer = await run([PLAN_FLAG, PLAN_PATH], buildContext(project));
    assert.equal(planAnswer.code, SUCCESS, planAnswer.stderr);
    const budget = Math.max(Buffer.byteLength(rulesText), Buffer.byteLength([...expectedRules.slice(0, -1).map((rule) => rule.text), planAnswer.stdout].join(LINE_END)));
    const budgetContext = setBudget(buildContext(project), budget);
    const alone = await run([RULES_FLAG], budgetContext);
    assert.equal(alone.code, SUCCESS, alone.stderr);
    assert.equal(alone.stdout, rulesText);
    const answer = await run([RULES_FLAG, PLAN_FLAG, PLAN_PATH], budgetContext);
    assertFactsStop(answer, [RULES_FLAG, rulePaths.at(-1), causes.rulesOverBudget]);
  });

  it('help names the flag', async () => {
    const answer = await run([HELP_FLAG]);
    assert.equal(answer.code, SUCCESS);
    assert.ok(answer.stdout.includes(RULES_FLAG), answer.stdout);
  });
});
