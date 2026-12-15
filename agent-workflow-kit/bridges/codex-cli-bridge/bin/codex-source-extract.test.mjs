import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';
import {
  BASH, BASH_COMMAND_FLAG, CAPTURE_BUFFER_BYTES, EMPTY, ENCODING, NEWLINE, hostPath, hostTemporaryDirectory, requireSpawnOutcome, stripGitEnvironment,
  NODE_EVAL_FLAG,
} from './codex-fixtures-harness.test.mjs';
import { ARGUMENT_SEPARATOR, TEMPORARY_DIRECTORY_ENV, PATH_ENV, HOME_ENV } from './codex-wrapper-vocabulary.test.mjs';

const SHELL_OPTIONS = /^set -[a-z]+ pipefail$/;
const FUNCTION_DECLARATION = /(^|(?<=[;&|]))([ \t]*)(?:function\s+([a-zA-Z_]\w*)(?:\s*\(\s*\))?|([a-zA-Z_]\w*)\s*\(\s*\))(?=\s|\{|$)|'[^']*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`|\\.|(?:^|(?<=[ \t;&|]))#.*$/g;
const FUNCTION_OPEN = /^\s*\{(.*)$/;
const FUNCTION_CLOSE = /^([ \t]*)\}(.*)$/;
const ONE_LINE_CLOSE = /[;&]\s*\}(?=$|[\s;&|<>])/;
const HERE_DOCUMENT = /(?<!<)<<(-?)\s*(?:'([a-zA-Z_][\w]*)'|"([a-zA-Z_][\w]*)"|([a-zA-Z_][\w]*))/;
const PASSTHROUGH_START = /^(\s*)case "\$_arg" in$/;
const PASSTHROUGH_NAME = 'passthrough case "$_arg"';
const ASSIGNMENT_LINE = /^\s*([a-zA-Z_]\w*)=/;
const LITERAL_ASSIGNMENT = /^\s*[a-zA-Z_]\w*=('[^']*'|"(?:[^"\\]|\\.)*"|[\w./:-]+)\s*$/;
const SHELL_EXPANSION = /[$`]/;
const identifyHereDocument = (line) => {
  const shellMatch = line.match(HERE_DOCUMENT);
  if (!shellMatch) return undefined;
  const [, tabMarker, singleQuoted, doubleQuoted, unquoted] = shellMatch;
  return { delimiter: singleQuoted ?? doubleQuoted ?? unquoted, stripTabs: tabMarker === '-' };
};

const isHereDocumentEnd = (line, { delimiter, stripTabs }) =>
  (stripTabs ? line.replace(/^\t+/, EMPTY) : line) === delimiter;

const advanceHereDocument = (line, hereDocument) => isHereDocumentEnd(line, hereDocument) ? undefined : hereDocument;

const listShellLines = (lines) => {
  const shellScan = { hereDocument: undefined, shellLines: [] };
  for (const [index, line] of lines.entries()) {
    if (shellScan.hereDocument) {
      shellScan.hereDocument = advanceHereDocument(line, shellScan.hereDocument);
      continue;
    }
    if (line.trimStart().startsWith('#')) continue;
    const hereDocument = identifyHereDocument(line);
    shellScan.shellLines.push({ index, line, hereDocument });
    shellScan.hereDocument = hereDocument;
  }
  return shellScan.shellLines;
};

const readWrapperSource = (file) => {
  const lines = readFileSync(file, ENCODING).split(NEWLINE);
  return { file, lines, shellLines: listShellLines(lines) };
};

const requireSingle = (candidates, { file, name, matches }) => {
  const matchingStarts = candidates.filter(matches);
  if (matchingStarts.length !== 1) throw new Error(`${file}: expected one ${name}, found ${matchingStarts.length}`);
  return matchingStarts[0];
};

const requireEnd = ({ file }, { name, end }) => {
  if (end === undefined || end < 0) throw new Error(`${file}: ${name} has no closing boundary`);
  return end;
};

const listFunctionDeclarations = ({ index, line }) => [...line.matchAll(FUNCTION_DECLARATION)]
  .filter((declaration) => declaration[1] !== undefined)
  .map((declaration) => ({
    index, line, offset: declaration.index, signature: declaration[0], indentation: declaration[2],
    name: declaration[3] ?? declaration[4],
  }));

const matchFunctionClose = (line, indentation) => {
  const close = line.match(FUNCTION_CLOSE);
  return close?.[1] === indentation ? close : undefined;
};

