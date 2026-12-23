import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, it } from 'node:test';

import { LENS_THEME_REL } from '../engine-source.mjs';
import {
  COMMUNICATION_THEME_NAME, composeEntry, composeRecordText, composeRefreshedLine, composeReplacedLine, CORE_RULES_THEME_NAME, digestOf,
  FIXTURES_DIRECTORY, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, LENS_THEME_NAME, LINE_SEPARATOR, loadDeriveThemePaths, PROJECT_LAYOUT_THEME_NAME, readLinesAfterTitle,
  readThemeTemplate, runEnsure, STORY_SESSIONS_THEME_NAME, TEXT_ENCODING, TITLE_PREFIX,
} from './rules-harness.test.mjs';
import { RULES_PRIORS, isKnownPrior } from './rules-priors.mjs';

const FIRST_LAYOUT_RELEASE = '14.37.0';
const SECOND_LAYOUT_RELEASE = '19.4.0';
const THEMES_RELEASE = '20.0.0';
const SECOND_THEME_RELEASE = '24.0.0';
const THIRD_LENS_RELEASE = '25.0.0';
const FIRST_CODE_THEMES_RELEASE = '24.4.0';
const SECOND_CODE_THEMES_RELEASE = '24.6.0';
const FIRST_LEVEL_FILE_RELEASE = '28.0.0';
const BREAK_ORDER_RELEASE = '28.3.0';
const INJECTED_RELEASE = '14.0.0';
const FIRST_PRIOR_INDEX = 0;
const SECOND_PRIOR_INDEX = 1;
const THIRD_PRIOR_INDEX = 2;
const FOURTH_PRIOR_INDEX = 3;
const FIFTH_PRIOR_INDEX = 4;
const FIXTURE_EXTENSION = '.md';
const CATALOG_SCENARIO = "spec:project-rules/S24 RULES_PRIORS is a frozen catalog of exactly nineteen frozen theme, release and sha256 entries, project-layout at 14.37.0, project-layout at 19.4.0, communication at 20.0.0, lens at 20.0.0, " +
  "story-sessions at 20.0.0, project-layout at 20.0.0, code-rules at 24.4.0, code-rules-js-ts at 24.4.0, lens at 24.0.0, code-rules-js-ts at 24.6.0, project-layout at 24.4.0, story-sessions at 24.0.0, lens at 25.0.0, code-rules at 24.6.0, story-sessions at 28.0.0, lens at 28.0.0, " +
  "code-rules at 28.3.0, story-sessions at 28.3.0 and lens at 28.3.0, isKnownPrior is true exactly for the bytes of an entry of the given catalog's theme, the default catalog knowing every fixture body under its theme and not the current template's bytes of any catalogued theme, the lens template read from the sibling engine checkout, every entry's fixture " +
  "body hashes to its digest, per theme the suite's literal list of digests equals that theme's catalog digests plus its current template's digest, and with the default catalog, a deployed lens 20.0.0 kit file and effective " +
  "copy and, in further rows of the same table, a deployed lens 24.0.0 one and a deployed lens 25.0.0 one, each with their matching record and no local lens file, ensureRules reports the known-prior refresh and updates both files and the lens record to " +
  "the engine fixture's distinct template";
