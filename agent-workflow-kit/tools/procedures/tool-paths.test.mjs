import { it } from 'node:test';
import assert from 'node:assert/strict';
import { join, relative } from 'node:path';
import { KIT_GROUNDING_TOOL } from '../bridge-sandbox-recipe.mjs';
import { KIT_READONLY_TOOLS } from '../velocity-profile.mjs';
import { ACTIVITIES } from '../recipes.mjs';
import { isSeedablePathToken, shellQuoteArg } from '../repo-lex.mjs';
import { AUTHORING, RELATIVE_COMMAND, EXECUTION, FEEDBACK_TRIAGE, HELP_FLAG, JSON_FLAG, LINE_END, REVIEW_SLOT, SUCCESS, buildProject, councilOverride, kitRoot, run } from './harness.test.mjs';

const toolLocations = {
  grounding: KIT_GROUNDING_TOOL,
  reviewRounds: 'tools/review-rounds-cli.mjs',
  repoSearch: 'tools/repo-search.mjs',
  feedbackRecord: 'tools/feedback-record-cli.mjs',
  foldScope: 'tools/fold-scope-cli.mjs',
  specCheck: 'tools/spec-check-cli.mjs',
  robustnessBrief: 'tools/robustness-brief.mjs',
  command: RELATIVE_COMMAND,
};
const tierKeys = ['repoSearch', 'reviewRounds', 'robustnessBrief', 'command'];
const ROOT_SLASH_LENGTH = 1;
const sentinelRoots = ['/sentinel', '/sentinel space', '/sentinel-\u00e9'];
const reviewActivities = Object.keys(ACTIVITIES).filter((activity) => Object.hasOwn(ACTIVITIES[activity].slots, REVIEW_SLOT));
const quoteTool = (path) => isSeedablePathToken(path) ? path : shellQuoteArg(path);
const quoteGrounding = (path) => `"${path}"`;

const expectedOperands = {
  [EXECUTION]: [
    ['grounding', quoteGrounding, '--constraints'], ['grounding', quoteGrounding, '--rules'],
    ['foldScope', shellQuoteArg, '--class'], ['specCheck', shellQuoteArg, '--ops-file'],
    ['specCheck', shellQuoteArg, '--all'], ['robustnessBrief', quoteTool, '--plan'],
  ],
  [AUTHORING]: [
    ['grounding', quoteGrounding, '--constraints'], ['grounding', quoteGrounding, '--rules'], ['repoSearch', quoteTool, '--pattern'],
  ],
  [FEEDBACK_TRIAGE]: [['feedbackRecord', quoteTool, '--check'], ['reviewRounds', quoteTool, '--artifact']],
};
const buildSentinels = (root) => ({
  ...Object.fromEntries(Object.keys(toolLocations).map((key) => [key, join(root, `${key}.mjs`)])),
  relativeCommand: join(root.slice(ROOT_SLASH_LENGTH), 'entry.mjs'),
});

const checkRender = async ({ activity, toolPaths, project }, flag) => {
  const commandArguments = [activity, ...(reviewActivities.includes(activity) ? councilOverride : []), ...flag];
  const answer = await run(commandArguments, { workingDirectory: project.workingDirectory, seams: { toolPaths } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.ok(!answer.stdout.includes(kitRoot), activity);
  const envelope = flag.length ? JSON.parse(answer.stdout) : undefined;
  const commandText = envelope ? Object.values(envelope).filter(Array.isArray).flat().join(LINE_END) : answer.stdout;
  for (const [key, quote, option] of expectedOperands[activity] ?? []) {
    const expected = `node ${quote(toolPaths[key])} ${option}`;
    assert.equal(commandText.split(LINE_END).filter((line) => line.includes(expected)).length, 1, `${activity}: ${expected}`);
  }
};

it('spec:procedures/S8 — one frozen tool record supplies every operand and agrees with the read-only tier', async (testContext) => {
  const { kitToolPaths } = await import('./index.mjs');
  const { kitToolPaths: definedPaths } = await import('./tool-paths.mjs');
  assert.equal(kitToolPaths, definedPaths);
  assert.ok(Object.isFrozen(kitToolPaths));
  assert.deepEqual(kitToolPaths, {
    ...Object.fromEntries(Object.entries(toolLocations).map(([key, path]) => [key, join(kitRoot, path)])),
    relativeCommand: RELATIVE_COMMAND,
  });
  for (const key of tierKeys) assert.ok(KIT_READONLY_TOOLS.includes(relative(kitRoot, kitToolPaths[key])), key);
  const project = buildProject(testContext);
  const cases = sentinelRoots.flatMap((root) => Object.keys(ACTIVITIES).flatMap((activity) => [[], [JSON_FLAG]].map((flag) => ({ activity, toolPaths: buildSentinels(root), flag }))));
  for (const { activity, toolPaths, flag } of cases) await checkRender({ activity, toolPaths, project }, flag);
  for (const root of sentinelRoots) {
    const toolPaths = buildSentinels(root);
    const answer = await run([HELP_FLAG], { workingDirectory: project.workingDirectory, seams: { toolPaths } });
    assert.equal(answer.code, SUCCESS);
    assert.ok(answer.stdout.includes(`  node ${toolPaths.relativeCommand} <activity> [--override <slot>=<value>]... [--json]`));
    assert.ok(!answer.stdout.includes(kitRoot));
  }
});
