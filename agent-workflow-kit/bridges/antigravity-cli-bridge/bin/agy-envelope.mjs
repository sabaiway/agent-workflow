#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXIT_SUCCESS = 0;
const EXIT_NAMED_CAUSE = 1;
const EXIT_USAGE = 2;
const SUCCESS_OUTCOME = Object.freeze({ code: EXIT_SUCCESS });
const SUCCESS_STATUS = 'SUCCESS';
const EMPTY_TEXT = '';
const LINE_ENDING = '\n';
const UTF8_ENCODING = 'utf-8';
const DELETE_BYTE = '\u007f';
const ESCAPED_DELETE_BYTE = '\\u007f';
const CONVERSATION_ID_GRAMMAR = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const UNPRINTABLE_DENIAL = 'denied_actions is nested too deep to print';

const FAILURE_CAUSES = Object.freeze({
  emptyPayload: 'empty-payload',
  unreadablePayload: 'unreadable-payload',
  invalidUtf8: 'not-utf8',
  invalidJson: 'not-json',
  invalidEnvelope: 'not-an-envelope',
  status: 'status',
  response: 'response',
  conversationId: 'conversation-id',
  writeFailed: 'write-failed',
});

const EMPTY_PAYLOAD_MESSAGE = 'the captured payload is empty — the CLI printed nothing at all.';
const INVALID_JSON_MESSAGE = 'the captured payload is not JSON — the dispatch did not return an envelope.';
const INVALID_ENVELOPE_MESSAGE = 'the captured payload is JSON but not a single object.';
const MISSING_RESPONSE_MESSAGE = 'the envelope carries no string `response` field — the model\'s answer is not in it.';
const MISSING_CONVERSATION_ID_MESSAGE = 'the envelope carries no string `conversation_id` field, so a later turn could not be routed at this conversation.';
const INVALID_CONVERSATION_ID_MESSAGE = 'the envelope\'s `conversation_id` does not match the UUID grammar — routing a later turn at it would target an arbitrary conversation.';

const describeStatus = (status) => {
  const isNested = typeof status === 'object' && status !== null;
  const reported = isNested ? 'of type object' : JSON.stringify(status);
  return `the envelope reports status ${reported}, not "${SUCCESS_STATUS}".`;
};
const rejectEnvelope = (cause, sentence) => ({ ok: false, cause, sentence });

const parsePayload = (text) => {
  if (text === EMPTY_TEXT) return rejectEnvelope(FAILURE_CAUSES.emptyPayload, EMPTY_PAYLOAD_MESSAGE);
  try {
    return { ok: true, envelope: JSON.parse(text) };
  } catch {
    return rejectEnvelope(FAILURE_CAUSES.invalidJson, INVALID_JSON_MESSAGE);
  }
};

const validateEnvelope = (envelope, requireConversationId) => {
  if (envelope === null || typeof envelope !== 'object' || Array.isArray(envelope)) {
    return rejectEnvelope(FAILURE_CAUSES.invalidEnvelope, INVALID_ENVELOPE_MESSAGE);
  }
  if (envelope.status !== SUCCESS_STATUS) {
    return rejectEnvelope(FAILURE_CAUSES.status, describeStatus(envelope.status));
  }
  if (typeof envelope.response !== 'string') {
    return rejectEnvelope(FAILURE_CAUSES.response, MISSING_RESPONSE_MESSAGE);
  }
  if (requireConversationId && typeof envelope.conversation_id !== 'string') {
    return rejectEnvelope(FAILURE_CAUSES.conversationId, MISSING_CONVERSATION_ID_MESSAGE);
  }
  if (requireConversationId && !CONVERSATION_ID_GRAMMAR.test(envelope.conversation_id)) {
    return rejectEnvelope(FAILURE_CAUSES.conversationId, INVALID_CONVERSATION_ID_MESSAGE);
  }
  return {
    ok: true,
    response: envelope.response,
    conversationId: requireConversationId ? envelope.conversation_id : EMPTY_TEXT,
    deniedActions: envelope.denied_actions,
  };
};