const SESSION_SCENARIO = "spec:session-rules/S2 no prior for the outgoing sections: RULES_PRIORS carries one communication entry, the 20.0.0 template body, and story-sessions entries for the 20.0.0 body and each later outgoing one, as S24's catalog pins, so a deployed docs/ai/rules/communication.md or docs/ai/rules/story-sessions.md holding that body is refreshed with the known-prior refresh line and no line naming its local file, and one holding the outgoing section body, or any other body outside the catalog, is replaced by its template with the line naming its local file";
const CATALOG_CASE = 'is a frozen list of exactly the nineteen frozen entries in order';
const FIXTURE_CASE = 'the fixture body hashes to its digest and the default catalog knows it';
const DIGEST_LIST_CASE = "the digests are its catalog digests in order, then its current template's, which is no prior";
const KNOWN_PRIOR_CASE = 'isKnownPrior answers';
const LENS_REFRESH_CASE = 'a deployed kit file and its recorded effective copy are refreshed from the engine template';
const PRIOR_REFRESH_CASE = 'a deployed body of that release is refreshed without a line naming its local file';
const REPLACEMENT_CASE = 'is replaced by its template, the line naming its local file';
const MISSING_REFRESH_MESSAGE = 'missing known-prior refresh for';
const SECTION_PARAGRAPH_BREAK = '\n\n';
const OWN_RULE = 'My own rule.';
const LENS_REFRESH_RELEASES = Object.freeze([THEMES_RELEASE, SECOND_THEME_RELEASE, THIRD_LENS_RELEASE]);

const PRIOR_BODY = '---\ntype: rules\n---\n\n# Project layout\n\nThe body an earlier release shipped.\n';
const OTHER_BODY = 'other bytes\n';

const OUTGOING_TYPESCRIPT_DIGEST = 'c4476695dd4c59c199e841b1cd9daf71d83c2f4c00bed4cb5851d5aa46d5824f';
const CURRENT_LENS_DIGEST = 'ec45b6f0116daddce208bff9aa08091703fdcdc9fb969ab8706bca9ce8864537';
const CURRENT_STORY_SESSIONS_DIGEST = 'f56f4fd82a6af99fa164ee369c5126815bd7bed042a4b502d9f702ea291694d9';
const CURRENT_CORE_RULES_DIGEST = 'cc8c0f14482e59bc36a4ae82b2e2c80acbd8fafee3eac7f0710ec39cb07e6618';
const SHIPPED_DIGESTS = Object.freeze({
  [PROJECT_LAYOUT_THEME_NAME]: Object.freeze([
    'b79f19a9e0583f1e0619ee6aca06feb2c359b9655f1d260e87d8d5647bd1de19',
    'ec4ef10c05ba365e73df96d175042314ea120f3fe1c946fdd94d3d1237de8be9',
    'c5c814d61842358e97fdc4961fde74a208e37a1c91fa18a86e27661e7e91524a',
    '03c80dbc201a2825378d1c25834c45c94f78a43febaaea1020e45e7c7d91c780',
    'e885948f6981d8e5b5a9da05d61567234dcfdd31f34c7099edf9009b6eb214fb',
  ]),
  [COMMUNICATION_THEME_NAME]: Object.freeze([
    'ce0ebcab194b21fedd96c389daefb92be3cf2b5fe15f3c40b0485c32a2575e1f',
    '15200a1367f64610caf52780bf518499ce14444458c830f2682d216c6d95ca7b',
  ]),
  [LENS_THEME_NAME]: Object.freeze([
    'd0cd7c6f602710f3d292644f78d2e9ccf569b1ce9a9d00bcb2e9cfd831e18703',
    '051a5b66ec9851f59f4ab47f4667602278e356ea343e17c6e009a78b727faa1e',
    '138764426de52949d3916a6bc4ad07e685b38f62fe1ea65fa5ae5e68ab9cf1ac',
    '26cad90b17f126beec26820036a37f55216ab7ebd789a0eb7a44f7630b9548a2',
    'c9895deef344d6b9bf801c19d72cb8e0a94dcdde35f57fb3da7da96dd2e08c92',
    CURRENT_LENS_DIGEST,
  ]),
  [STORY_SESSIONS_THEME_NAME]: Object.freeze([
    '696fc850b04c91ed4fe6b5d370835c420163a729cef3803d57ed86b06bde6b49',
    '032823894725d9bea6e0e01c501deec0e52ec3c7460092b76d14edaefae4d446',
    '8b67e20f8adbcaf67e6e803ee307bc43ac23dd330e17d83c4eb568396728f27b',
    'b6fad540771f6bf34e65dc59f4c7e4170b4a2364986d89bcaa8be7a50a761f87',
    CURRENT_STORY_SESSIONS_DIGEST,
  ]),
  [CORE_RULES_THEME_NAME]: Object.freeze([
    'adf3d697cb3d79c23edd88a835d6aed2bc9939ca7ccde34b09f7361b02ec6058',
    '96af9148376586f15a98397aa3952debeb65e4e00926588a7434b3a22eefe991',
    '2ab299eea050c30082237ffd0183749d5bc156ac02ffe191e8b1554ecfe52d9a',
    CURRENT_CORE_RULES_DIGEST,
  ]),
  [JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME]: Object.freeze([
    'b7cdf9ed354e9181eaf4be3d1acf0ca9faf6d2b0786e7555792c73d3f309f3a3',
    OUTGOING_TYPESCRIPT_DIGEST,
    '69ab950b04057b50293bd23cc1c8ac19e68b5a8191ad4c66e7eb566a7a4ab3e1',
  ]),
});

