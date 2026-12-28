import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFixtureText } from '../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { findNonAsciiLetters, judgeMessages, judgeTree, main as runCheck } from './check-ascii-letters.mjs';
import { EMPTY_TEXT, LINE_FEED, SUCCESS_EXIT, TEXT_ENCODING } from './testing/process-text/index.mjs';
import {
  GIT_ADD_ARGUMENTS, GIT_COMMIT_COMMAND, GIT_HEAD, GIT_QUIET_MESSAGE_OPTION, GIT_REVISION_COMMAND,
  copyRepositoryTemplate, gitIdentityOptions, initializeRepository, makeEnvironment, makeRepositoryTemplate,
  makeTemporaryDirectory, runGit,
} from './testing/repository-builders/index.mjs';

const FINDING_EXIT = 1;
const USAGE_EXIT = 2;
const emptyBytes = Buffer.alloc(0);

const ROOT_FLAG = '--cwd';
const EMPTY_COMMIT_OPTION = '--allow-empty';
const SHORT_REVISION_OPTION = '--short=12';
const GIT_FAILURE = 'git is gone';

const PLAIN_FILE = 'a.mjs';
const PLAIN_TEXT = 'const x = 1;\n';
const PLAIN_FILES = Object.freeze([Object.freeze({ relativePath: PLAIN_FILE, text: PLAIN_TEXT })]);
const OTHER_FILE = 'gone.mjs';
const BINARY_FILE = 'blob.bin';
const LINK_NAME = 'link';
const REPOSITORY_FOLDER = 'repository';
const TEMPLATE_FOLDER = 'template';

const CYRILLIC_TE_LINE = "const bad = '\u0442';";
const CYRILLIC_TE_TEXT = CYRILLIC_TE_LINE + LINE_FEED;
const CYRILLIC_WORD_LINE = "const bad = '\u0447\u0438\u0441\u0442\u043e';";
const CYRILLIC_WORD_TEXT = CYRILLIC_WORD_LINE + LINE_FEED;
const NINE_LETTERS_TEXT = "const bad = '\u043c\u043d\u043e\u0433\u043e\u0431\u0430\u0439\u0442';\n";
const CYRILLIC_MESSAGE = 'feat: \u0433\u043e';
const CYRILLIC_MESSAGE_HITS = Object.freeze([
  Object.freeze({ line: 1, column: 7, char: '\u0433', codepoint: 'U+0433', excerpt: CYRILLIC_MESSAGE }),
  Object.freeze({ line: 1, column: 8, char: '\u043e', codepoint: 'U+043E', excerpt: CYRILLIC_MESSAGE }),
]);
const LATIN_NAME = 'h\u00e9llo.mjs';
const MISSING_TARGET = '\u00e9-missing-target.txt';
const latinBytes = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0a]);
const latinTarget = Buffer.from([0x63, 0xe9]);
const binaryBytes = Buffer.from([0x00, 0xff, 0xfe, 0x42]);
const CYRILLIC_TE_HIT = Object.freeze({ line: 1, column: 14, char: '\u0442', codepoint: 'U+0442', excerpt: CYRILLIC_TE_LINE });

const COMMITS_WITH_THE_MESSAGE = 2;
const LETTER_PLACE = Object.freeze({ line: 2, column: 3 });
const LETTER_CASES = Object.freeze([
  Object.freeze({ title: 'a cyrillic letter', letter: '\u0442', codepoint: 'U+0442' }),
  Object.freeze({ title: 'a latin letter with an accent, not cyrillic alone', letter: '\u00e9', codepoint: 'U+00E9' }),
  Object.freeze({ title: 'a cjk letter', letter: '\u4e2d', codepoint: 'U+4E2D' }),
  Object.freeze({ title: 'the modifier letter apostrophe', letter: '\u02bc', codepoint: 'U+02BC' }),
  Object.freeze({ title: 'a letter outside the basic plane once, not as two halves', letter: '\u{1d400}', codepoint: 'U+1D400' }),
]);
const LEGAL_TEXT_CASES = Object.freeze([
  Object.freeze({ title: 'an em dash', text: 'a \u2014 b' }),
  Object.freeze({ title: 'a guillemet', text: 'a \u00ab b' }),
  Object.freeze({ title: 'a curly apostrophe', text: 'a \u2019 b' }),
  Object.freeze({ title: 'an arrow', text: 'a \u2192 b' }),
  Object.freeze({ title: 'a less-or-equal sign', text: 'a \u2264 b' }),
  Object.freeze({ title: 'a bullet', text: 'a \u2022 b' }),
  Object.freeze({ title: 'an emoji', text: 'a \u{1f9ed} b' }),
  Object.freeze({ title: 'a combining accent', text: 'a \u0301 b' }),
  Object.freeze({ title: 'the numero sign', text: 'a \u2116 b' }),
  Object.freeze({ title: 'a letter written as an escape', text: "const nonce = '\\u00e91';" }),
]);

