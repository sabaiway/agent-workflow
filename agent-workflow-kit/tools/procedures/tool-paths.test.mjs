import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { symlinkSync } from 'node:fs';
import { join, relative } from 'node:path';
import { KIT_GROUNDING_TOOL } from '../bridge-sandbox-recipe.mjs';
import { KIT_READONLY_TOOLS } from '../velocity-profile.mjs';
import { ACTIVITIES } from '../recipes.mjs';
import { isSeedablePathToken, shellQuoteArg } from '../repo-lex.mjs';
import { makeTemporaryFolder } from '../inject-methodology.test/engine-harness.test.mjs';
import { RENDER_FLAGS, composeExpectedLocationsLine } from './expected-lines.test.mjs';
import { AUTHORING, RELATIVE_COMMAND, EXECUTION, FEEDBACK_TRIAGE, HELP_FLAG, JSON_FLAG, LINE_END, REVIEW_SLOT, SUCCESS, buildProject, councilOverride, kitRoot, repositoryEngine, run } from './harness.test.mjs';

const TOOL_LOCATIONS = {
  grounding: KIT_GROUNDING_TOOL,
  reviewRounds: 'tools/review-rounds-cli.mjs',
  repoSearch: 'tools/repo-search.mjs',
  feedbackRecord: 'tools/feedback-record-cli.mjs',
  foldScope: 'tools/fold-scope-cli.mjs',
  specCheck: 'tools/spec-check-cli.mjs',
  robustnessBrief: 'tools/robustness-brief.mjs',
  command: RELATIVE_COMMAND,
};
const TIER_KEYS = ['repoSearch', 'reviewRounds', 'robustnessBrief', 'command'];
const ROOT_SLASH_LENGTH = 1;
const SENTINEL_ROOTS = ['/sentinel', '/sentinel space', '/sentinel-\u00e9'];
const BROKEN_NAME = 'line\nbreak\u2028folder';
const ESCAPED_BROKEN_NAME = 'line\\u000abreak\\u2028folder';
const ENGINE_LINK_PREFIX = 'procedures-engine-link-';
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
  ...Object.fromEntries(Object.keys(TOOL_LOCATIONS).map((key) => [key, join(root, `${key}.mjs`)])),
  kitRoot: root,
  relativeCommand: join(root.slice(ROOT_SLASH_LENGTH), 'entry.mjs'),
});

const listLines = (stdout, renderFlags) => {
  if (renderFlags.includes(JSON_FLAG)) return Object.values(JSON.parse(stdout)).filter(Array.isArray).flat().join(LINE_END).split(LINE_END);
  return stdout.split(LINE_END);
};
const checkRender = async ({ activity, renderFlags, locationsLine }, { toolPaths, engine, workingDirectory }) => {
  const commandArguments = [activity, ...(reviewActivities.includes(activity) ? councilOverride : []), ...renderFlags];
  const answer = await run(commandArguments, { workingDirectory, engine, seams: { toolPaths } });
  assert.equal(answer.code, SUCCESS, answer.stderr);
  assert.ok(!answer.stdout.includes(kitRoot), activity);
  const lines = listLines(answer.stdout, renderFlags);
  for (const [key, quote, option] of expectedOperands[activity] ?? []) {
    const expected = `node ${quote(toolPaths[key])} ${option}`;
    assert.equal(lines.filter((line) => line.includes(expected)).length, 1, `${activity}: ${expected}`);
  }
  const [firstLine] = lines;
  assert.equal(firstLine, locationsLine, activity);
};

describe('spec:procedures/S8 — one frozen tool record supplies every operand and the locations line', () => {
  it('the record holds the kit root and every tool under it, and agrees with the read-only tier', async () => {
    const { kitToolPaths } = await import('./index.mjs');
    const { kitToolPaths: definedPaths } = await import('./tool-paths.mjs');
    assert.equal(kitToolPaths, definedPaths);
    assert.ok(Object.isFrozen(kitToolPaths));
    for (const key of TIER_KEYS) assert.ok(KIT_READONLY_TOOLS.includes(relative(kitRoot, kitToolPaths[key])), key);
    assert.deepEqual(kitToolPaths, {
      ...Object.fromEntries(Object.entries(TOOL_LOCATIONS).map(([key, path]) => [key, join(kitRoot, path)])),
      kitRoot,
      relativeCommand: RELATIVE_COMMAND,
    });
  });

  for (const renderFlags of RENDER_FLAGS) {
    const render = `the render with flags [${renderFlags}]`;
    for (const root of SENTINEL_ROOTS) {
      it(`${render} takes its operands and its locations line from the record under ${root}`, async (testContext) => {
        const { workingDirectory } = buildProject(testContext);
        const locationsLine = composeExpectedLocationsLine({ kitFolder: root, engineFolder: repositoryEngine });
        for (const activity of Object.keys(ACTIVITIES)) {
          await checkRender({ activity, renderFlags, locationsLine }, { toolPaths: buildSentinels(root), workingDirectory });
        }
      });
    }

    it(`${render} keeps the locations line one line over two folders that hold line breaks`, async (testContext) => {
      const { workingDirectory } = buildProject(testContext);
      const [root] = SENTINEL_ROOTS;
      const linkFolder = makeTemporaryFolder(ENGINE_LINK_PREFIX);
      const engine = join(linkFolder, BROKEN_NAME);
      symlinkSync(repositoryEngine, engine);
      const toolPaths = { ...buildSentinels(root), kitRoot: join(root, BROKEN_NAME) };
      const locationsLine = composeExpectedLocationsLine({ kitFolder: join(root, ESCAPED_BROKEN_NAME), engineFolder: join(linkFolder, ESCAPED_BROKEN_NAME) });
      await checkRender({ activity: AUTHORING, renderFlags, locationsLine }, { toolPaths, engine, workingDirectory });
    });
  }

  for (const root of SENTINEL_ROOTS) {
    it(`the help prints the supplied relative command path under ${root}`, async (testContext) => {
      const { workingDirectory } = buildProject(testContext);
      const toolPaths = buildSentinels(root);
      const answer = await run([HELP_FLAG], { workingDirectory, seams: { toolPaths } });
      assert.equal(answer.code, SUCCESS);
      assert.ok(answer.stdout.includes(`  node ${toolPaths.relativeCommand} <activity> [--override <slot>=<value>]... [--json]`));
      assert.ok(!answer.stdout.includes(kitRoot));
    });
  }
});
