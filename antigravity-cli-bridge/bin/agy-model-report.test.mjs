import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_MODEL, FED_CAP, OFFERED_MODEL, REMOVE_SANDBOX, REVIEW_ARGUMENTS, escapeCharacter, escapeSingleQuotes, farmFor, makeSandbox, run, seedFedChangeSet,
} from './agy-review-harness.test.mjs';

const wrapperFolder = dirname(fileURLToPath(import.meta.url));
const AGY_RUN = 'agy.sh';
const AGY_REVIEW = 'agy-review.sh';
const AGY_CATALOG = 'agy-catalog.sh';
const PLACED_FOLDER = 'placed';
const SCRIPT_FOLDER = 'bin';
const LAUNCHER = 'launcher.sh';
const LINE_END = '\n';
const DIRECT_ARGUMENTS = ['a probe prompt'];

const REPORT_OPENING = 'agent model report: ';
const BANNER_OPENING = 'review posture: ';
const CLI_STARTED = 'FAKE_AGY_STARTED';
const ANSWER = '### Verdict\nSHIP';
const PRINTED_ANSWER = `${ANSWER}\n`;
const PRINTED_BYTES = 200;
const RUN_NAME = 'agy-run';
const REVIEW_NAME = 'agy-review';
const NO_MODEL_REQUEST = "no --model flag given (agy's own settings decide)";
const formatReport = (wrapperName, request) => `${REPORT_OPENING}${wrapperName}, ${request}; the CLI reports no model it runs on`;
const formatModelReport = (wrapperName, shownModel) => formatReport(wrapperName, `asked for ${shownModel}`);
// A run on a catalog file that defines no report function stops here, so no row passes with nothing to print or remove.
const REQUIRE_REPORT_FUNCTION = 'declare -F report_agy_model >/dev/null || exit 70\n';
const REMOVE_REPORT_FUNCTION = 'unset -f report_agy_model\n';

const TWO_BYTE_LETTER_CODE = 0x44e;
const twoByteLetter = String.fromCharCode(TWO_BYTE_LETTER_CODE);
const BACKSLASH_MODEL = 'x\\ny\\c';
const longModel = `${twoByteLetter}${'a'.repeat(PRINTED_BYTES - 1)}`;
const fullLengthModel = `${escapeCharacter} ~${'a'.repeat(PRINTED_BYTES - 3)}`;
const UNCHECKED_MODEL_ENVIRONMENT = { AGY_FAKE_MODELS: '', LC_ALL: 'C.UTF-8' };

const makeFixture = (context) => {
  const fixture = makeSandbox();
  context.after(() => rmSync(fixture.home, REMOVE_SANDBOX));
  return fixture;
};

const readReportLines = (lines) => lines.filter((line) => line.startsWith(REPORT_OPENING));

const placeBridge = (fixture, catalogEnding) => {
  const placedBridge = join(fixture.home, PLACED_FOLDER);
  cpSync(join(wrapperFolder, '..'), placedBridge, { recursive: true });
  appendFileSync(join(placedBridge, SCRIPT_FOLDER, AGY_CATALOG), `${REQUIRE_REPORT_FUNCTION}${catalogEnding}`);
  return join(placedBridge, SCRIPT_FOLDER);
};

const assertRunsUnreported = async (fixture, { wrapper, wrapperArguments, redirection = '', catalogEnding = '' }) => {
  const launcher = join(fixture.home, LAUNCHER);
  writeFileSync(launcher, `${redirection}\nexec bash '${escapeSingleQuotes(join(placeBridge(fixture, catalogEnding), wrapper))}' "$@"\n`);
  const { status, stdout } = await run(fixture, { args: wrapperArguments, wrapper: launcher, env: { AGY_FAKE_OUTPUT: ANSWER } });
  assert.deepEqual({ status, stdout }, { status: 0, stdout: PRINTED_ANSWER });
};