const requireNoFunctionRemainder = ({ file, name }, remainder) => {
  if (remainder.trim()) throw new Error(`${file}: ${name} has text after its closing brace`);
};

// A function opens on its declaration line and closes on its own line or at the end of a one-line body.
const extractFunction = (wrapperSource, name) => {
  const { file } = wrapperSource;
  const declarations = wrapperSource.shellLines.flatMap(listFunctionDeclarations);
  const start = requireSingle(declarations, { file, name, matches: (declaration) => declaration.name === name });
  if (start.offset !== 0) throw new Error(`${file}: ${name} does not start on its declaration line`);
  const declaration = start.line.slice(start.signature.length).match(FUNCTION_OPEN);
  if (!declaration) throw new Error(`${file}: ${name} does not open on its declaration line`);
  const [, body] = declaration;
  const inlineClose = body.match(ONE_LINE_CLOSE);
  if (inlineClose) {
    requireNoFunctionRemainder({ file, name }, body.slice(inlineClose.index + inlineClose[0].length));
    return start.line;
  }
  const nextDeclaration = declarations.find(({ index, offset }) => index > start.index && offset === 0);
  const boundary = wrapperSource.shellLines.values()
    .filter(({ index }) => index > start.index && (!nextDeclaration || index < nextDeclaration.index))
    .map(({ index, line }) => ({ index, close: matchFunctionClose(line, start.indentation) }))
    .find(({ close }) => close !== undefined);
  const end = requireEnd(wrapperSource, { name, end: boundary?.index });
  requireNoFunctionRemainder({ file, name }, boundary.close[2]);
  return wrapperSource.lines.slice(start.index, end + 1).join(NEWLINE);
};

// An assignment is a single literal value with no dollar sign or backtick.
const extractAssignment = (wrapperSource, name) => {
  const { line } = requireSingle(wrapperSource.shellLines, { file: wrapperSource.file, name, matches: (entry) => entry.line.match(ASSIGNMENT_LINE)?.[1] === name });
  const assignment = line.match(LITERAL_ASSIGNMENT);
  if (!assignment || SHELL_EXPANSION.test(assignment[1])) {
    throw new Error(`${wrapperSource.file}: ${name} is not a single constant assignment`);
  }
  return line;
};

const extractHereDocument = (wrapperSource, name) => {
  const start = requireSingle(wrapperSource.shellLines, { file: wrapperSource.file, name, matches: ({ hereDocument }) => hereDocument?.delimiter === name });
  const end = requireEnd(wrapperSource, { name, end: wrapperSource.lines.findIndex((line, index) =>
    index > start.index && isHereDocumentEnd(line, start.hereDocument)) });
  return wrapperSource.lines.slice(start.index + 1, end).join(NEWLINE);
};

const extractPassthrough = (wrapperSource) => {
  const start = requireSingle(wrapperSource.shellLines, { file: wrapperSource.file, name: PASSTHROUGH_NAME, matches: ({ line }) => PASSTHROUGH_START.test(line) });
  const indentation = start.line.match(PASSTHROUGH_START)[1];
  const boundary = wrapperSource.shellLines.find(({ index, line }) =>
    index > start.index && line.trim() && line.length - line.trimStart().length <= indentation.length);
  const end = requireEnd(wrapperSource, { name: PASSTHROUGH_NAME, end: boundary?.line === `${indentation}esac` ? boundary.index : undefined });
  return wrapperSource.lines.slice(start.index, end + 1).join(NEWLINE);
};

const composeBashSource = (wrapperSource, fragments) => {
  const shellOptions = requireSingle(wrapperSource.shellLines, { file: wrapperSource.file, name: 'initial shell options', matches: ({ line }) => SHELL_OPTIONS.test(line) });
  return { file: wrapperSource.file, text: [shellOptions.line, ...fragments].join(NEWLINE) };
};

const runExtracted = ({ executable, argumentsList, name }, { workingDirectory, environment: environmentOverrides, input } = {}) => requireSpawnOutcome(name,
  spawnSync(executable, argumentsList, {
    cwd: workingDirectory, input, encoding: ENCODING, maxBuffer: CAPTURE_BUFFER_BYTES,
    env: stripGitEnvironment({ [PATH_ENV]: hostPath, [TEMPORARY_DIRECTORY_ENV]: hostTemporaryDirectory, ...environmentOverrides }),
  }),
);

const runExtractedBash = ({ source, call, environment: environmentOverrides, workingDirectory, argumentsList = [], input }) => runExtracted({
  executable: BASH, name: source.file, argumentsList: [BASH_COMMAND_FLAG, `${source.text}${NEWLINE}${call}`, source.file, ...argumentsList],
}, { workingDirectory, environment: environmentOverrides, input });