const addFile = (root, file) => {
  writeFixtureText(root, file);
  runGit(root, GIT_ADD_ARGUMENTS);
};
const addLink = (root, target) => {
  symlinkSync(target, join(root, LINK_NAME));
  runGit(root, GIT_ADD_ARGUMENTS);
};
const commitMessage = (root, message) => {
  runGit(root, [...gitIdentityOptions, GIT_COMMIT_COMMAND, EMPTY_COMMIT_OPTION, GIT_QUIET_MESSAGE_OPTION, message]);
};

const treeCases = [
  {
    title: 'passes a clean tree and counts every path',
    change: (root) => addFile(root, { relativePath: 'README.md', text: '# Title\n' }),
    expected: { paths: 2, judged: 2, skippedBinary: [], findings: [] },
  },
  {
    title: 'names each letter of a tracked file by line and column, not the first one alone',
    change: (root) => addFile(root, { relativePath: PLAIN_FILE, text: PLAIN_TEXT + CYRILLIC_WORD_TEXT }),
    expected: {
      paths: 1,
      judged: 1,
      skippedBinary: [],
      findings: [{
        path: PLAIN_FILE,
        surface: 'content',
        hits: [
          { line: 2, column: 14, char: '\u0447', codepoint: 'U+0447', excerpt: CYRILLIC_WORD_LINE },
          { line: 2, column: 15, char: '\u0438', codepoint: 'U+0438', excerpt: CYRILLIC_WORD_LINE },
          { line: 2, column: 16, char: '\u0441', codepoint: 'U+0441', excerpt: CYRILLIC_WORD_LINE },
          { line: 2, column: 17, char: '\u0442', codepoint: 'U+0442', excerpt: CYRILLIC_WORD_LINE },
          { line: 2, column: 18, char: '\u043e', codepoint: 'U+043E', excerpt: CYRILLIC_WORD_LINE },
        ],
      }],
    },
  },
  {
    title: 'leaves an untracked file alone, since it does not ship',
    change: (root) => writeFixtureText(root, { relativePath: 'scratch.md', text: CYRILLIC_TE_TEXT }),
    expected: { paths: 1, judged: 1, skippedBinary: [], findings: [] },
  },
  {
    title: 'judges the name of a tracked file, not its content alone',
    change: (root) => addFile(root, { relativePath: LATIN_NAME, text: PLAIN_TEXT }),
    expected: {
      paths: 2,
      judged: 2,
      skippedBinary: [],
      findings: [{
        path: LATIN_NAME,
        surface: 'name',
        hits: [{ line: 1, column: 2, char: '\u00e9', codepoint: 'U+00E9', excerpt: LATIN_NAME }],
      }],
    },
  },
  {
    title: 'judges the target of a dangling symbolic link instead of following it',
    change: (root) => addLink(root, MISSING_TARGET),
    expected: {
      paths: 2,
      judged: 2,
      skippedBinary: [],
      findings: [{
        path: LINK_NAME,
        surface: 'symlink target',
        hits: [{ line: 1, column: 1, char: '\u00e9', codepoint: 'U+00E9', excerpt: MISSING_TARGET }],
      }],
    },
  },
  {
    title: 'passes a symbolic link with a plain target',
    change: (root) => addLink(root, PLAIN_FILE),
    expected: { paths: 2, judged: 2, skippedBinary: [], findings: [] },
  },
  {
    title: 'names a binary it skips instead of counting it as judged',
    change: (root) => addFile(root, { relativePath: BINARY_FILE, text: binaryBytes }),
    expected: { paths: 2, judged: 1, skippedBinary: [BINARY_FILE], findings: [] },
  },
  {
    title: 'judges a tracked file the work tree no longer holds',
    change: (root) => {
      addFile(root, { relativePath: OTHER_FILE, text: CYRILLIC_TE_TEXT });
      rmSync(join(root, OTHER_FILE));
    },
    expected: {
      paths: 2,
      judged: 2,
      skippedBinary: [],
      findings: [{ path: OTHER_FILE, surface: 'content', hits: [CYRILLIC_TE_HIT] }],
    },
  },
  {
    title: 'judges the staged text, not the clean one of the work tree',
    change: (root) => {
      addFile(root, { relativePath: PLAIN_FILE, text: CYRILLIC_TE_TEXT });
      writeFixtureText(root, { relativePath: PLAIN_FILE, text: PLAIN_TEXT });
    },
    expected: {
      paths: 1,
      judged: 1,
      skippedBinary: [],
      findings: [{ path: PLAIN_FILE, surface: 'content', hits: [CYRILLIC_TE_HIT] }],
    },
  },
];

