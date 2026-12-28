export const CI_SUITE_LINE_OPENING = '[ci-suite] ';
export const WORKFLOW_FLAG = '--workflow';
export const ARTIFACT_FLAG = '--artifact';
export const REQUIRED_FLAGS = Object.freeze([WORKFLOW_FLAG, ARTIFACT_FLAG]);

const TEXT_TYPE = 'string';
const EMPTY_TEXT = '';
const PROGRAM = 'node';
const COMMAND_PATH_END = '/tools/ci-suite/cli.mjs';
const OPTION_OPENING = '-';
const QUOTE = '"';
const LINE_BREAK = /[\r\n\u0085\u2028\u2029]/;
const WORD = /(?:[A-Za-z0-9@%+=:,./_-]+|"[^"$`\\]*")/;
const everyWord = new RegExp(WORD.source, 'g');
const wholeCommand = new RegExp(`^${WORD.source}(?: +${WORD.source})*$`);

export const hasLineBreak = (text) => LINE_BREAK.test(text);

const readWords = (text) => (!hasLineBreak(text) && wholeCommand.test(text) ? text.match(everyWord) : []);
const stripQuotes = (word) => (word.startsWith(QUOTE) ? word.slice(QUOTE.length, -QUOTE.length) : word);
const isCommandPath = (path) => !path.startsWith(OPTION_OPENING) && `/${path}`.endsWith(COMMAND_PATH_END);

export const isCiSuiteCommand = (command) => {
  if (typeof command !== TEXT_TYPE) return false;
  const [program, ...writtenWords] = readWords(command.trim());
  const [path = EMPTY_TEXT, ...argumentsList] = writtenWords.map(stripQuotes);
  return program === PROGRAM && isCommandPath(path) && REQUIRED_FLAGS.every((flag) => argumentsList.includes(flag));
};