const runPassthrough = (wrapperSource, { argumentsList, environment: environmentOverrides }) => runExtractedBash({
  source: composeBashSource(wrapperSource, []),
  call: ['profile_on=0', 'for _arg in "$@"; do', extractPassthrough(wrapperSource), 'done'].join(NEWLINE),
  argumentsList, environment: environmentOverrides,
});

const runExtractedNode = ({ source, environment: environmentOverrides, workingDirectory, argumentsList = [], input }) => runExtracted({
  executable: process.execPath, name: 'extracted Node body', argumentsList: [NODE_EVAL_FLAG, source, ARGUMENT_SEPARATOR, ...argumentsList],
}, { workingDirectory, environment: environmentOverrides, input });

const SAMPLE_DECLARATION = 'sample';
const SOURCE_FIXTURE = 'source fixture';
const OPEN_SAMPLE_FUNCTION = SAMPLE_DECLARATION + '() {';
const CLOSE_SAMPLE_FUNCTION = '}';
const redefinitionDiagnostic = new RegExp(`expected one ${SAMPLE_DECLARATION}, found 2`);
const assignmentDiagnostic = new RegExp(`${SAMPLE_DECLARATION} is not a single constant assignment`);
const EMPTY_FUNCTION_BODY = ' :; }';
const SEPARATED_DECLARATION = ':; ' + OPEN_SAMPLE_FUNCTION + EMPTY_FUNCTION_BODY;
const GROUPED_FUNCTION_LINES = [OPEN_SAMPLE_FUNCTION, '  {', '    :', '  }', CLOSE_SAMPLE_FUNCTION];
const assertExtractedLines = (extract, lines) => assert.equal(extract(), lines.join(NEWLINE));
const extractionRows = [
  [extractFunction, 'refuses an open function body', [OPEN_SAMPLE_FUNCTION, 'function other() {', CLOSE_SAMPLE_FUNCTION], assert.throws, new RegExp(`${SAMPLE_DECLARATION} has no closing boundary`)],
  [extractFunction, 'refuses an indented redefinition', [OPEN_SAMPLE_FUNCTION, CLOSE_SAMPLE_FUNCTION, '  ' + OPEN_SAMPLE_FUNCTION + EMPTY_FUNCTION_BODY], assert.throws, redefinitionDiagnostic],
  [extractFunction, 'refuses a function redefinition', [OPEN_SAMPLE_FUNCTION, CLOSE_SAMPLE_FUNCTION, 'function ' + OPEN_SAMPLE_FUNCTION + EMPTY_FUNCTION_BODY], assert.throws, redefinitionDiagnostic],
  [extractFunction, 'refuses a command after a one-line function body', [OPEN_SAMPLE_FUNCTION + ' :; }; echo extra', CLOSE_SAMPLE_FUNCTION], assert.throws, new RegExp(`${SAMPLE_DECLARATION} has text after its closing brace`)],
  [extractAssignment, 'refuses a command substitution in a value', [SAMPLE_DECLARATION + '="$(echo extra)"'], assert.throws, assignmentDiagnostic],
  [extractAssignment, 'refuses a bare parameter expansion in a value', [`${SAMPLE_DECLARATION}="$${HOME_ENV}"`], assert.throws, assignmentDiagnostic],
  [extractFunction, 'refuses a second declaration after a separator', [OPEN_SAMPLE_FUNCTION, CLOSE_SAMPLE_FUNCTION, SEPARATED_DECLARATION], assert.throws, redefinitionDiagnostic],
  [extractFunction, 'refuses a sole declaration after a separator', [SEPARATED_DECLARATION], assert.throws, new RegExp(`${SAMPLE_DECLARATION} does not start on its declaration line`)],
  [extractFunction, 'extracts a function with an indented brace group', GROUPED_FUNCTION_LINES, assertExtractedLines, GROUPED_FUNCTION_LINES],
];

if (import.meta.main) {
  for (const [extract, title, lines, check, expected] of extractionRows) {
    it(title, () => {
      const source = { file: SOURCE_FIXTURE, lines, shellLines: listShellLines(lines) };
      check(() => extract(source, SAMPLE_DECLARATION), expected);
    });
  }
}

export {
  composeBashSource, extractAssignment, extractFunction, extractHereDocument, extractPassthrough, listShellLines,
  readWrapperSource, runExtractedBash, runExtractedNode, runPassthrough,
};
