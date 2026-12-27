import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, it } from 'node:test';

import { LENS_THEME_REL } from '../engine-source.mjs';
import {
  COMMUNICATION_THEME_NAME, composeEntry, composeRecordText, composeRefreshedLine, composeReplacedLine, CORE_RULES_THEME_NAME, DERIVED_PATHS, digestOf,
  FIXTURES_DIRECTORY, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, LENS_THEME_NAME, LINE_SEPARATOR, PROJECT_LAYOUT_THEME_NAME, readLinesAfterTitle,
  readThemeTemplate, runEnsure, STORY_SESSIONS_THEME_NAME, TEXT_ENCODING, TITLE_PREFIX,
} from './rules-harness.test.mjs';
import { RULES_PRIORS, isKnownPrior } from './rules-priors.mjs';

const RELEASE_14_37_0 = '14.37.0';
const RELEASE_19_4_0 = '19.4.0';
const RELEASE_20_0_0 = '20.0.0';
const RELEASE_24_0_0 = '24.0.0';
const RELEASE_24_4_0 = '24.4.0';
const RELEASE_24_6_0 = '24.6.0';
const RELEASE_25_0_0 = '25.0.0';
const RELEASE_28_0_0 = '28.0.0';
const RELEASE_28_3_0 = '28.3.0';
const RELEASE_28_6_0 = '28.6.0';
const RELEASE_28_7_0 = '28.7.0';
const RELEASE_28_8_0 = '28.8.0';
const INJECTED_RELEASE = '14.0.0';
const FIXTURE_EXTENSION = '.md';
const CATALOG_SCENARIO = 'spec:project-rules/S24 the frozen catalog of the bodies earlier releases shipped, and the refresh of a deployed engine-homed one';
const SESSION_SCENARIO = 'spec:session-rules/S2 a deployed kit-homed body the catalog holds is refreshed, and any other is replaced';
const CATALOG_CASE = 'catches an entry lost, added, moved or changed, and a catalog that can be written to';
const FIXTURE_CASE = 'catches a fixture whose bytes moved, and a default catalog that does not know them or knows them under another theme';
const CURRENT_DIGEST_CASE = 'catches a template changed with no new digest, and a current template listed as a prior';
const LENS_REFRESH_CASE = 'catches a refresh that leaves the kit file, its effective copy or its record on the old body';
const PRIOR_REFRESH_CASE = 'catches a body the kit shipped treated as the work of the user';
const REPLACEMENT_CASE = 'catches a body the kit never shipped kept in place, or replaced with no word on its local file';
const SECTION_PARAGRAPH_BREAK = '\n\n';
const OWN_RULE = 'My own rule.';

const PRIOR_BODY = '---\ntype: rules\n---\n\n# Project layout\n\nThe body an earlier release shipped.\n';
const OTHER_BODY = 'other bytes\n';

