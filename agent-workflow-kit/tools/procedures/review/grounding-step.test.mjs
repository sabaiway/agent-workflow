import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { AUTHORING, EXECUTION, GROUNDING_BLOCK, JSON_FLAG, LINE_SEPARATOR, SUCCESS, buildProject, councilOverride, readBlock, run } from '../harness.test.mjs';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { PLANS_REL } from '../../plan-files.mjs';
import { shellQuoteArg } from '../../repo-lex.mjs';

const councilConfig = { [EXECUTION]: { review: 'council' } };

describe('procedures CLI — grounding pre-step population (AD-038, all three discovery branches)', () => {
  const discoveryCases = [
    {
      name: 'exactly ONE plan in flight → the grounding invocation renders POPULATED with that path',
      plans: ['queue.md', 'my-feature.md', 'EXECUTE-my-feature.md'],
      patterns: [/Grounding pre-step \(agy is dispatched/, /node "[^"]*grounding\/cli\.mjs" --constraints --autonomy --rules --plan docs\/plans\/my-feature\.md --out/, /agy-review code --facts @/],
      excluded: /plan discovery:/,
    },
    {
      name: 'ZERO plans in flight → the explicit --plan <path> placeholder + a one-line discovery caveat',
      plans: [],
      patterns: [/grounding\/cli\.mjs" --constraints --autonomy --rules --plan <path> --out/, /plan discovery: no plan in flight/, /drop --plan for constraints\+autonomy facts/],
    },
    {
      name: 'SEVERAL plans in flight → the placeholder + the pick-one caveat naming them',
      plans: ['feature-a.md', 'feature-b.md'],
      patterns: [/grounding\/cli\.mjs" --constraints --autonomy --rules --plan <path> --out/, /plan discovery: 2 plans in flight .*feature-a\.md, feature-b\.md/],
    },
  ];
  for (const { name, plans, patterns, excluded } of discoveryCases) {
    it(name, async (testContext) => {
      const project = buildProject(testContext);
      project.writeConfig(councilConfig);
      for (const plan of plans) project.addPlan(plan);
      const render = await run([EXECUTION], { workingDirectory: project.workingDirectory, codex: READY, agy: READY });
      assert.equal(render.code, SUCCESS, render.stderr);
      for (const pattern of patterns) assert.match(render.stdout, pattern);
      if (excluded) assert.doesNotMatch(render.stdout, excluded, 'a unique plan needs no discovery caveat');
    });
  }

  it('agy NOT dispatched (codex-only reviewed / solo) → no grounding pre-step at all', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    const reviewed = await run([EXECUTION], { ...inputs, codex: READY, agy: NEEDS_SKILL });
    assert.doesNotMatch(reviewed.stdout, /Grounding pre-step/, 'codex grounds automatically — no agy pre-step');
    const solo = await run([EXECUTION], { ...inputs, codex: NEEDS_SKILL, agy: NEEDS_SKILL });
    assert.doesNotMatch(solo.stdout, /Grounding pre-step/);
  });

  it('plan-authoring populates --plan with the unique in-flight plan; --json carries the structured block additively', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    project.writeConfig(JSON.stringify({ [AUTHORING]: { review: 'council' } }));
    project.addPlan('my-feature.md');
    const render = await run([AUTHORING], { ...inputs, codex: READY, agy: READY });
    assert.match(render.stdout, /grounding\/cli\.mjs" --constraints --autonomy --rules --plan docs\/plans\/my-feature\.md --out/, 'a known plan path never renders a placeholder');
    const emptyProject = buildProject(testContext);
    const zeroPlans = await run([AUTHORING, ...councilOverride], { workingDirectory: emptyProject.workingDirectory, codex: READY, agy: READY });
    assert.match(zeroPlans.stdout, /grounding\/cli\.mjs" --constraints --autonomy --rules --plan <path> --out/, 'zero plans → the placeholder stays');
    const jsonRender = JSON.parse((await run([AUTHORING, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout);
    assert.ok(Array.isArray(jsonRender.groundingPreStep) && jsonRender.groundingPreStep.length > 0);
    assert.ok(jsonRender.groundingPreStep.some((line) => /--plan docs\/plans\/my-feature\.md/.test(line)), 'the populated path rides in --json too');
    const solo = JSON.parse((await run([AUTHORING, JSON_FLAG], { ...inputs, codex: NEEDS_SKILL, agy: NEEDS_SKILL })).stdout);
    assert.deepEqual(solo.groundingPreStep, [], 'solo → empty grounding pre-step');
  });
});

const activitiesWithGrounding = [AUTHORING, EXECUTION];
const groundCouncilConfig = { [AUTHORING]: { review: 'council' }, [EXECUTION]: { review: 'council' } };
const renderableNames = ['a$(x).md', 'a`b.md', 'a b.md', "a'b.md", 'a"b.md', 'a\\b.md'];
const NEXT_LINE = '\u0085';
const refusedNames = [`a${LINE_SEPARATOR}b.md`, `a${NEXT_LINE}b.md`, 'a\nb.md'];
const discoveryPattern = /plan discovery:/;
const caveatPattern = /plan discovery: the plan in flight .* carries a character that either a review receipt or a rendered command cannot carry — .* stays? (?:a )?placeholders?; rename the plan\.$/u;
const fallbackPattern = /— (.*) stays? (?:a )?placeholders?;/u;
const controlCharacterPattern = /[\p{Cc}\p{Zl}\p{Zp}]/u;

const replacePlans = (project, names) => {
  rmSync(join(project.workingDirectory, PLANS_REL), { recursive: true, force: true });
  for (const name of names) project.addPlan(name);
};

const assertRenderableName = async (project, name) => {
  replacePlans(project, [name]);
  const operand = shellQuoteArg(`${PLANS_REL}/${name}`);
  for (const activity of activitiesWithGrounding) {
    const steps = await readBlock([activity], { ...project, block: GROUNDING_BLOCK, codex: READY, agy: READY });
    assert.ok(steps.some((line) => line.includes(` --plan ${operand} `)), `${activity} ${JSON.stringify(name)} rides the quoted --plan operand`);
    assert.ok(!steps.some((line) => discoveryPattern.test(line)), `${activity} ${JSON.stringify(name)}: a populated --plan needs no caveat, and no receipt-bound operand is left to fall back`);
  }
};

const assertRefusedName = async (project, name) => {
  replacePlans(project, [name]);
  for (const activity of activitiesWithGrounding) {
    const steps = await readBlock([activity], { ...project, block: GROUNDING_BLOCK, codex: READY, agy: READY });
    assert.ok(steps.some((line) => line.includes('--plan <path>')), `${activity} ${JSON.stringify(name)}`);
    const fallback = steps.filter((line) => caveatPattern.test(line)).map((line) => fallbackPattern.exec(line)[1]);
    assert.deepEqual(fallback, ['--plan'], `${activity} ${JSON.stringify(name)}: only --plan falls back`);
    for (const line of steps) assert.doesNotMatch(line, controlCharacterPattern, 'no raw control or line-breaking character reaches the render');
  }
};

it('a plan name with shell-significant bytes populates --plan through shellQuoteArg; a byte the receipt encoder refuses still populates it with no caveat; a line-breaking character falls back to the placeholder; a list escapes it (the S19 operand rule)', async (testContext) => {
  const project = buildProject(testContext);
  project.writeConfig(groundCouncilConfig);
  for (const name of renderableNames) await assertRenderableName(project, name);
  for (const name of refusedNames) await assertRefusedName(project, name);
  replacePlans(project, [`a${LINE_SEPARATOR}b.md`, 'c.md']);
  const caveat = (await readBlock([AUTHORING], { ...project, block: GROUNDING_BLOCK, codex: READY, agy: READY })).find((line) => /plan discovery: 2 plans in flight/u.test(line)) ?? '';
  assert.ok(caveat.includes('(a\\u2028b.md, c.md)'), caveat);
  assert.ok(!caveat.includes(LINE_SEPARATOR));
});