const expectedPriors = Object.freeze([
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: FIRST_LAYOUT_RELEASE, sha256: SHIPPED_DIGESTS[PROJECT_LAYOUT_THEME_NAME][FIRST_PRIOR_INDEX] }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: SECOND_LAYOUT_RELEASE, sha256: SHIPPED_DIGESTS[PROJECT_LAYOUT_THEME_NAME][SECOND_PRIOR_INDEX] }),
  Object.freeze({ theme: COMMUNICATION_THEME_NAME, release: THEMES_RELEASE, sha256: SHIPPED_DIGESTS[COMMUNICATION_THEME_NAME][FIRST_PRIOR_INDEX] }),
  Object.freeze({ theme: LENS_THEME_NAME, release: THEMES_RELEASE, sha256: SHIPPED_DIGESTS[LENS_THEME_NAME][FIRST_PRIOR_INDEX] }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: THEMES_RELEASE, sha256: SHIPPED_DIGESTS[STORY_SESSIONS_THEME_NAME][FIRST_PRIOR_INDEX] }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: THEMES_RELEASE, sha256: SHIPPED_DIGESTS[PROJECT_LAYOUT_THEME_NAME][THIRD_PRIOR_INDEX] }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: FIRST_CODE_THEMES_RELEASE, sha256: SHIPPED_DIGESTS[CORE_RULES_THEME_NAME][FIRST_PRIOR_INDEX] }),
  Object.freeze({ theme: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, release: FIRST_CODE_THEMES_RELEASE, sha256: SHIPPED_DIGESTS[JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME][FIRST_PRIOR_INDEX] }),
  Object.freeze({ theme: LENS_THEME_NAME, release: SECOND_THEME_RELEASE, sha256: SHIPPED_DIGESTS[LENS_THEME_NAME][SECOND_PRIOR_INDEX] }),
  Object.freeze({ theme: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, release: SECOND_CODE_THEMES_RELEASE, sha256: SHIPPED_DIGESTS[JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME][SECOND_PRIOR_INDEX] }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: FIRST_CODE_THEMES_RELEASE, sha256: SHIPPED_DIGESTS[PROJECT_LAYOUT_THEME_NAME][FOURTH_PRIOR_INDEX] }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: SECOND_THEME_RELEASE, sha256: SHIPPED_DIGESTS[STORY_SESSIONS_THEME_NAME][SECOND_PRIOR_INDEX] }),
  Object.freeze({ theme: LENS_THEME_NAME, release: THIRD_LENS_RELEASE, sha256: SHIPPED_DIGESTS[LENS_THEME_NAME][THIRD_PRIOR_INDEX] }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: SECOND_CODE_THEMES_RELEASE, sha256: SHIPPED_DIGESTS[CORE_RULES_THEME_NAME][SECOND_PRIOR_INDEX] }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: FIRST_LEVEL_FILE_RELEASE, sha256: SHIPPED_DIGESTS[STORY_SESSIONS_THEME_NAME][THIRD_PRIOR_INDEX] }),
  Object.freeze({ theme: LENS_THEME_NAME, release: FIRST_LEVEL_FILE_RELEASE, sha256: SHIPPED_DIGESTS[LENS_THEME_NAME][FOURTH_PRIOR_INDEX] }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: BREAK_ORDER_RELEASE, sha256: SHIPPED_DIGESTS[CORE_RULES_THEME_NAME][THIRD_PRIOR_INDEX] }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: BREAK_ORDER_RELEASE, sha256: SHIPPED_DIGESTS[STORY_SESSIONS_THEME_NAME][FOURTH_PRIOR_INDEX] }),
  Object.freeze({ theme: LENS_THEME_NAME, release: BREAK_ORDER_RELEASE, sha256: SHIPPED_DIGESTS[LENS_THEME_NAME][FIFTH_PRIOR_INDEX] }),
]);