const EXPECTED_PRIORS = Object.freeze([
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_14_37_0, sha256: 'b79f19a9e0583f1e0619ee6aca06feb2c359b9655f1d260e87d8d5647bd1de19' }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_19_4_0, sha256: 'ec4ef10c05ba365e73df96d175042314ea120f3fe1c946fdd94d3d1237de8be9' }),
  Object.freeze({ theme: COMMUNICATION_THEME_NAME, release: RELEASE_20_0_0, sha256: 'ce0ebcab194b21fedd96c389daefb92be3cf2b5fe15f3c40b0485c32a2575e1f' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_20_0_0, sha256: 'd0cd7c6f602710f3d292644f78d2e9ccf569b1ce9a9d00bcb2e9cfd831e18703' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_20_0_0, sha256: '696fc850b04c91ed4fe6b5d370835c420163a729cef3803d57ed86b06bde6b49' }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_20_0_0, sha256: 'c5c814d61842358e97fdc4961fde74a208e37a1c91fa18a86e27661e7e91524a' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_24_4_0, sha256: 'adf3d697cb3d79c23edd88a835d6aed2bc9939ca7ccde34b09f7361b02ec6058' }),
  Object.freeze({ theme: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, release: RELEASE_24_4_0, sha256: 'b7cdf9ed354e9181eaf4be3d1acf0ca9faf6d2b0786e7555792c73d3f309f3a3' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_24_0_0, sha256: '051a5b66ec9851f59f4ab47f4667602278e356ea343e17c6e009a78b727faa1e' }),
  Object.freeze({ theme: JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME, release: RELEASE_24_6_0, sha256: 'c4476695dd4c59c199e841b1cd9daf71d83c2f4c00bed4cb5851d5aa46d5824f' }),
  Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: RELEASE_24_4_0, sha256: '03c80dbc201a2825378d1c25834c45c94f78a43febaaea1020e45e7c7d91c780' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_24_0_0, sha256: '032823894725d9bea6e0e01c501deec0e52ec3c7460092b76d14edaefae4d446' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_25_0_0, sha256: '138764426de52949d3916a6bc4ad07e685b38f62fe1ea65fa5ae5e68ab9cf1ac' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_24_6_0, sha256: '96af9148376586f15a98397aa3952debeb65e4e00926588a7434b3a22eefe991' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_0_0, sha256: '8b67e20f8adbcaf67e6e803ee307bc43ac23dd330e17d83c4eb568396728f27b' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_28_0_0, sha256: '26cad90b17f126beec26820036a37f55216ab7ebd789a0eb7a44f7630b9548a2' }),
  Object.freeze({ theme: CORE_RULES_THEME_NAME, release: RELEASE_28_3_0, sha256: '2ab299eea050c30082237ffd0183749d5bc156ac02ffe191e8b1554ecfe52d9a' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_3_0, sha256: 'b6fad540771f6bf34e65dc59f4c7e4170b4a2364986d89bcaa8be7a50a761f87' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_28_3_0, sha256: 'c9895deef344d6b9bf801c19d72cb8e0a94dcdde35f57fb3da7da96dd2e08c92' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_6_0, sha256: 'f56f4fd82a6af99fa164ee369c5126815bd7bed042a4b502d9f702ea291694d9' }),
  Object.freeze({ theme: LENS_THEME_NAME, release: RELEASE_28_6_0, sha256: 'ec45b6f0116daddce208bff9aa08091703fdcdc9fb969ab8706bca9ce8864537' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_7_0, sha256: '9ce7bea451e9ea3c7383acf5ba56d9edfe7a0cc927ac868da72e95eb8a9fddfc' }),
  Object.freeze({ theme: STORY_SESSIONS_THEME_NAME, release: RELEASE_28_8_0, sha256: '136eb9572f75ade53a8bea6e47ec39933e499c4bcbdec77a8ef6d467145874a2' }),
]);

const CURRENT_DIGESTS = Object.freeze({
  [PROJECT_LAYOUT_THEME_NAME]: 'e885948f6981d8e5b5a9da05d61567234dcfdd31f34c7099edf9009b6eb214fb',
  [COMMUNICATION_THEME_NAME]: '15200a1367f64610caf52780bf518499ce14444458c830f2682d216c6d95ca7b',
  [LENS_THEME_NAME]: '84a4ba27f61ebf804932d6bec12e97a98a3d763f822dcc221a5b154f19094994',
  [STORY_SESSIONS_THEME_NAME]: '0cdc4c4ba1c975b554477435f9a40f04d9ec93c4c88d3051990bd6e778c87594',
  [CORE_RULES_THEME_NAME]: 'cc8c0f14482e59bc36a4ae82b2e2c80acbd8fafee3eac7f0710ec39cb07e6618',
  [JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME]: '69ab950b04057b50293bd23cc1c8ac19e68b5a8191ad4c66e7eb566a7a4ab3e1',
});

const injectedCatalog = Object.freeze([Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, release: INJECTED_RELEASE, sha256: digestOf(Buffer.from(PRIOR_BODY)) })]);
const knownPriorCases = Object.freeze([
  Object.freeze({ label: 'catches a given catalog that is ignored', question: Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, bodyText: PRIOR_BODY, catalog: injectedCatalog }), known: true }),
  Object.freeze({ label: 'catches a body matched with no look at its theme', question: Object.freeze({ theme: COMMUNICATION_THEME_NAME, bodyText: PRIOR_BODY, catalog: injectedCatalog }), known: false }),
  Object.freeze({ label: 'catches a theme matched with no look at the bytes', question: Object.freeze({ theme: PROJECT_LAYOUT_THEME_NAME, bodyText: OTHER_BODY, catalog: injectedCatalog }), known: false }),
]);

const OUTGOING_HEADINGS = Object.freeze({
  [COMMUNICATION_THEME_NAME]: '### 2.5. Communication (user-facing messages)',
  [STORY_SESSIONS_THEME_NAME]: '### 2.7. Story sessions',
});

const readFixture = ({ theme, release }) => readFileSync(new URL(posix.join(FIXTURES_DIRECTORY, theme, `${release}${FIXTURE_EXTENSION}`), import.meta.url));

const composeOutgoingBody = ({ theme, heading }) => {
  const fixtureText = readFixture({ theme, release: RELEASE_20_0_0 }).toString(TEXT_ENCODING);
  const [precedenceLine] = readLinesAfterTitle(fixtureText);
  const sectionBody = fixtureText.slice(fixtureText.indexOf(precedenceLine) + precedenceLine.length).trimStart();
  return `${heading}${LINE_SEPARATOR}${sectionBody}`;
};

