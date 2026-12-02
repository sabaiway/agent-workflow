import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { READY, NEEDS_SKILL } from '../../detect-backends.mjs';
import { isSeedablePathToken } from '../../repo-lex.mjs';
import { AUTHORING, EXECUTION, JSON_FLAG, LINE_END, buildProject, councilOverride, run } from '../harness.test.mjs';

const runLine = /run: node \S*repo-search\.mjs --pattern <the literal> \(a pattern carrying a shell-significant byte goes through --pattern-file <f> instead\)/u;
const useLine = /use: repo_search \{"pattern": "<the literal>"\}/u;
const NON_ASCII = '/home/jose\u0301/kit/tools/repo-search.mjs';
const SPACED = '/home/my kit/tools/repo-search.mjs';
const METACHARACTER_PATH = '/kit$(touch x)/tools/repo-search.mjs';
const cases = [
  [[AUTHORING], { codex: NEEDS_SKILL, agy: NEEDS_SKILL }],
  [[AUTHORING], { codex: READY, agy: NEEDS_SKILL }],
  [[AUTHORING], { codex: NEEDS_SKILL, agy: READY }],
  [[AUTHORING, ...councilOverride], { codex: READY, agy: READY }],
];
const patterns = [/Readers sweep \(before the first review\)/u, runLine, /ledger row.*stated non-goal.*unchanged with its proof/u];

const renderRegistered = (project) => run([AUTHORING], {
  workingDirectory: project.workingDirectory, codex: READY, agy: READY,
  seams: { readRegistration: () => ({ registered: true }) },
});
const renderSearchPath = async (project, repoSearch) => {
  const { kitToolPaths } = await import('../index.mjs');
  return run([AUTHORING], { workingDirectory: project.workingDirectory, seams: { toolPaths: { ...kitToolPaths, repoSearch } } });
};

describe('procedures CLI — the plan-authoring readers sweep', () => {
  it('renders before review under solo, either single reviewer, and council', async (testContext) => {
    const project = buildProject(testContext);
    for (const [commandArguments, readiness] of cases) {
      const inputs = { workingDirectory: project.workingDirectory, ...readiness };
      const render = await run(commandArguments, inputs);
      for (const pattern of patterns) assert.match(render.stdout, pattern);
      const sweep = JSON.parse((await run([...commandArguments, JSON_FLAG], inputs)).stdout).readersSweep.join(LINE_END);
      assert.ok(render.stdout.includes(sweep), 'the advisor renders the same sweep block');
      assert.match(sweep, /by (?:its )?name and by (?:its )?value/i);
      assert.match(sweep, /(?:bounded|limited|only|every reader)[^.\n]*\b(?:search|instrument|tool)\b[^.\n]*\b(?:lists?|returns?|finds?)\b/i);
      assert.doesNotMatch(render.stdout, /use: repo_search/u, 'an unregistered project is never pointed at the MCP tool');
    }
  });
  it('adds the typed repo_search form above the command when the project registration is complete', async (testContext) => {
    const render = await renderRegistered(buildProject(testContext));
    assert.match(render.stdout, useLine);
    assert.ok(render.stdout.indexOf('use: repo_search') < render.stdout.indexOf('--pattern <the literal>'), 'the typed form precedes the command');
  });
  it('adds the typed repo_search form above the bare command when the project registration is complete', async (testContext) => {
    assert.match((await renderRegistered(buildProject(testContext))).stdout, runLine, 'the bare command stays as the fallback for a session where the tool is not loaded');
  });
  it('the DEFAULT registration probe reads a real .mcp.json + settings.json pair (non-vacuity)', async (testContext) => {
    const project = buildProject(testContext);
    project.writeRegistration();
    assert.match((await run([AUTHORING], { workingDirectory: project.workingDirectory })).stdout, useLine);
  });
  it('a seedable non-ASCII kit path renders BARE — the tier seeds that path bare, so a quoted render would be a dead rule', async (testContext) => {
    assert.equal(isSeedablePathToken(NON_ASCII), true, 'the SEEDER accepts it — the case an ASCII allowlist gets wrong');
    assert.ok((await renderSearchPath(buildProject(testContext), NON_ASCII)).stdout.includes(`run: node ${NON_ASCII} --pattern <the literal>`));
  });
  it('an unseedable path renders SINGLE-QUOTED — no rule covers it, and a double-quoted paste would still expand', async (testContext) => {
    const project = buildProject(testContext);
    for (const path of [SPACED, METACHARACTER_PATH]) {
      assert.equal(isSeedablePathToken(path), false, path);
      assert.ok((await renderSearchPath(project, path)).stdout.includes(`run: node '${path}' --pattern <the literal>`), path);
    }
  });
  it('is structured in JSON and absent from plan-execution', async (testContext) => {
    const project = buildProject(testContext);
    const inputs = { workingDirectory: project.workingDirectory };
    assert.ok(JSON.parse((await run([AUTHORING, JSON_FLAG], { ...inputs, codex: NEEDS_SKILL, agy: NEEDS_SKILL })).stdout).readersSweep.some((line) => /Readers sweep/.test(line)));
    assert.deepEqual(JSON.parse((await run([EXECUTION, JSON_FLAG], { ...inputs, codex: READY, agy: READY })).stdout).readersSweep, []);
  });
});
