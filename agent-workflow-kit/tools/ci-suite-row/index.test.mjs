import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ARTIFACT_FLAG, CI_ROW_FLAGS, WORKFLOW, WORKFLOW_FLAG } from '../ci-suite/ci-suite-harness.test.mjs';

const WORKFLOW_WORDS = `${WORKFLOW_FLAG} ${WORKFLOW}`;
const ARTIFACT_WORDS = `${ARTIFACT_FLAG} lcov`;
const BARE_PATH = '/srv/agent-workflow-kit/tools/ci-suite/cli.mjs';
const ROW = `node ${BARE_PATH} ${CI_ROW_FLAGS}`;

const RECOGNISED = [
  {
    form: 'a quoted path with a space',
    catches: 'code that splits the text at every space',
    command: `node "/a b/agent-workflow-kit/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`,
  },
  { form: 'a bare path', catches: 'code that asks for the quotes', command: ROW },
  {
    form: 'a relative path of the three segments alone',
    catches: 'code that asks for a folder before tools',
    command: `node tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a kit in a folder of another name',
    catches: 'code that asks for the folder agent-workflow-kit',
    command: `node /srv/renamed/tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'an unknown flag beside the two',
    catches: 'code that takes the known flags alone, so a mistyped row reads as no row',
    command: `${ROW} --colour red`,
  },
  {
    form: 'the flags in the other order, several spaces and spaces around',
    catches: 'code that compares one fixed spelling',
    command: `  node   ${BARE_PATH}  ${ARTIFACT_WORDS}   ${WORKFLOW_WORDS}  `,
  },
  {
    form: 'a bare path of every sign a bare word may hold',
    catches: 'code with a shorter alphabet',
    command: `node /a@b%c+d=e:f,g.h/i_j-k9/tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a quoted value that holds a pipe',
    catches: 'code that looks for operators in the whole text',
    command: `node ${BARE_PATH} ${WORKFLOW_WORDS} ${ARTIFACT_FLAG} "lcov | linux"`,
  },
];

const refused = [
  { form: 'an assignment before node', catches: 'code that searches the text for the path', command: `AW=1 ${ROW}` },
  { form: 'a command before it', catches: 'code that reads the end of the text alone', command: `true && ${ROW}` },
  { form: 'a trailing || true', catches: 'code that reads the start of the text alone', command: `${ROW} || true` },
  { form: 'a pipe', catches: 'code that takes a pipe for an argument', command: `${ROW} | tee log` },
  { form: 'a redirect', catches: 'code that takes a redirect for an argument', command: `${ROW} > log` },
  { form: 'a line break', catches: 'code that takes any white space between words', command: `${ROW}\nnode other.mjs` },
  { form: 'a tab between words', catches: 'code that takes a tab for a plain space', command: `node\t${BARE_PATH} ${CI_ROW_FLAGS}` },
  { form: 'a second command glued to a value', catches: 'code that looks for an operator standing alone', command: `${ROW};true` },
  {
    form: 'a quoted path that holds $HOME',
    catches: 'code that takes any byte between quotes',
    command: `node "$HOME/kit/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a quoted path that holds a backtick',
    catches: 'code that refuses the dollar sign alone',
    command: `node "/\`id\`/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a quoted path that holds a backslash',
    catches: 'code that forgets the escape sign',
    command: `node "/a\\b/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a quoted path that holds a line break',
    catches: 'code that looks for line breaks between words alone',
    command: `node "/a\nb/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a quoted path that holds U+2028',
    catches: 'code that knows the ASCII line breaks alone',
    command: `node "/a\u2028b/tools/ci-suite/cli.mjs" ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a path in single quotes',
    catches: 'code that takes either sign for the quotes',
    command: `node '${BARE_PATH}' ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a quoted argument that holds $NAME',
    catches: 'code that looks for the sign in the path alone',
    command: `node ${BARE_PATH} ${WORKFLOW_WORDS} ${ARTIFACT_FLAG} "$NAME"`,
  },
  {
    form: 'a path quoted in part',
    catches: 'code that drops the quotes before it reads a word',
    command: `node "/a b"/tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a bare path that opens with a tilde',
    catches: 'code that refuses a list of operators alone',
    command: `node ~/kit/tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'a bare path with a letter outside ASCII',
    catches: 'code that takes the letters of every alphabet',
    command: `node /caf\u00e9/tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  { form: 'node --inspect before the path', catches: 'code that skips the options of Node', command: `node --inspect ${BARE_PATH} ${CI_ROW_FLAGS}` },
  {
    form: 'an option of Node that ends in the path',
    catches: 'code that reads the last three segments alone',
    command: `node --require=${BARE_PATH} ${CI_ROW_FLAGS}`,
  },
  {
    form: 'the same option in quotes',
    catches: 'code that looks for the dash before it takes the quotes off',
    command: `node "--require=${BARE_PATH}" ${CI_ROW_FLAGS}`,
  },
  { form: 'another program over the path', catches: 'code that never reads the first word', command: `deno ${BARE_PATH} ${CI_ROW_FLAGS}` },
  { form: 'neither flag', catches: 'code that reads the path alone', command: `node ${BARE_PATH}` },
  { form: '--workflow alone', catches: 'code that asks for --workflow alone', command: `node ${BARE_PATH} ${WORKFLOW_WORDS}` },
  { form: '--artifact alone', catches: 'code that asks for --artifact alone', command: `node ${BARE_PATH} ${ARTIFACT_WORDS}` },
  {
    form: 'two longer flags that open with the two names',
    catches: 'code that searches the text for the flags',
    command: `node ${BARE_PATH} ${WORKFLOW_FLAG}-file ${WORKFLOW} ${ARTIFACT_FLAG}-name lcov`,
  },
  {
    form: "a project's own scripts/ci-suite/cli.mjs",
    catches: 'code that reads the last two segments',
    command: `node scripts/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'my-tools/ci-suite/cli.mjs',
    catches: 'code that compares the end of the path as text',
    command: `node my-tools/ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'my-ci-suite/cli.mjs',
    catches: 'code that compares the end of the folder name',
    command: `node /srv/kit/tools/my-ci-suite/cli.mjs ${CI_ROW_FLAGS}`,
  },
  {
    form: 'ci-suite/cli.mjs.bak',
    catches: 'code that compares the start of the file name',
    command: `node ${BARE_PATH}.bak ${CI_ROW_FLAGS}`,
  },
  {
    form: 'other/cli.mjs',
    catches: 'code that reads the file name alone',
    command: `node /srv/kit/tools/other/cli.mjs ${CI_ROW_FLAGS}`,
  },
  { form: 'undefined', catches: 'code that throws on a gate with no command', command: undefined },
  { form: 'a list that holds the row', catches: 'code that turns any value into text', command: [ROW] },
];

const rows = [
  ...RECOGNISED.map((row) => ({ ...row, expected: true })),
  ...refused.map((row) => ({ ...row, expected: false })),
];

// spec:ci-suite/S1
describe('isCiSuiteCommand reads the text of one gate command', () => {
  for (const { form, catches, command, expected } of rows) {
    it(`answers ${expected} for ${form}, against ${catches}`, async () => {
      const { isCiSuiteCommand } = await import('./index.mjs');
      assert.equal(isCiSuiteCommand(command), expected);
    });
  }
});
