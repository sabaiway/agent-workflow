// Contract: docs/ai/specs/kit/project-rules/rules-priors.md;
// outgoing section replacement: docs/ai/specs/kit/tier/session-rules/index.md, S2.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, it } from 'node:test';

import { EXPECTED_ENGINE_NAME, LENS_THEME_REL } from '../engine-source.mjs';
import { ensureRules } from './rules-ensure.mjs';
import { KIT_ROOT, entryOf, makeEngine, makeProject, recordText, removeProject, sha } from './rules-harness.test.mjs';
import { RULES_PRIORS, isKnownPrior } from './rules-priors.mjs';
import { THEMES, themePaths } from './themes.mjs';

const PROJECT_LAYOUT = 'project-layout';
const COMMUNICATION = 'communication';
const LENS = 'lens';
const STORY_SESSIONS = 'story-sessions';
const CODE_RULES = 'code-rules';
const CODE_RULES_JS_TS = 'code-rules-js-ts';
const THEMES_RELEASE = '20.0.0';
const LENS_LATER_RELEASE = '24.0.0';
const CODE_RULES_RELEASE = '24.4.0';
const ENGINE_HOME = 'engine';
const ENGINE_ROOT = join(KIT_ROOT, '..', EXPECTED_ENGINE_NAME);
const UTF8 = 'utf8';
const DIGEST_PATTERN = /^[0-9a-f]{64}$/u;
const PRIOR_REFRESH = 'held the body an earlier release shipped — refreshed to the bundled template';
const FOUR_SESSIONS = 'runs as four sessions';
const FIVE_SESSIONS = 'runs as five sessions';
const ONE_TASK_CLAUSE = 'it is one task per session';
const ONE_TASK_SENTENCE = `Inside the tests and code sessions ${ONE_TASK_CLAUSE}.`;
const CHANGELOG_NAME = 'CHANGELOG.md';
const TEST_FILE_MARK = '.test.';
const SHIPPED_TEXT_PATTERN = /\.(?:mjs|md)$/u;
const UNSHIPPED_FOLDER_PATTERN = /[/](?:node_modules|fixtures|test|\.[^/]+|[^/]+\.test)[/]/u;

const priorBody = Buffer.from('---\ntype: rules\n---\n\n# Project layout\n\nThe body an earlier release shipped.\n');
const otherBody = Buffer.from('other bytes\n');
const injectedCatalog = Object.freeze([Object.freeze({ theme: PROJECT_LAYOUT, release: '14.0.0', sha256: sha(priorBody) })]);

// Per theme the catalog digests in order, then the current template's digest.
const shippedDigests = Object.freeze({
  [PROJECT_LAYOUT]: Object.freeze([
    'b79f19a9e0583f1e0619ee6aca06feb2c359b9655f1d260e87d8d5647bd1de19',
    'ec4ef10c05ba365e73df96d175042314ea120f3fe1c946fdd94d3d1237de8be9',
    'c5c814d61842358e97fdc4961fde74a208e37a1c91fa18a86e27661e7e91524a',
    '03c80dbc201a2825378d1c25834c45c94f78a43febaaea1020e45e7c7d91c780',
  ]),
  [COMMUNICATION]: Object.freeze([
    'ce0ebcab194b21fedd96c389daefb92be3cf2b5fe15f3c40b0485c32a2575e1f',
    '15200a1367f64610caf52780bf518499ce14444458c830f2682d216c6d95ca7b',
  ]),
  [LENS]: Object.freeze([
    'd0cd7c6f602710f3d292644f78d2e9ccf569b1ce9a9d00bcb2e9cfd831e18703',
    '051a5b66ec9851f59f4ab47f4667602278e356ea343e17c6e009a78b727faa1e',
    '138764426de52949d3916a6bc4ad07e685b38f62fe1ea65fa5ae5e68ab9cf1ac',
  ]),
  [STORY_SESSIONS]: Object.freeze([
    '696fc850b04c91ed4fe6b5d370835c420163a729cef3803d57ed86b06bde6b49',
    '032823894725d9bea6e0e01c501deec0e52ec3c7460092b76d14edaefae4d446',
  ]),
  [CODE_RULES]: Object.freeze([
    'adf3d697cb3d79c23edd88a835d6aed2bc9939ca7ccde34b09f7361b02ec6058',
    '96af9148376586f15a98397aa3952debeb65e4e00926588a7434b3a22eefe991',
  ]),
  [CODE_RULES_JS_TS]: Object.freeze([
    'b7cdf9ed354e9181eaf4be3d1acf0ca9faf6d2b0786e7555792c73d3f309f3a3',
    'c4476695dd4c59c199e841b1cd9daf71d83c2f4c00bed4cb5851d5aa46d5824f',
  ]),
});

