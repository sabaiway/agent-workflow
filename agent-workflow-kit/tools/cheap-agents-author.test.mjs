import assert from 'node:assert/strict';
import { mkdirSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { writeFixtureText } from '../references/scripts/test-support/index.mjs';
import { AUTHOR_VEHICLE_REL, surveyAuthorVehicle } from './cheap-agents-read.mjs';
import {
  AGENTS_ENTRY, AGENTS_FILE_REFUSAL, AGENTS_LINK_REFUSAL, AUTHOR_FILE, AUTHOR_SECTION, CLAUDE_ENTRY, CLAUDE_FILE_REFUSAL, CLAUDE_LINK_REFUSAL, MISSING, OTHER_FILE,
  PLACED, SECTION_DEFAULTS, UNREADABLE_KIND, UNUSABLE,
  makeProject, makeSingleFileBundle, makeStopDependencies,
} from './cheap-agents.test/harness.test.mjs';

const AUTHOR_ENTRY = '.claude/agents/author.md';
const SETTINGS_ENTRY = 'docs/ai/vehicles.json';
const STALE = 'stale';
const WIDENED = 'widened';
const EMPTY_FILE = '';
const ELSEWHERE_DIRECTORY = 'elsewhere';
const ELSEWHERE_AGENTS = 'elsewhere/agents';
const ELSEWHERE_AUTHOR = 'elsewhere/agents/author.md';
const FILE_TEXT = 'not a directory\n';

const { [AUTHOR_SECTION]: authorDefaults } = SECTION_DEFAULTS;
const AUTHOR_POSTURE = Object.freeze({ model: 'claude-opus-5-6', effort: 'max' });
const EXECUTOR_SECTION = Object.freeze({ model: 'haiku', effort: 'low', fallback: 'sonnet' });
const EXECUTOR_SETTINGS = Object.freeze({ executor: EXECUTOR_SECTION });
const defaultSettings = Object.freeze({ executor: EXECUTOR_SECTION, author: authorDefaults });
const POSTURE_SETTINGS = Object.freeze({ executor: EXECUTOR_SECTION, author: AUTHOR_POSTURE });
const BROKEN_SETTINGS = Object.freeze({ executor: Object.freeze([]) });
const BROKEN_SETTINGS_REASON = 'docs/ai/vehicles.json: executor must be a plain object';

const FIVE_TOOLS_LINE = 'tools: Read, Grep, Glob, Write, Edit\n';
const BUNDLED_TEXT = 'Bundled body\n';
const DIFFERING_BODY_REASON = /differs from the body the kit writes/u;
const COMMAND_PATTERN = /\/agent-workflow-kit|--apply/u;

const composeAuthorBody = ({ model, effort, toolsText = FIVE_TOOLS_LINE, text = BUNDLED_TEXT }) =>
  `---\nname: author\nmodel: ${model}\neffort: ${effort}\n${toolsText}---\n${text}`;
const composeChangedBody = (change) => composeAuthorBody({ ...authorDefaults, ...change });
const bundledBody = composeAuthorBody(authorDefaults);

const makeBundle = (context, file = AUTHOR_FILE) => makeSingleFileBundle(context, { file, text: bundledBody });
const placeAuthor = (root, text) => writeFixtureText(root, { relativePath: AUTHOR_ENTRY, text });
const placeBundledAuthor = (root) => placeAuthor(root, bundledBody);
const placeLink = (root, { entry, target }) => {
  writeFixtureText(root, { relativePath: ELSEWHERE_AUTHOR, text: bundledBody });
  mkdirSync(dirname(join(root, entry)), { recursive: true });
  symlinkSync(join(root, target), join(root, entry));
};
const linkClaude = (root) => placeLink(root, { entry: CLAUDE_ENTRY, target: ELSEWHERE_DIRECTORY });
const linkAgents = (root) => placeLink(root, { entry: AGENTS_ENTRY, target: ELSEWHERE_AGENTS });
const linkAuthor = (root) => placeLink(root, { entry: AUTHOR_ENTRY, target: ELSEWHERE_AUTHOR });
const leaveAbsent = () => undefined;

const exactRows = Object.freeze([
  { state: MISSING, wrongCode: 'an absent file read as unusable', prepare: leaveAbsent },
  { state: PLACED, wrongCode: 'the bundled bytes called stale with no settings file', prepare: placeBundledAuthor },
  { state: PLACED, wrongCode: 'the executor section taken where the author has none', settings: EXECUTOR_SETTINGS, prepare: placeBundledAuthor },
  { state: PLACED, wrongCode: 'a section equal to the defaults called stale', settings: defaultSettings, prepare: placeBundledAuthor },
  {
    state: PLACED, wrongCode: 'the body of the author section compared with the bundled bytes', settings: POSTURE_SETTINGS,
    prepare: (root) => placeAuthor(root, composeAuthorBody(AUTHOR_POSTURE)),
  },
  {
    state: UNUSABLE, wrongCode: 'broken settings read before a symlinked .claude', settings: BROKEN_SETTINGS, prepare: linkClaude,
    reason: CLAUDE_LINK_REFUSAL,
  },
  {
    state: UNUSABLE, wrongCode: 'broken settings read before a .claude that is a file', settings: BROKEN_SETTINGS,
    prepare: (root) => writeFixtureText(root, { relativePath: CLAUDE_ENTRY, text: FILE_TEXT }),
    reason: CLAUDE_FILE_REFUSAL,
  },
  {
    state: UNUSABLE, wrongCode: 'broken settings read before a symlinked .claude/agents', settings: BROKEN_SETTINGS, prepare: linkAgents,
    reason: AGENTS_LINK_REFUSAL,
  },
  {
    state: UNUSABLE, wrongCode: 'broken settings read before a .claude/agents that is a file', settings: BROKEN_SETTINGS,
    prepare: (root) => writeFixtureText(root, { relativePath: AGENTS_ENTRY, text: FILE_TEXT }),
    reason: AGENTS_FILE_REFUSAL,
  },
  {
    state: UNUSABLE, wrongCode: 'broken settings taken for the defaults, or judged after a bundle without author', settings: BROKEN_SETTINGS, bundledFile: OTHER_FILE,
    prepare: placeBundledAuthor, reason: BROKEN_SETTINGS_REASON, entry: SETTINGS_ENTRY,
  },
  {
    state: UNUSABLE, wrongCode: 'a symlinked target judged before the broken settings', settings: BROKEN_SETTINGS,
    prepare: linkAuthor, reason: BROKEN_SETTINGS_REASON, entry: SETTINGS_ENTRY,
  },
  {
    state: UNUSABLE, wrongCode: 'an absent file under broken settings called missing', settings: BROKEN_SETTINGS,
    prepare: leaveAbsent, reason: BROKEN_SETTINGS_REASON, entry: SETTINGS_ENTRY,
  },
  {
    state: UNUSABLE, wrongCode: 'a symlinked target judged before a bundle without author', bundledFile: OTHER_FILE,
    prepare: linkAuthor, reason: '[agent-workflow-kit] author.md is missing from the bundle',
  },
  {
    state: UNUSABLE, wrongCode: 'a symlinked target followed to its current bytes', prepare: linkAuthor,
    reason: '[agent-workflow-kit] .claude/agents/author.md exists but is not a regular file — refusing to touch it',
  },
  {
    state: UNUSABLE, wrongCode: 'a directory at the target read as a file',
    prepare: (root) => mkdirSync(join(root, AUTHOR_ENTRY), { recursive: true }),
    reason: '[agent-workflow-kit] .claude/agents/author.md exists but is not a regular file — refusing to touch it',
  },
].map(Object.freeze));

const differingRows = Object.freeze([
  { state: STALE, wrongCode: 'the bundled bytes called placed under a section of other values', settings: POSTURE_SETTINGS, body: bundledBody, reasonPattern: DIFFERING_BODY_REASON },
  { state: STALE, wrongCode: 'another text called placed', body: composeChangedBody({ text: 'Other body\n' }), reasonPattern: DIFFERING_BODY_REASON },
  { state: STALE, wrongCode: 'fewer tools of the five called widened', body: composeChangedBody({ toolsText: 'tools: Read, Grep\n' }), reasonPattern: DIFFERING_BODY_REASON },
  { state: STALE, wrongCode: 'a frontmatter without a name called widened', body: '---\ntools: Write, Edit\n---\nOther body\n', reasonPattern: DIFFERING_BODY_REASON },
  { state: WIDENED, wrongCode: 'a shell let into the five', body: composeChangedBody({ toolsText: 'tools: Read, Grep, Glob, Write, Bash\n' }), reasonPattern: /Bash/u },
  { state: WIDENED, wrongCode: 'a tool outside the five that is no shell let in', body: composeChangedBody({ toolsText: 'tools: Read, Grep, Glob, Write, WebFetch\n' }), reasonPattern: /WebFetch/u },
  { state: WIDENED, wrongCode: 'an absent tools line taken for no tools', body: composeChangedBody({ toolsText: '' }), reasonPattern: /\bno `tools:`/u },
  { state: WIDENED, wrongCode: 'an empty tools line taken for no tools', body: composeChangedBody({ toolsText: 'tools:\n' }), reasonPattern: /tools: is empty/u },
  { state: WIDENED, wrongCode: 'the first of two tools lines taken alone', body: composeChangedBody({ toolsText: 'tools: Read\ntools: Grep\n' }), reasonPattern: /duplicate `tools:`/u },
  { state: WIDENED, wrongCode: 'a tools line of the text taken for one of the frontmatter', body: '---\nname: author\n---\ntools: Read\n', reasonPattern: /\bno `tools:`/u },
  { state: WIDENED, wrongCode: 'a zero-byte file called stale', body: EMPTY_FILE, reasonPattern: /\bno `tools:`/u },
].map(Object.freeze));

describe('the author survey (spec:carriers/S29)', () => {
  for (const { state, wrongCode, settings, bundledFile, prepare, reason = null, entry = AUTHOR_ENTRY } of exactRows) {
    it(`${state}, never ${wrongCode}`, (context) => {
      const root = makeProject(context, { vehicles: settings });
      prepare(root);
      const dependencies = { bundleDir: makeBundle(context, bundledFile) };
      assert.deepEqual(surveyAuthorVehicle(root, dependencies), { state, reason, rel: entry });
    });
  }

  for (const { state, wrongCode, settings, body, reasonPattern } of differingRows) {
    it(`${state}, never ${wrongCode}`, (context) => {
      const root = makeProject(context, { vehicles: settings });
      placeAuthor(root, body);
      const { reason, ...judgment } = surveyAuthorVehicle(root, { bundleDir: makeBundle(context) });
      assert.deepEqual(judgment, { state, rel: AUTHOR_ENTRY });
      assert.match(reason, reasonPattern);
      assert.doesNotMatch(reason, COMMAND_PATTERN);
    });
  }

  it('an unreadable placed file is unusable with the read error, never a throw', (context) => {
    const root = makeProject(context);
    placeBundledAuthor(root);
    const target = join(root, AUTHOR_ENTRY);
    const dependencies = { bundleDir: makeBundle(context), ...makeStopDependencies({ target, kind: UNREADABLE_KIND }) };
    assert.deepEqual(surveyAuthorVehicle(root, dependencies), {
      state: UNUSABLE, reason: `EACCES: permission denied, open '${target}'`, rel: AUTHOR_ENTRY,
    });
  });

  it('the exported entry is the path the survey judges, never another', () => assert.equal(AUTHOR_VEHICLE_REL, AUTHOR_ENTRY));
});
