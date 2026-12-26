import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SUCCESS_EXIT } from '../../../scripts/testing/process-text/index.mjs';

const COMMAND_NAME = 'sample-hook-writer';
const ROOT = '/projects/sample';
const APPLY_FLAG = '--apply';
const DIRECTORY_FLAG = '--cwd';
const REFUSED_EXIT = 1;
const USAGE_EXIT = 2;
const REPORT = 'sample hook report\n  - placed \u001b[31mfile';
const REPORT_WRITES = Object.freeze(['sample hook report\n', '  - placed \\u001b[31mfile\n']);
const STOP_MESSAGE = 'sample.mjs is a link\nrefusing to touch it';
const STOP_WRITES = Object.freeze(['sample.mjs is a link\\u000arefusing to touch it\n']);
const USAGE_WRITE = 'usage: sample-hook-writer [--apply] --cwd <root>\n';
const DIRECTORY_MISSING_WRITE = '--cwd needs a directory argument\n';
const DIRECTORY_REQUIRED_WRITE = '--cwd <root> is required\n';

const REPORT_ROWS = [
  { name: 'a dry run without --apply, which an apply by default would not be', commandArguments: [DIRECTORY_FLAG, ROOT], dryRun: true },
  { name: 'an apply whose flag follows the root, which a parser that ends at --cwd would lose', commandArguments: [DIRECTORY_FLAG, ROOT, APPLY_FLAG], dryRun: false },
];

const USAGE_ROWS = [
  {
    name: 'an unknown argument beside a good root, ignored or printed raw by wrong code',
    commandArguments: [DIRECTORY_FLAG, ROOT, '--unknown\u001b'],
    cause: 'unknown argument: --unknown\\u001b\n',
  },
  { name: 'no argument at all, the current folder taken by wrong code', commandArguments: [], cause: DIRECTORY_REQUIRED_WRITE },
  { name: '--cwd with no folder, reported as no --cwd by wrong code', commandArguments: [DIRECTORY_FLAG], cause: DIRECTORY_MISSING_WRITE },
  { name: '--cwd followed by a flag, the flag taken as the folder by wrong code', commandArguments: [DIRECTORY_FLAG, '-x'], cause: DIRECTORY_MISSING_WRITE },
  { name: 'an empty --cwd, the current folder taken by wrong code', commandArguments: [DIRECTORY_FLAG, ''], cause: DIRECTORY_MISSING_WRITE },
];

const answerReport = () => ({ report: REPORT });
const refuseWrite = () => {
  throw new Error(STOP_MESSAGE);
};

const runCommand = async (context, { commandArguments, answer }) => {
  const { runHookWriterCommand } = await import('./index.mjs');
  const write = context.mock.fn(answer);
  const stdout = [];
  const stderr = [];
  const exitCode = runHookWriterCommand({
    name: COMMAND_NAME,
    write,
    commandArguments,
    streams: {
      stdout: { write: (text) => stdout.push(text) },
      stderr: { write: (text) => stderr.push(text) },
    },
  });
  return { exitCode, stdout, stderr, requests: write.mock.calls.map((call) => call.arguments) };
};

describe('spec:hook-writer/S4 the one command body of the hook writers', () => {
  for (const { name, commandArguments, dryRun } of REPORT_ROWS) {
    it(`gives the writer the root and the mode and prints its report escaped: ${name}`, async (context) => {
      assert.deepEqual(await runCommand(context, { commandArguments, answer: answerReport }), {
        exitCode: SUCCESS_EXIT, stdout: [...REPORT_WRITES], stderr: [], requests: [[{ cwd: ROOT, dryRun }]],
      });
    });
  }

  it('prints a writer\'s stop as one escaped line on standard error, with no usage line', async (context) => {
    assert.deepEqual(await runCommand(context, { commandArguments: [APPLY_FLAG, DIRECTORY_FLAG, ROOT], answer: refuseWrite }), {
      exitCode: REFUSED_EXIT, stdout: [], stderr: [...STOP_WRITES], requests: [[{ cwd: ROOT, dryRun: false }]],
    });
  });

  for (const { name, commandArguments, cause } of USAGE_ROWS) {
    it(`refuses the usage under the given name and never calls the writer: ${name}`, async (context) => {
      assert.deepEqual(await runCommand(context, { commandArguments, answer: answerReport }), {
        exitCode: USAGE_EXIT, stdout: [], stderr: [cause, USAGE_WRITE], requests: [],
      });
    });
  }
});