export const parseAgyEnvelope = (text, { requireConversationId = false } = {}) => {
  const payload = parsePayload(text);
  if (!payload.ok) return payload;
  return validateEnvelope(payload.envelope, requireConversationId);
};

const ENVELOPE_OPTION = '--envelope';
const RESPONSE_OPTION = '--response-out';
const CONVERSATION_ID_OPTION = '--conversation-id-out';
const DENIED_ACTIONS_OPTION = '--denied-actions-out';
const OPTION_PREFIX = '--';
const OPTION_KEYS = Object.freeze({
  [ENVELOPE_OPTION]: 'envelope',
  [RESPONSE_OPTION]: 'responseOut',
  [CONVERSATION_ID_OPTION]: 'conversationIdOut',
  [DENIED_ACTIONS_OPTION]: 'deniedActionsOut',
});

const USAGE_LINES = Object.freeze([
  'agy-envelope — read ONE captured `agy --output-format json` payload, or fail with a named cause.',
  EMPTY_TEXT,
  'Usage:',
  `  node agy-envelope.mjs ${ENVELOPE_OPTION} <path> ${RESPONSE_OPTION} <path> [${CONVERSATION_ID_OPTION} <path>] [${DENIED_ACTIONS_OPTION} <path>]`,
  EMPTY_TEXT,
  `  ${ENVELOPE_OPTION} <path>             the captured stdout of ONE \`agy --output-format json\` dispatch`,
  `  ${RESPONSE_OPTION} <path>         write the envelope's \`response\` VERBATIM here`,
  `  ${CONVERSATION_ID_OPTION} <path>  ALSO require \`conversation_id\`, validate it against the UUID`,
  '                                grammar, and write it here',
  `  ${DENIED_ACTIONS_OPTION} <path>   write \`denied_actions\` here as one line of JSON, a JSON string`,
  '                                saying so when it is nested too deep to print, or nothing',
  '                                when agy denied none',
  EMPTY_TEXT,
  'Exit: 0 parsed; 1 a named failure cause on stderr; 2 usage.',
]);
const usage = USAGE_LINES.join(LINE_ENDING);
const USAGE_TITLE = 'agy-envelope';
const ENVELOPE_REQUIRED_MESSAGE = `${ENVELOPE_OPTION} is required.`;
const RESPONSE_REQUIRED_MESSAGE = `${RESPONSE_OPTION} is required.`;

const reportUsage = (message) => ({
  code: EXIT_USAGE,
  message: `${USAGE_TITLE}: ${message}${LINE_ENDING}${LINE_ENDING}${usage}${LINE_ENDING}`,
});
const reportCause = (cause, sentence) => ({
  code: EXIT_NAMED_CAUSE,
  message: `${USAGE_TITLE}: ${cause} — ${sentence}${LINE_ENDING}`,
});
const describeUnknownArgument = (argument) => `unknown argument '${argument}'`;
const describeMissingOperand = (option) => `${option} needs a value`;

const parseArguments = (argumentsPassed) =>
  [...argumentsPassed.entries()].reduce((outcome, [index, argument]) => {
    if (outcome.code !== EXIT_SUCCESS) return outcome;
    if (!Object.hasOwn(OPTION_KEYS, argument)) {
      if (Object.hasOwn(OPTION_KEYS, argumentsPassed[index - 1])) return outcome;
      return reportUsage(describeUnknownArgument(argument));
    }
    const operand = argumentsPassed[index + 1];
    if (operand === undefined || operand.startsWith(OPTION_PREFIX)) {
      return reportUsage(describeMissingOperand(argument));
    }
    return { code: EXIT_SUCCESS, options: { ...outcome.options, [OPTION_KEYS[argument]]: operand } };
  }, { code: EXIT_SUCCESS, options: {} });