const undecodableCases = [
  {
    title: 'a text file in another encoding, which holds no NUL and is no binary',
    change: (root) => addFile(root, { relativePath: 'latin1.txt', text: latinBytes }),
    message: /latin1\.txt: carries no NUL byte but is not valid UTF-8/u,
  },
  {
    title: 'a symbolic link target in another encoding instead of reading it with loss',
    change: (root) => addLink(root, latinTarget),
    message: /link: carries no NUL byte but is not valid UTF-8/u,
  },
];

const FILE_MODE = '100644';
const SUBMODULE_MODE = '160000';
const SUBMODULE_PATH = 'vendor/s\u00fcb';
const SUBMODULE_ANSWER = Object.freeze({
  paths: 1,
  judged: 0,
  skippedBinary: Object.freeze([]),
  findings: Object.freeze([Object.freeze({
    path: SUBMODULE_PATH,
    surface: 'name',
    hits: Object.freeze([Object.freeze({ line: 1, column: 9, char: '\u00fc', codepoint: 'U+00FC', excerpt: SUBMODULE_PATH })]),
  })]),
});
const objectId = 'b'.repeat(40);
const latinMessage = Buffer.concat([Buffer.from(`${objectId}\0feat: `), latinTarget, Buffer.from('\0')]);
const failOnSpawn = () => assert.fail('no child is needed');
const buildEntry = ({ path, mode = FILE_MODE, stage = 0 }) => ({ mode, sha: objectId, stage, path: Buffer.from(path) });
const listPlainFile = () => [buildEntry({ path: PLAIN_FILE })];
const indexRefusalCases = [
  {
    title: 'a tracked name that is not valid UTF-8, naming its bytes',
    enumerate: () => [buildEntry({ path: [0xff, 0x2e, 0x6d, 0x6a, 0x73] })],
    spawn: failOnSpawn,
    refusal: { exitCode: FINDING_EXIT, message: /not valid UTF-8 \(bytes ff2e6d6a73\)/u },
  },
  {
    title: 'a git that does not start, as a usage error and not as a finding',
    enumerate: listPlainFile,
    spawn: () => ({ error: new Error(GIT_FAILURE), stdout: emptyBytes, stderr: emptyBytes }),
    refusal: { exitCode: USAGE_EXIT, message: /the index blobs could not be read \(git is gone\)/u },
  },
  {
    title: 'a blob git says nothing about instead of leaving its file out',
    enumerate: listPlainFile,
    spawn: () => ({ status: SUCCESS_EXIT, stdout: emptyBytes, stderr: emptyBytes }),
    refusal: { exitCode: FINDING_EXIT, message: /a\.mjs: the index names blob b{40} but git returned nothing/u },
  },
  {
    title: 'a blob git reports as missing instead of leaving its file out',
    enumerate: listPlainFile,
    spawn: () => ({ status: SUCCESS_EXIT, stdout: Buffer.from(`${objectId} missing\n`), stderr: emptyBytes }),
    refusal: { exitCode: FINDING_EXIT, message: /the index names an object git cannot read/u },
  },
  {
    title: 'an index with a conflict, which has two texts for one path',
    enumerate: () => [buildEntry({ path: PLAIN_FILE, stage: 2 }), buildEntry({ path: PLAIN_FILE, stage: 3 })],
    spawn: failOnSpawn,
    refusal: { exitCode: FINDING_EXIT, message: /UNMERGED/u },
  },
  {
    title: 'a tree with no tracked file instead of passing it',
    enumerate: () => [],
    spawn: failOnSpawn,
    refusal: { exitCode: FINDING_EXIT, message: /empty tree is a broken invocation/u },
  },
];