const expectedPriors = Object.freeze([
  { theme: PROJECT_LAYOUT, release: '14.37.0', sha256: shippedDigests[PROJECT_LAYOUT][0] },
  { theme: PROJECT_LAYOUT, release: '19.4.0', sha256: shippedDigests[PROJECT_LAYOUT][1] },
  { theme: COMMUNICATION, release: THEMES_RELEASE, sha256: shippedDigests[COMMUNICATION][0] },
  { theme: LENS, release: THEMES_RELEASE, sha256: shippedDigests[LENS][0] },
  { theme: STORY_SESSIONS, release: THEMES_RELEASE, sha256: shippedDigests[STORY_SESSIONS][0] },
  { theme: PROJECT_LAYOUT, release: THEMES_RELEASE, sha256: shippedDigests[PROJECT_LAYOUT][2] },
  { theme: CODE_RULES, release: CODE_RULES_RELEASE, sha256: shippedDigests[CODE_RULES][0] },
  { theme: CODE_RULES_JS_TS, release: CODE_RULES_RELEASE, sha256: shippedDigests[CODE_RULES_JS_TS][0] },
  { theme: LENS, release: LENS_LATER_RELEASE, sha256: shippedDigests[LENS][1] },
]);

const knownPriorCases = Object.freeze([
  { label: 'an entry of the given theme and catalog', question: { theme: PROJECT_LAYOUT, bytes: priorBody, catalog: injectedCatalog }, known: true },
  { label: 'another theme with the same digest', question: { theme: COMMUNICATION, bytes: priorBody, catalog: injectedCatalog }, known: false },
  { label: 'other bytes', question: { theme: PROJECT_LAYOUT, bytes: otherBody, catalog: injectedCatalog }, known: false },
  { label: 'the default catalog', question: { theme: PROJECT_LAYOUT, bytes: priorBody }, known: false },
]);

const outgoingHeadings = Object.freeze({
  [COMMUNICATION]: '### 2.5. Communication (user-facing messages)',
  [STORY_SESSIONS]: '### 2.7. Story sessions',
});

const retiredBodies = Object.freeze([
  { label: 'the five-session body', rewrite: (text) => text.replace(FOUR_SESSIONS, FIVE_SESSIONS) },
  { label: 'the one-task-per-session sentence', rewrite: (text) => `${text.trimEnd()} ${ONE_TASK_SENTENCE}\n` },
]);

const readFixture = ({ theme, release }) => readFileSync(new URL(`fixtures/${theme}/${release}.md`, import.meta.url));

const readTemplate = (themeName) => {
  const { home, template } = THEMES.find(({ name }) => name === themeName);
  return readFileSync(home === ENGINE_HOME ? join(ENGINE_ROOT, LENS_THEME_REL) : join(KIT_ROOT, template));
};

const filterByTheme = (entries, theme) => entries.filter((entry) => entry.theme === theme);

// The template without its frontmatter, title and precedence line.
const readSectionBody = (theme) => {
  const lines = readTemplate(theme).toString(UTF8).replace(/^---\n[\s\S]*?\n---\n/u, '').split('\n');
  const titleIndex = lines.findIndex((line) => line.startsWith('# '));
  const precedenceIndex = lines.findIndex((line, index) => index > titleIndex && line.trim() !== '');
  return lines.slice(precedenceIndex + 1).join('\n').replace(/^\n+/u, '');
};

const runEnsure = (testContext, files) => {
  const engine = makeEngine();
  const root = makeProject(files);
  testContext.after(() => [root, engine.dir, engine.home].forEach(removeProject));
  const { lines } = ensureRules({ cwd: root, kitRoot: KIT_ROOT, deps: { env: engine.env, home: engine.home } });
  return { lines, root, engineRoot: engine.dir };
};

const composeReplacedLine = (theme) => {
  const { kit, local } = themePaths(theme);
  return `${kit}: differs from every body this kit knows it shipped — replaced by the bundled template; a rule meant to last goes in ${local}, where it wins`;
};

const listShippedTexts = (folder) => readdirSync(folder, { withFileTypes: true, recursive: true })
  .filter((entry) => entry.isFile() && SHIPPED_TEXT_PATTERN.test(entry.name))
  .filter((entry) => !entry.name.includes(TEST_FILE_MARK) && entry.name !== CHANGELOG_NAME)
  .map((entry) => join(entry.parentPath, entry.name))
  .filter((path) => !UNSHIPPED_FOLDER_PATTERN.test(`/${relative(folder, path)}`));