const composeOwnBody = ({ theme }) => `${TITLE_PREFIX}${theme}${SECTION_PARAGRAPH_BREAK}${OWN_RULE}${LINE_SEPARATOR}`;

const replacementBodies = Object.freeze([
  Object.freeze({ label: 'the outgoing section body', composeBody: composeOutgoingBody }),
  Object.freeze({ label: 'a body of its own', composeBody: composeOwnBody }),
]);

const replacementCases = Object.freeze(Object.entries(OUTGOING_HEADINGS).flatMap(([theme, heading]) =>
  replacementBodies.map((bodyCase) => Object.freeze({ theme, heading, ...bodyCase }))));

describe(CATALOG_SCENARIO, () => {
  it(CATALOG_CASE, () => {
    assert.deepEqual(RULES_PRIORS, EXPECTED_PRIORS);
    assert.deepEqual([RULES_PRIORS, ...RULES_PRIORS].filter((entry) => !Object.isFrozen(entry)), []);
  });

  for (const prior of EXPECTED_PRIORS) {
    it(`${prior.theme} ${prior.release}: ${FIXTURE_CASE}`, () => {
      const bytes = readFixture(prior);
      assert.equal(digestOf(bytes), prior.sha256);
      assert.deepEqual(Object.keys(CURRENT_DIGESTS).filter((theme) => isKnownPrior({ theme, bytes })), [prior.theme]);
    });
  }

  for (const [theme, currentDigest] of Object.entries(CURRENT_DIGESTS)) {
    it(`${theme}: ${CURRENT_DIGEST_CASE}`, async () => {
      const template = await readThemeTemplate(theme);
      assert.equal(digestOf(template), currentDigest);
      assert.equal(isKnownPrior({ theme, bytes: template }), false);
    });
  }

  for (const { label, question, known } of knownPriorCases) {
    it(label, () => {
      const { bodyText, catalog, theme } = question;
      assert.equal(isKnownPrior({ theme, bytes: Buffer.from(bodyText), catalog }), known);
    });
  }

  it(`${LENS_THEME_NAME} ${RELEASE_20_0_0}: ${LENS_REFRESH_CASE}`, async (testContext) => {
    const outgoingBody = readFixture({ theme: LENS_THEME_NAME, release: RELEASE_20_0_0 });
    const { kit, effective, record } = DERIVED_PATHS[LENS_THEME_NAME];
    const { lines, root, engineDirectory } = await runEnsure(testContext, {
      [kit]: outgoingBody,
      [effective]: outgoingBody,
      [record]: composeRecordText({ [LENS_THEME_NAME]: composeEntry({ kit: outgoingBody, effective: outgoingBody }) }),
    });
    const engineFixtureBody = readFileSync(join(engineDirectory, LENS_THEME_REL));
    assert.deepEqual(lines.filter((line) => line.startsWith(kit)), [composeRefreshedLine(kit)]);
    assert.deepEqual(readFileSync(join(root, kit)), engineFixtureBody);
    assert.deepEqual(readFileSync(join(root, effective)), engineFixtureBody);
    const { themes } = JSON.parse(readFileSync(join(root, record), TEXT_ENCODING));
    assert.deepEqual(themes[LENS_THEME_NAME], composeEntry({ kit: engineFixtureBody, effective: engineFixtureBody }));
  });
});

describe(SESSION_SCENARIO, () => {
  it(`${COMMUNICATION_THEME_NAME} ${RELEASE_20_0_0}: ${PRIOR_REFRESH_CASE}`, async (testContext) => {
    const { kit, local } = DERIVED_PATHS[COMMUNICATION_THEME_NAME];
    const { lines, root } = await runEnsure(testContext, { [kit]: readFixture({ theme: COMMUNICATION_THEME_NAME, release: RELEASE_20_0_0 }) });
    assert.deepEqual(lines.filter((line) => line.startsWith(kit)), [composeRefreshedLine(kit)]);
    assert.deepEqual(lines.filter((line) => line.includes(local)), []);
    assert.deepEqual(readFileSync(join(root, kit)), await readThemeTemplate(COMMUNICATION_THEME_NAME));
  });

  for (const { theme, heading, label, composeBody } of replacementCases) {
    it(`${theme}, ${label}: ${REPLACEMENT_CASE}`, async (testContext) => {
      const { kit } = DERIVED_PATHS[theme];
      const { lines, root } = await runEnsure(testContext, { [kit]: composeBody({ theme, heading }) });
      assert.deepEqual(lines.filter((line) => line.startsWith(kit)), [composeReplacedLine(theme)]);
      assert.deepEqual(readFileSync(join(root, kit)), await readThemeTemplate(theme));
    });
  }
});