const injectedCatalog = Object.freeze([Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: INJECTED_RELEASE, sha256: digestOf(Buffer.from(PRIOR_BODY)) })]);
const knownPriorCases = Object.freeze([
  Object.freeze({ label: 'an entry of the given theme and catalog', question: Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, bodyText: PRIOR_BODY, catalog: injectedCatalog }), known: true }),
  Object.freeze({ label: 'another theme with the same digest', question: Object.freeze({ theme: COMMUNICATION_THEME_NAME, bodyText: PRIOR_BODY, catalog: injectedCatalog }), known: false }),
  Object.freeze({ label: 'other bytes', question: Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, bodyText: OTHER_BODY, catalog: injectedCatalog }), known: false }),
]);

const OUTGOING_HEADINGS = Object.freeze({
  [COMMUNICATION_THEME_NAME]: '### 2.5. Communication (user-facing messages)',
  [STORY_SESSIONS_THEME_NAME]: '### 2.7. Story sessions',
});

const readFixture = ({ theme, release }) => readFileSync(new URL(posix.join(FIXTURES_DIRECTORY, theme, `${release}${FIXTURE_EXTENSION}`), import.meta.url));

const composeOutgoingBody = ({ theme, heading }) => {
  const fixtureText = readFixture({ theme, release: THEMES_RELEASE }).toString(TEXT_ENCODING);
  const [precedenceLine] = readLinesAfterTitle(fixtureText);
  const sectionBody = fixtureText.slice(fixtureText.indexOf(precedenceLine) + precedenceLine.length).trimStart();
  return `${heading}${LINE_SEPARATOR}${sectionBody}`;
};

const composeOwnBody = ({ theme }) => `${TITLE_PREFIX}${theme}${SECTION_PARAGRAPH_BREAK}${OWN_RULE}${LINE_SEPARATOR}`;

const replacementBodies = Object.freeze([
  Object.freeze({ label: 'the outgoing section body', composeBody: composeOutgoingBody }),
  Object.freeze({ label: 'a body of its own', composeBody: composeOwnBody }),
]);

const sessionRefreshCases = Object.freeze(expectedPriors.filter(({ theme }) => Object.hasOwn(OUTGOING_HEADINGS, theme)));

const replacementCases = Object.freeze(Object.entries(OUTGOING_HEADINGS).flatMap(([theme, heading]) =>
  replacementBodies.map((bodyCase) => Object.freeze({ theme, heading, ...bodyCase }))));