const commandCases = [
  {
    title: 'passes a clean repository and says what it judged',
    argumentsList: ['--check'],
    change: () => undefined,
    exitCode: SUCCESS_EXIT,
    patterns: [
      /PASS \u2014 1 tracked path\(s\) and 1 commit message\(s\)/u,
      /names, index contents and symlink targets all judged/u,
    ],
  },
  {
    title: 'says how many findings of a file it did not list',
    argumentsList: [],
    change: (root) => addFile(root, { relativePath: PLAIN_FILE, text: NINE_LETTERS_TEXT }),
    exitCode: FINDING_EXIT,
    patterns: [/a\.mjs: \+4 more not listed/u],
  },
  {
    title: 'names a binary it skipped, not only their count',
    argumentsList: [],
    change: (root) => addFile(root, { relativePath: BINARY_FILE, text: binaryBytes }),
    exitCode: SUCCESS_EXIT,
    patterns: [/1 binary skipped by kind/u, /blob\.bin/u],
  },
  {
    title: 'fails on a commit message alone',
    argumentsList: [],
    change: (root) => commitMessage(root, CYRILLIC_MESSAGE),
    exitCode: FINDING_EXIT,
    patterns: [/message line 1 \u2014 U\+0433/u],
  },
  {
    title: 'leaves the commit messages alone under --no-messages',
    argumentsList: ['--no-messages'],
    change: (root) => commitMessage(root, CYRILLIC_MESSAGE),
    exitCode: SUCCESS_EXIT,
    patterns: [/0 commit message\(s\)/u],
  },
];
const entryCases = [
  {
    title: 'exits 1 on a finding under the root --cwd names, its place and the way out on standard output, where a dropped exit code or a lost root passes',
    composeArguments: (root) => [ROOT_FLAG, root],
    exitCode: FINDING_EXIT,
    patterns: [/a\.mjs \(content\):1:14 \u2014 U\+0442/u, /\\uXXXX escape/u],
  },
  {
    title: 'prints the usage and exits 0 under --help, where a run that judges prints its verdict',
    composeArguments: () => ['--help'],
    exitCode: SUCCESS_EXIT,
    patterns: [/--no-messages judges the tracked files only/u],
  },
  {
    title: 'exits 2 on an unknown argument, where one passed over judges the current folder and passes',
    composeArguments: () => ['--strict'],
    exitCode: USAGE_EXIT,
    patterns: [/unrecognised argument --strict/u, /Usage:/u],
  },
];

const checkoutRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const DOCUMENTS_FOLDER = 'docs/ai';
const GATES_FILE = 'docs/ai/gates.json';
const GATES_ABSENT = 'docs/ai is machine-local and absent from this checkout';
const CHECK_SCRIPT = 'check-ascii-letters.mjs';
const CHECK_COMMAND = 'node scripts/check-ascii-letters.mjs --check';

const readCheck = (argumentsList, dependencies = {}) => {
  const lines = [];
  const exitCode = runCheck(argumentsList, { log: (line) => lines.push(line), ...dependencies });
  return { exitCode, text: lines.join(LINE_FEED) };
};
const assertAnswer = (answer, { exitCode, patterns }) => {
  assert.equal(answer.exitCode, exitCode, answer.text);
  for (const pattern of patterns) assert.match(answer.text, pattern);
};

const templateParent = makeTemporaryDirectory({ after });
const template = makeRepositoryTemplate({
  directory: join(templateParent, TEMPLATE_FOLDER),
  runner: (argumentsList) => runGit(templateParent, [...gitIdentityOptions, ...argumentsList]),
  files: PLAIN_FILES,
});
const copyPlainRepository = (context) => {
  const parent = makeTemporaryDirectory(context);
  const directory = join(parent, REPOSITORY_FOLDER);
  return copyRepositoryTemplate({ template, directory, runner: (argumentsList) => runGit(parent, argumentsList) });
};

describe('a finding is a letter outside ASCII, never one alphabet', () => {
  for (const { title, letter, codepoint } of LETTER_CASES) {
    it(`finds ${title}`, () => {
      assert.deepEqual(findNonAsciiLetters(`ok\nab${letter}cd\n`),
        [{ ...LETTER_PLACE, char: letter, codepoint, excerpt: `ab${letter}cd` }]);
    });
  }

  for (const { title, text } of LEGAL_TEXT_CASES) {
    it(`passes ${title}, which is no letter outside ASCII`, () => assert.deepEqual(findNonAsciiLetters(text), []));
  }
});