const describeUnreadablePayload = (path) => `the captured payload '${path}' could not be read.`;
const describeInvalidUtf8 = (path) => `the captured payload '${path}' is not valid UTF-8.`;

const decodePayload = (bytes, path) => {
  try {
    return { code: EXIT_SUCCESS, text: new TextDecoder(UTF8_ENCODING, { fatal: true, ignoreBOM: false }).decode(bytes) };
  } catch {
    return reportCause(FAILURE_CAUSES.invalidUtf8, describeInvalidUtf8(path));
  }
};

const readPayload = (path) => {
  try {
    return decodePayload(readFileSync(path), path);
  } catch {
    return reportCause(FAILURE_CAUSES.unreadablePayload, describeUnreadablePayload(path));
  }
};

const describeWriteFailure = (field, destination) => `the envelope's ${field} could not be written to '${destination}'.`;

const writeRequestedField = (outcome, { field, destination, content }) => {
  if (outcome.code !== EXIT_SUCCESS || !destination) return outcome;
  try {
    writeFileSync(destination, content, UTF8_ENCODING);
    return SUCCESS_OUTCOME;
  } catch {
    return reportCause(FAILURE_CAUSES.writeFailed, describeWriteFailure(field, destination));
  }
};

// A parsed value always serializes, except one nested past the call stack; a denial's shape never costs the answer.
const stringifyDenial = (actions) => {
  try {
    return JSON.stringify(actions);
  } catch {
    return JSON.stringify(UNPRINTABLE_DENIAL);
  }
};

const serializeDeniedActions = (actions) => {
  if (actions === undefined || actions === null || (Array.isArray(actions) && actions.length === 0)) {
    return EMPTY_TEXT;
  }
  return stringifyDenial(actions).replaceAll(DELETE_BYTE, ESCAPED_DELETE_BYTE) + LINE_ENDING;
};

const RESPONSE_FIELD = 'response';
const CONVERSATION_ID_FIELD = 'conversation_id';
const DENIED_ACTIONS_FIELD = 'denied_actions';

const writeEnvelopeFields = (options, envelope) => [
  { field: RESPONSE_FIELD, destination: options.responseOut, content: envelope.response },
  { field: CONVERSATION_ID_FIELD, destination: options.conversationIdOut, content: envelope.conversationId },
  {
    field: DENIED_ACTIONS_FIELD,
    destination: options.deniedActionsOut,
    content: options.deniedActionsOut ? serializeDeniedActions(envelope.deniedActions) : EMPTY_TEXT,
  },
].reduce(writeRequestedField, SUCCESS_OUTCOME);

export const runEnvelopeCli = (argumentsPassed) => {
  const invocation = parseArguments(argumentsPassed);
  if (invocation.code !== EXIT_SUCCESS) return invocation;
  const { options } = invocation;
  if (!options.envelope) return reportUsage(ENVELOPE_REQUIRED_MESSAGE);
  if (!options.responseOut) return reportUsage(RESPONSE_REQUIRED_MESSAGE);
  const payload = readPayload(options.envelope);
  if (payload.code !== EXIT_SUCCESS) return payload;
  const envelope = parseAgyEnvelope(payload.text, { requireConversationId: Boolean(options.conversationIdOut) });
  if (!envelope.ok) return reportCause(envelope.cause, envelope.sentence);
  return writeEnvelopeFields(options, envelope);
};

const SCRIPT_ARGUMENT_INDEX = 1;
const FIRST_OPTION_INDEX = 2;
const scriptArgument = process.argv[SCRIPT_ARGUMENT_INDEX];
const isEntryFile = Boolean(scriptArgument) && resolve(scriptArgument) === fileURLToPath(import.meta.url);
const entryOutcome = isEntryFile ? runEnvelopeCli(process.argv.slice(FIRST_OPTION_INDEX)) : undefined;
if (entryOutcome?.message) process.stderr.write(entryOutcome.message);
if (entryOutcome) process.exitCode = entryOutcome.code;
