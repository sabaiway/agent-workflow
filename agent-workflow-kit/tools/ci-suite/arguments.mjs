import { ARTIFACT_FLAG, hasLineBreak, REQUIRED_FLAGS, WORKFLOW_FLAG } from '../ci-suite-row/index.mjs';
import { escapeForDisplay } from '../repo-lex.mjs';
import { EMPTY_TEXT, REFUSED } from './runs.mjs';

export const PARSED = 'parsed';
export const MINUTE = 60_000;

const LIMIT_FLAG = '--time-limit-minutes';
const KNOWN_FLAGS = Object.freeze([...REQUIRED_FLAGS, LIMIT_FLAG]);
const FLAG_AND_VALUE = 2;
const DEFAULT_LIMIT_MINUTES = 60;
// Node fires a timer of a longer delay at once instead of refusing it.
const LONGEST_TIMER_MILLISECONDS = 2_147_483_647;
const REFUSED_SIGN = /\//;
const DIGITS_ALONE = /^[0-9]+$/;

const isLimit = (text) => DIGITS_ALONE.test(text) && Number(text) > 0 && Number(text) * MINUTE <= LONGEST_TIMER_MILLISECONDS;

const pairArguments = (argumentsList) => argumentsList.flatMap((flag, position) => (
  position % FLAG_AND_VALUE === 0 ? [{ flag, value: argumentsList[position + 1] }] : []
));

const describeFault = ({ flag, value, isRepeated }) => {
  if (!KNOWN_FLAGS.includes(flag)) return `"${flag}" is no flag of this command`;
  if (value === undefined || KNOWN_FLAGS.includes(value)) return `${flag} has no value after it`;
  if (isRepeated) return `${flag} is given twice, again with "${value}"`;
  if (value === EMPTY_TEXT || REFUSED_SIGN.test(value) || hasLineBreak(value)) return `${flag} takes a value that is not empty and holds no slash and no line break, not "${value}"`;
  if (flag === LIMIT_FLAG && !isLimit(value)) {
    return `${flag} takes a whole number of minutes from 1 to ${Math.floor(LONGEST_TIMER_MILLISECONDS / MINUTE)}, not "${value}"`;
  }
  return undefined;
};

export const parseArguments = (argumentsList) => {
  const pairs = pairArguments(argumentsList);
  const flags = pairs.map(({ flag }) => flag);
  const faults = pairs.map((pair, position) => describeFault({ ...pair, isRepeated: flags.indexOf(pair.flag) < position }));
  const absences = REQUIRED_FLAGS.filter((flag) => !flags.includes(flag)).map((flag) => `${flag} is required and is not given`);
  const firstFault = [...faults, ...absences].find((fault) => fault !== undefined);
  if (firstFault !== undefined) return { kind: REFUSED, line: escapeForDisplay(firstFault) };
  const values = new Map(pairs.map(({ flag, value }) => [flag, value]));
  return {
    kind: PARSED, workflow: values.get(WORKFLOW_FLAG), artifact: values.get(ARTIFACT_FLAG),
    limitMinutes: Number(values.get(LIMIT_FLAG) ?? DEFAULT_LIMIT_MINUTES),
  };
};