describe(CATALOG_SCENARIO, () => {
  it(CATALOG_CASE, () => {
    assert.deepEqual(RULES_PRIORS, expectedPriors);
    assert.deepEqual([RULES_PRIORS, ...RULES_PRIORS].filter((entry) => !Object.isFrozen(entry)), []);
  });

  for (const prior of expectedPriors) {
    it(`${prior.theme} ${prior.release}: ${FIXTURE_CASE}`, () => {
      const bytes = readFixture(prior);
      assert.equal(digestOf(bytes), prior.sha256);
      assert.equal(isKnownPrior({ theme: prior.theme, bytes }), true);
    });
  }

  for (const [theme, digests] of Object.entries(SHIPPED_DIGESTS)) {
    it(`${theme}: ${DIGEST_LIST_CASE}`, async () => {
      const template = await readThemeTemplate(theme);
      const priorDigests = RULES_PRIORS.filter((entry) => entry.theme === theme).map((entry) => entry.sha256);
      assert.deepEqual([...priorDigests, digestOf(template)], digests);
      assert.equal(isKnownPrior({ theme, bytes: template }), false);
    });
  }

  for (const { label, question, known } of knownPriorCases) {
    it(`${label}: ${KNOWN_PRIOR_CASE} ${known}`, () => {
      const { bodyText, catalog, theme } = question;
      assert.equal(isKnownPrior({ theme, bytes: Buffer.from(bodyText), catalog }), known);
    });
  }

  for (const release of LENS_REFRESH_RELEASES) {
    it(`${LENS_THEME_NAME} ${release}: ${LENS_REFRESH_CASE}`, async (testContext) => {
      const outgoingBody = readFixture({ theme: LENS_THEME_NAME, release });
      const deriveThemePaths = await loadDeriveThemePaths();
      const { kit, effective, record } = deriveThemePaths(LENS_THEME_NAME);
      const { lines, root, engineDirectory } = await runEnsure(testContext, {
        [kit]: outgoingBody,
        [effective]: outgoingBody,
        [record]: composeRecordText({ [LENS_THEME_NAME]: composeEntry({ kit: outgoingBody, effective: outgoingBody }) }),
      });
      const engineFixtureBody = readFileSync(join(engineDirectory, LENS_THEME_REL));
      assert.notDeepEqual(engineFixtureBody, outgoingBody);
      assert.deepEqual(lines.filter((line) => line.startsWith(kit)), [composeRefreshedLine(kit)]);
      assert.deepEqual(readFileSync(join(root, kit)), engineFixtureBody);
      assert.deepEqual(readFileSync(join(root, effective)), engineFixtureBody);
      const { themes } = JSON.parse(readFileSync(join(root, record), TEXT_ENCODING));
      assert.deepEqual(themes[LENS_THEME_NAME], composeEntry({ kit: engineFixtureBody, effective: engineFixtureBody }));
    });
  }
});

describe(SESSION_SCENARIO, () => {
  for (const { theme, release } of sessionRefreshCases) {
    it(`${theme} ${release}: ${PRIOR_REFRESH_CASE}`, async (testContext) => {
      const deriveThemePaths = await loadDeriveThemePaths();
      const { kit, local } = deriveThemePaths(theme);
      const { lines, root } = await runEnsure(testContext, { [kit]: readFixture({ theme, release }) });
      assert.ok(lines.includes(composeRefreshedLine(kit)), `${MISSING_REFRESH_MESSAGE} ${kit}: ${lines.find((line) => line.startsWith(kit))}`);
      assert.deepEqual(lines.filter((line) => line.includes(local)), []);
      assert.deepEqual(readFileSync(join(root, kit)), await readThemeTemplate(theme));
    });
  }

  for (const { theme, heading, label, composeBody } of replacementCases) {
    it(`${theme}, ${label}: ${REPLACEMENT_CASE}`, async (testContext) => {
      const deriveThemePaths = await loadDeriveThemePaths();
      const { kit } = deriveThemePaths(theme);
      const { lines, root } = await runEnsure(testContext, { [kit]: composeBody({ theme, heading }) });
      assert.ok(lines.includes(await composeReplacedLine(theme)), JSON.stringify(lines));
      assert.deepEqual(readFileSync(join(root, kit)), await readThemeTemplate(theme));
    });
  }
});