describe('a direct agy-run prints its one report line directly before the CLI starts, or starts it without the line, spec:bridge-model-report/S8', () => {
  const directRuns = [
    {
      name: 'capped: no line, one after the CLI, or one that names the built-in default',
      environment: { AGY_MODEL: OFFERED_MODEL },
      expected: formatModelReport(RUN_NAME, OFFERED_MODEL),
    },
    {
      name: 'uncapped: a line printed only where a timeout binary starts the CLI',
      environment: { AGY_MODEL: OFFERED_MODEL },
      missingBinaries: ['timeout', 'gtimeout'],
      expected: formatModelReport(RUN_NAME, OFFERED_MODEL),
    },
    {
      name: 'an explicitly empty AGY_MODEL: a line that asks for an empty model or for the default',
      environment: { AGY_MODEL: '' },
      expected: formatReport(RUN_NAME, NO_MODEL_REQUEST),
    },
    {
      name: 'a model of 201 bytes and 200 characters: a cut or a question mark counted per character',
      environment: { ...UNCHECKED_MODEL_ENVIRONMENT, AGY_MODEL: longModel },
      expected: formatModelReport(RUN_NAME, `??${'a'.repeat(PRINTED_BYTES - 2)}...`),
    },
    {
      name: 'a model of 200 bytes: one cut at the limit, a raw control byte, or a printable edge replaced',
      environment: { ...UNCHECKED_MODEL_ENVIRONMENT, AGY_MODEL: fullLengthModel },
      expected: formatModelReport(RUN_NAME, `? ~${'a'.repeat(PRINTED_BYTES - 3)}`),
    },
    {
      name: 'a model with backslashes where bash expands them in echo: a line broken in two or cut short',
      environment: { ...UNCHECKED_MODEL_ENVIRONMENT, BASHOPTS: 'xpg_echo', AGY_MODEL: BACKSLASH_MODEL },
      expected: formatModelReport(RUN_NAME, BACKSLASH_MODEL),
    },
  ];
  for (const { name, environment, missingBinaries = [], expected } of directRuns) {
    it(name, async (context) => {
      const fixture = makeFixture(context);
      const { status, stdout, stderr } = await run(fixture, {
        args: DIRECT_ARGUMENTS,
        wrapper: join(wrapperFolder, AGY_RUN),
        env: {
          PATH: `${fixture.bin}:${farmFor(['agy', 'agy-run', ...missingBinaries])}`,
          AGY_FAKE_OUTPUT: ANSWER,
          AGY_FAKE_STDERR: CLI_STARTED,
          ...environment,
        },
      });
      const lines = stderr.split(LINE_END);
      assert.deepEqual(
        { status, stdout, reportLines: readReportLines(lines), lineBeforeCli: lines[lines.indexOf(CLI_STARTED) - 1] },
        { status: 0, stdout: PRINTED_ANSWER, reportLines: [expected], lineBeforeCli: expected },
      );
    });
  }

  const unreportedRuns = [
    { name: 'a closed standard error: a failed print ends the run', redirection: 'exec 2>&-' },
    { name: 'a standard error whose reader has gone: the broken pipe ends the shell', redirection: 'exec 2> >(:)\nwait "$!"' },
    { name: 'no report function: an unknown command ends the run', catalogEnding: REMOVE_REPORT_FUNCTION },
  ];
  for (const { name, ...obstacle } of unreportedRuns) {
    it(name, async (context) => {
      await assertRunsUnreported(makeFixture(context), { wrapper: AGY_RUN, wrapperArguments: DIRECT_ARGUMENTS, ...obstacle });
    });
  }
});

describe('an agy-review prints one report line, its own, right after the posture banner, or completes without it, spec:bridge-model-report/S9', () => {
  const reviews = [
    {
      name: 'inline with an explicitly empty AGY_MODEL: no line, a second one from the agy-run child, or one that asks for a model',
      environment: { AGY_MODEL: '', AGY_PROBE: '1' },
      isFed: false,
      expected: formatReport(REVIEW_NAME, NO_MODEL_REQUEST),
    },
    {
      name: 'an ordinary review fed over several turns: a line per turn, or one printed for a probe alone',
      environment: { AGY_MAX_PROMPT_BYTES: String(FED_CAP) },
      isFed: true,
      expected: formatModelReport(REVIEW_NAME, DEFAULT_MODEL),
    },
  ];
  for (const { name, environment, isFed, expected } of reviews) {
    it(name, async (context) => {
      const fixture = makeFixture(context);
      if (isFed) seedFedChangeSet(fixture);
      const { status, turns, stderr } = await run(fixture, { args: REVIEW_ARGUMENTS, env: environment });
      const lines = stderr.split(LINE_END);
      const lineAfterBanner = lines.find((line, index) => lines[index - 1]?.startsWith(BANNER_OPENING));
      assert.deepEqual(
        { status, isFed: turns > 1, reportLines: readReportLines(lines), lineAfterBanner },
        { status: 0, isFed, reportLines: [expected], lineAfterBanner: expected },
      );
    });
  }

  it('no report function: an unknown command ends the review', async (context) => {
    await assertRunsUnreported(makeFixture(context), {
      wrapper: AGY_REVIEW,
      wrapperArguments: REVIEW_ARGUMENTS,
      catalogEnding: REMOVE_REPORT_FUNCTION,
    });
  });
});