describe('the tracked tree is judged from the index', () => {
  for (const { title, change, expected } of treeCases) {
    it(title, (context) => {
      const root = copyPlainRepository(context);
      change(root);
      assert.deepEqual(judgeTree(root), expected);
    });
  }

  for (const { title, change, message } of undecodableCases) {
    it(`refuses ${title}`, (context) => {
      const root = copyPlainRepository(context);
      change(root);
      assert.throws(() => judgeTree(root), { exitCode: FINDING_EXIT, message });
    });
  }

  it('judges the name of a submodule alone and never asks for its blob', () => {
    const enumerate = () => [buildEntry({ path: SUBMODULE_PATH, mode: SUBMODULE_MODE })];
    assert.deepEqual(judgeTree(templateParent, { enumerate, spawn: failOnSpawn }), SUBMODULE_ANSWER);
  });

  for (const { title, enumerate, spawn, refusal } of indexRefusalCases) {
    it(`refuses ${title}`, () => assert.throws(() => judgeTree(templateParent, { enumerate, spawn }), refusal));
  }
});

describe('the commit messages are judged with the tree', () => {
  it('names the commit and the place of a letter and counts every commit', (context) => {
    const root = copyPlainRepository(context);
    commitMessage(root, CYRILLIC_MESSAGE);
    assert.deepEqual(judgeMessages(root), {
      commits: COMMITS_WITH_THE_MESSAGE,
      findings: [{
        sha: runGit(root, [GIT_REVISION_COMMAND, SHORT_REVISION_OPTION, GIT_HEAD]).trim(),
        hits: CYRILLIC_MESSAGE_HITS,
      }],
    });
  });

  it('passes a plain message and counts it', () => {
    assert.deepEqual(judgeMessages(template), { commits: 1, findings: [] });
  });

  // git commit rewrites such a message as UTF-8, so only an injected answer holds one.
  it('refuses a message in another encoding instead of reading it with loss', () => {
    const spawn = () => ({ status: SUCCESS_EXIT, stdout: latinMessage, stderr: emptyBytes });
    assert.throws(() => judgeMessages(templateParent, { spawn }), { exitCode: FINDING_EXIT, message: /not valid UTF-8/u });
  });

  it('passes a repository with no commit yet', (context) => {
    const root = makeTemporaryDirectory(context);
    initializeRepository(root);
    assert.deepEqual(judgeMessages(root), { commits: 0, findings: [] });
  });
});

describe('the command answers by its exit code and its text', () => {
  for (const { title, argumentsList, change, ...answer } of commandCases) {
    it(title, (context) => {
      const root = copyPlainRepository(context);
      change(root);
      assertAnswer(readCheck([...argumentsList, ROOT_FLAG, root]), answer);
    });
  }

  for (const { title, composeArguments, ...answer } of entryCases) {
    it(`the entry ${title}`, (context) => {
      const root = copyPlainRepository(context);
      addFile(root, { relativePath: PLAIN_FILE, text: CYRILLIC_TE_TEXT });
      const { status, stdout, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, CHECK_SCRIPT), ...composeArguments(root)],
        { cwd: template, env: makeEnvironment(template), encoding: TEXT_ENCODING });
      assert.equal(stderr, EMPTY_TEXT);
      assertAnswer({ exitCode: status, text: stdout }, answer);
    });
  }

  it('--cwd with no directory is a usage error, not a run in the current one', () => {
    assertAnswer(readCheck([ROOT_FLAG]), { exitCode: USAGE_EXIT, patterns: [/--cwd needs a directory/u] });
  });

  it('an index that cannot be listed is a usage error, not a pass', () => {
    const enumerate = () => { throw new Error(GIT_FAILURE); };
    assertAnswer(readCheck([ROOT_FLAG, templateParent], { enumerate }),
      { exitCode: USAGE_EXIT, patterns: [/REFUSED/u, /git is gone/u] });
  });
});

describe('the gates of this repository', () => {
  it('declare this check wherever docs/ai stands, a folder without its gates included', (context) => {
    if (!existsSync(join(checkoutRoot, DOCUMENTS_FOLDER))) {
      context.skip(GATES_ABSENT);
      return;
    }
    const { gates } = JSON.parse(readFileSync(join(checkoutRoot, GATES_FILE), TEXT_ENCODING));
    assert.deepEqual(gates.map((gate) => gate.cmd).filter((command) => command.includes(CHECK_SCRIPT)), [CHECK_COMMAND]);
  });
});
