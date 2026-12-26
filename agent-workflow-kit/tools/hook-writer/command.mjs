// hook-writer/command.mjs — docs/ai/specs/kit/hook-writer.md

import { escapeForDisplay } from '../repo-lex.mjs';

const EXIT_DONE = 0;
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
const APPLY_FLAG = '--apply';
const ROOT_FLAG = '--cwd';
const FLAG_PREFIX = '-';
const LINE_FEED = '\n';
const REQUEST_ACCEPTED = 'accepted';
const REQUEST_REFUSED = 'refused';
const ROOT_REQUIRED = `${ROOT_FLAG} <root> is required`;
const ROOT_NEEDS_DIRECTORY = `${ROOT_FLAG} needs a directory argument`;
const DRY_RUN_REQUEST = Object.freeze({ dryRun: true });

const refuseUsage = (cause) => ({ kind: REQUEST_REFUSED, cause });

const parseRequest = (commandArguments, request = DRY_RUN_REQUEST) => {
  if (commandArguments.length === 0) {
    return request.cwd === undefined ? refuseUsage(ROOT_REQUIRED) : { kind: REQUEST_ACCEPTED, request };
  }
  const [argument, ...followingArguments] = commandArguments;
  if (argument === APPLY_FLAG) return parseRequest(followingArguments, { ...request, dryRun: false });
  if (argument !== ROOT_FLAG) return refuseUsage(`unknown argument: ${argument}`);
  const [root, ...remainingArguments] = followingArguments;
  if (!root || root.startsWith(FLAG_PREFIX)) return refuseUsage(ROOT_NEEDS_DIRECTORY);
  return parseRequest(remainingArguments, { ...request, cwd: root });
};

const printLines = (stream, lines) => {
  for (const line of lines) stream.write(`${escapeForDisplay(line)}${LINE_FEED}`);
};

export const runHookWriterCommand = ({ name, write, commandArguments, streams }) => {
  const parsedRequest = parseRequest(commandArguments);
  if (parsedRequest.kind === REQUEST_REFUSED) {
    printLines(streams.stderr, [parsedRequest.cause, `usage: ${name} [${APPLY_FLAG}] ${ROOT_FLAG} <root>`]);
    return EXIT_USAGE;
  }
  try {
    const { report } = write(parsedRequest.request);
    printLines(streams.stdout, report.split(LINE_FEED));
    return EXIT_DONE;
  } catch (error) {
    printLines(streams.stderr, [error.message]);
    return EXIT_REFUSED;
  }
};