describe('spec:project-rules/S24 RULES_PRIORS holds exactly nine entries and isKnownPrior answers per theme over the given catalog', () => {
  it('is a frozen list of exactly the nine frozen entries in order', () => {
    assert.deepEqual(RULES_PRIORS, expectedPriors);
    assert.deepEqual([RULES_PRIORS, ...RULES_PRIORS].filter((entry) => !Object.isFrozen(entry)), []);
    assert.deepEqual(RULES_PRIORS.filter((entry) => !DIGEST_PATTERN.test(entry.sha256)), []);
  });

  for (const prior of expectedPriors) {
    it(`the fixture body ${prior.theme} ${prior.release} hashes to its digest and the default catalog knows it`, () => {
      const bytes = readFixture(prior);
      assert.equal(sha(bytes), prior.sha256);
      assert.equal(isKnownPrior({ theme: prior.theme, bytes }), true);
    });
  }

  for (const [theme, digests] of Object.entries(shippedDigests)) {
    it(`the ${theme} digests are its catalog digests in order, then its current template's, which is no prior`, () => {
      const template = readTemplate(theme);
      const priorDigests = filterByTheme(RULES_PRIORS, theme).map((entry) => entry.sha256);
      assert.deepEqual([...priorDigests, sha(template)], digests);
      assert.equal(isKnownPrior({ theme, bytes: template }), false);
    });
  }

  for (const { label, question, known } of knownPriorCases) {
    it(`isKnownPrior answers ${known} over ${label}`, () => {
      assert.equal(isKnownPrior(question), known);
    });
  }

  for (const release of [THEMES_RELEASE, LENS_LATER_RELEASE]) {
    it(`refreshes a deployed lens ${release} and its recorded effective copy from the engine template`, (testContext) => {
      const outgoingBody = readFixture({ theme: LENS, release });
      const { kit, effective, record } = themePaths(LENS);
      const { lines, root, engineRoot } = runEnsure(testContext, {
        [kit]: outgoingBody,
        [effective]: outgoingBody,
        [record]: recordText({ [LENS]: entryOf({ kit: outgoingBody, effective: outgoingBody }) }),
      });
      const template = readFileSync(join(engineRoot, LENS_THEME_REL));
      assert.notDeepEqual(template, outgoingBody);
      assert.deepEqual(lines.filter((line) => line.startsWith(`${kit}:`)), [`${kit}: ${PRIOR_REFRESH}`]);
      assert.deepEqual(readFileSync(join(root, kit)), template);
      assert.deepEqual(readFileSync(join(root, effective)), template);
      const { themes } = JSON.parse(readFileSync(join(root, record), UTF8));
      assert.deepEqual(themes[LENS], entryOf({ kit: template, effective: template }));
    });
  }
});

describe('spec:session-rules/S2 no prior for the outgoing sections: one story-sessions and one communication 20.0.0 entry, other bodies replaced naming their local file', () => {
  for (const [theme, heading] of Object.entries(outgoingHeadings)) {
    const { kit, local } = themePaths(theme);

    it(`${theme} has exactly its one prior entry`, () => {
      assert.deepEqual(filterByTheme(RULES_PRIORS, theme), filterByTheme(expectedPriors, theme));
    });

    it(`${kit} holding the 20.0.0 template is refreshed without a line naming its local file`, (testContext) => {
      const { lines, root } = runEnsure(testContext, { [kit]: readFixture({ theme, release: THEMES_RELEASE }) });
      assert.ok(lines.includes(`${kit}: ${PRIOR_REFRESH}`), lines.join('\n'));
      assert.deepEqual(lines.filter((line) => line.includes(local)), []);
      assert.deepEqual(readFileSync(join(root, kit)), readTemplate(theme));
    });

    const replacedBodies = [
      { label: 'the outgoing section body', composeBody: () => `${heading}\n${readSectionBody(theme)}` },
      { label: 'a body of its own', composeBody: () => `# ${theme}\n\nMy own rule.\n` },
    ];
    for (const { label, composeBody } of replacedBodies) {
      it(`${kit} holding ${label} is replaced by its template, the line naming its local file`, (testContext) => {
        const { lines, root } = runEnsure(testContext, { [kit]: composeBody() });
        assert.ok(lines.includes(composeReplacedLine(theme)), lines.join('\n'));
        assert.deepEqual(readFileSync(join(root, kit)), readTemplate(theme));
      });
    }
  }
});

describe('spec:story-flow/S6 the section priors retire: no shipped file carries them, and a deployed story-sessions file holding one is replaced', () => {
  it('no kit or engine file ships the five-session body or the one-task-per-session sentence', () => {
    const paths = [KIT_ROOT, ENGINE_ROOT].flatMap(listShippedTexts);
    assert.ok(paths.some((path) => path.endsWith('rules-priors.mjs')), 'the walk reaches the kit tools');
    const carrying = paths.filter((path) => {
      const text = readFileSync(path, UTF8);
      return [FIVE_SESSIONS, ONE_TASK_CLAUSE].some((phrase) => text.includes(phrase));
    });
    assert.deepEqual(carrying, []);
  });

  for (const { label, rewrite } of retiredBodies) {
    const { kit } = themePaths(STORY_SESSIONS);
    it(`${kit} holding ${label} is replaced by the four-session template`, (testContext) => {
      const template = readTemplate(STORY_SESSIONS);
      const deployed = rewrite(template.toString(UTF8));
      assert.notEqual(deployed, template.toString(UTF8));
      const { lines, root } = runEnsure(testContext, { [kit]: deployed });
      assert.ok(lines.includes(composeReplacedLine(STORY_SESSIONS)), lines.join('\n'));
      assert.deepEqual(readFileSync(join(root, kit)), template);
    });
  }
});
