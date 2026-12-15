import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GIT, NEWLINE,
} from './codex-fixtures-harness.test.mjs';
import { extractPassthrough, readWrapperSource } from './codex-source-extract.test.mjs';
import {
  ARGUMENT_SEPARATOR, EXEC_NAME, HELP, REVIEW_NAME, SHORT_HELP, STANDARD_INPUT, SETTINGS_FILE,
  PROBE_SETTING, FLAG_ENABLED, REVIEW_ROLE,
  CODEX, PLAN_APPROVAL_HEADER,
  POSTURE_KEY, NONCE_KEY, NODE_FLOOR_VERSION, escapeRegex,
  formatArgumentLinePattern,
} from './codex-wrapper-vocabulary.test.mjs';
import {
  EMPTY, SUCCESS, assertSameMembers, codexManifest, createWrapperSuite, execWrapperPath, reviewWrapperPath, runExec,
  runReview, STANDARD_INPUT_TASK,
} from './codex-wrapper-harness.test.mjs';

const SHELL_DEFAULT_ARM = '*';
const PRIMARY_MODE_KIND = 'primary';
const APPROVAL_MENTION = /approval/i;
const MATCHING_MENTION = /match/i;
const PRE_SPEND_MENTION = /pre-spend/i;
const CANONICAL_FINGERPRINT_TEXT = /sha256 over the canonical uncommitted-state payload/;
const HELP_SWITCHES = [HELP, SHORT_HELP];
const NO_PREFLIGHT_BINARIES = [CODEX, 'agy', GIT];
const USAGE_HEADER = 'Usage:';
const GROUNDING_HEADER = 'Grounding:';
const RESUME_HEADER = 'Round-2 / resume:';
const PASSTHROUGH_HEADER = "Guarded passthrough after '" + ARGUMENT_SEPARATOR + "':";
const NOTES_HEADER = 'Notes:';
const RECEIPT_HEADER = 'Receipt:';
const SETTINGS_HEADER = 'Settings file (KEY=VALUE, parsed never sourced; env wins over file, file wins over built-in default):';
const PASSTHROUGH_PREFIXES = ['blocked always:', 'relaxed only under ' + PROBE_SETTING + '=' + FLAG_ENABLED + ':'];
const FIRST_ARGUMENT_CASE = '"${1:-}"';
const REVIEW_MODE_CASE = '"$mode"';
const CASE_START = /^(\s*)case\s+(\S+)\s+in\b/;
const CASE_END = /^\s*esac\b/;
const ARM = /^(\s*)([^)(\s][^)(]*)\)/;
const CASE_ARM_INDENT_OFFSET = 2;
const PASSTHROUGH_TIER_COUNT = 2;
const MINIMUM_REVIEW_NOTE_COUNT = 2;
const execHelpArgument = formatArgumentLinePattern(HELP);
const nodeFloorPattern = new RegExp(String.raw`\bNode\s*(?:>=\s*|\u2265\s*)?${escapeRegex(NODE_FLOOR_VERSION)}\b`);

const suite = createWrapperSuite();
const contract = codexManifest.roles.execute.contract;
const reviewRole = codexManifest.roles.review;
const reviewContract = reviewRole.contract;
const execWrapperSource = readWrapperSource(execWrapperPath);
const reviewWrapperSource = readWrapperSource(reviewWrapperPath);

const normalizeWhitespace = (text) => text.replace(/\s+/g, ' ').trim();

const readHelpSection = (text, header) => {
  const lines = text.split(NEWLINE);
  const start = lines.findIndex((line) => line.trim() === header);
  assert.ok(start >= 0, `${HELP} must carry a "${header}" section`);
  const end = lines.findIndex((line, index) => index > start && line.trim() === EMPTY);
  return lines.slice(start + 1, end < 0 ? undefined : end).map((line) => line.trim());
};

const readHelpSectionText = (text, header) => normalizeWhitespace(readHelpSection(text, header).join(' '));

const assertHelpSectionText = (text, { header, expected }) => {
  assert.equal(readHelpSectionText(text, header), normalizeWhitespace(expected));
};

const readTier = (section, prefix) => {
  const line = section.find((entry) => entry.startsWith(prefix));
  assert.ok(line, `passthrough section must carry a "${prefix}" line`);
  return line.slice(prefix.length).trim().split(/\s+/);
};

const assertHelp = (execution) => {
  assert.equal(execution.status, SUCCESS, execution.stderr);
  assert.ok(execution.stdout.includes(USAGE_HEADER), execution.stdout);
  assert.equal(execution.stderr, EMPTY);
};

const runHelp = (execute, flag) => execute(suite.makeBareSandbox(), {
  argumentsList: [flag], path: suite.getPathFarm(NO_PREFLIGHT_BINARIES),
});

const checkDeclaredForms = (help, { executable = EXEC_NAME, header, forms, minimum = 1 }) => {
  assert.ok(forms.length >= minimum, 'manifest form set is incomplete');
  const displayedForms = readHelpSection(help, header).filter((line) => line.startsWith(executable)).map(normalizeWhitespace);
  assertSameMembers(displayedForms, forms.map(normalizeWhitespace));
};

const checkSettingsHelp = (help, executable) => {
  const section = readHelpSection(help, SETTINGS_HEADER);
  const displayedKeys = section.filter((line) => /^[A-Z][A-Z0-9_]+ —/.test(line)).map((line) => line.split(' ')[0]);
  const applied = codexManifest.settings.filter((setting) => setting.kind !== POSTURE_KEY && setting.appliesTo.includes(executable));
  assert.ok(applied.length > 0, 'the manifest must declare settings for this wrapper');
  assertSameMembers(displayedKeys, applied.map((setting) => setting.key));
  assert.ok(section.some((line) => line.includes(SETTINGS_FILE)), 'the section names the settings file');
};

describe('codex-exec.sh — --help contract (manifest-pinned)', () => {
  const helpCapture = { help: undefined };

  before(() => { helpCapture.help = runHelp(runExec, HELP); });

  it('--help and -h exit 0 pre-preflight (no codex, no git, no AGENTS.md)', () => {
    assertHelp(helpCapture.help);
    assertHelp(runHelp(runExec, SHORT_HELP));
  });

  it('Usage set-EQUALS the manifest invocation descriptors (both directions)', () => {
    checkDeclaredForms(helpCapture.help.stdout, { header: USAGE_HEADER, forms: contract.invocations });
  });

  it('Grounding renders the manifest grounding note verbatim', () => {
    assertHelpSectionText(helpCapture.help.stdout, { header: GROUNDING_HEADER, expected: contract.grounding });
  });

  it('Round-2 / resume set-EQUALS the manifest continue descriptors', () => {
    checkDeclaredForms(helpCapture.help.stdout, { header: RESUME_HEADER, forms: contract.continue });
  });

  it('the guarded-passthrough TIERS set-EQUAL the manifest tiers (never a flat set)', () => {
    const section = readHelpSection(helpCapture.help.stdout, PASSTHROUGH_HEADER);
    const tiers = [contract.passthrough.blocked, contract.passthrough.probeRelaxed];
    for (const [index, expected] of tiers.entries()) {
      assert.ok(expected.length > 0, 'the manifest tier must be non-empty');
      assertSameMembers(readTier(section, PASSTHROUGH_PREFIXES[index]), expected);
    }
  });

  it('Notes renders the manifest contract.notes verbatim (a typed contract key that MUST surface)', () => {
    assert.ok(contract.notes.length > 0, 'manifest notes must be non-empty');
    assertHelpSectionText(helpCapture.help.stdout, { header: NOTES_HEADER, expected: contract.notes.join(' ') });
  });

  it(`Receipt names the ${PLAN_APPROVAL_HEADER} stop: a nonced run without a matching approval refuses pre-spend`, () => {
    const receipt = readHelpSectionText(helpCapture.help.stdout, RECEIPT_HEADER);
    const sentence = receipt.split(/(?<=\.)\s+/).find((part) => part.includes(PLAN_APPROVAL_HEADER));
    assert.ok(sentence, `the Receipt section names the ${PLAN_APPROVAL_HEADER} stop`);
    for (const word of [new RegExp(NONCE_KEY, 'i'), APPROVAL_MENTION, MATCHING_MENTION, PRE_SPEND_MENTION]) assert.match(sentence, word);
  });

  it('--help Settings section keys set-EQUAL the manifest appliesTo subset', () => {
    checkSettingsHelp(helpCapture.help.stdout, EXEC_NAME);
  });

  it('--help after the -- separator is passthrough payload, never intercepted', () => {
    const execution = runExec(suite.makeSandbox(), { argumentsList: [STANDARD_INPUT, ARGUMENT_SEPARATOR, HELP], input: STANDARD_INPUT_TASK });
    assert.equal(execution.status, SUCCESS, execution.stderr);
    assert.equal(execution.stdout.includes(USAGE_HEADER), false, execution.stdout);
    assert.match(execution.capturedArgumentText, execHelpArgument);
  });
});

const parseArmLine = (line) => {
  const match = line.match(ARM);
  return match ? { indentation: match[1].length, label: match[2].trim() } : undefined;
};

const readCaseArm = (line, caseIndentation) => {
  const arm = parseArmLine(line);
  return arm?.indentation === caseIndentation + CASE_ARM_INDENT_OFFSET ? [arm.label] : [];
};

const readCaseArms = ([caseLine, ...lines]) => {
  const indentation = caseLine.match(CASE_START)[1].length;
  return lines.flatMap((line) => readCaseArm(line, indentation));
};

const readSubjectArms = ({ shellLines }, subject) => {
  const subjects = [];
  const arms = [];
  for (const { line } of shellLines) {
    const start = line.match(CASE_START);
    if (start) {
      subjects.push(start[2]);
      continue;
    }
    if (CASE_END.test(line)) {
      subjects.pop();
      continue;
    }
    if (subjects.at(-1) !== subject) continue;
    const arm = parseArmLine(line);
    if (arm) arms.push(...arm.label.split('|'));
  }
  return arms;
};

const readLeadingFlag = (descriptor) => {
  const match = normalizeWhitespace(descriptor).match(/(^|\s)(--[a-z-]+)/);
  assert.ok(match, `descriptor "${descriptor}" carries no --flag token`);
  return match[2];
};

describe('codex-exec.sh — source-level reverse guard (parser arms ⟷ manifest)', () => {
  it('the first-arg entrypoints are exactly --help/-h + the manifest resume flags', () => {
    const declared = contract.continue.map(readLeadingFlag);
    assert.ok(declared.length > 0, 'manifest resume set must be non-empty');
    assertSameMembers(new Set(readSubjectArms(execWrapperSource, FIRST_ARGUMENT_CASE)), new Set([...HELP_SWITCHES, ...declared]));
  });

  it('the real passthrough tier arms equal the manifest tiers (git-shim heredoc excluded)', () => {
    const arms = readCaseArms(extractPassthrough(execWrapperSource).split(NEWLINE));
    assert.equal(arms.length, PASSTHROUGH_TIER_COUNT, 'exactly two passthrough tiers: always-blocked, probe-relaxed');
    assertSameMembers(arms[0].split('|'), contract.passthrough.blocked);
    assertSameMembers(arms[1].split('|'), contract.passthrough.probeRelaxed);
  });
});

describe('codex-review.sh — --help contract', () => {
  const helpCapture = { help: undefined };

  before(() => { helpCapture.help = runHelp(runReview, HELP); });

  it('review --help and -h exit 0 pre-preflight (no codex, no git, no AGENTS.md)', () => {
    assertHelp(helpCapture.help);
    assertHelp(runHelp(runReview, SHORT_HELP));
  });

  it('review Usage set-EQUALS the manifest invocation descriptors (both directions)', () => {
    checkDeclaredForms(helpCapture.help.stdout, { executable: REVIEW_NAME, header: USAGE_HEADER, forms: reviewContract.invocations });
  });

  it('review Grounding renders the manifest grounding note verbatim', () => {
    assertHelpSectionText(helpCapture.help.stdout, { header: GROUNDING_HEADER, expected: reviewContract.grounding });
  });

  it('Round-2 / resume set-EQUALS the manifest continue descriptors (empty — one-shot)', () => {
    assert.deepEqual(reviewContract.continue, []);
    checkDeclaredForms(helpCapture.help.stdout, { executable: REVIEW_NAME, header: RESUME_HEADER, forms: reviewContract.continue, minimum: 0 });
  });

  it('Receipt renders the manifest receipt contract verbatim (AD-038 three-way lockstep)', () => {
    assertHelpSectionText(helpCapture.help.stdout, { header: RECEIPT_HEADER, expected: reviewContract.receipt });
    assert.match(reviewContract.receipt, CANONICAL_FINGERPRINT_TEXT);
  });

  it('Notes renders the manifest review contract.notes verbatim (AD-061 — a typed contract key that MUST surface)', () => {
    assert.ok(reviewContract.notes.length >= MINIMUM_REVIEW_NOTE_COUNT);
    assertHelpSectionText(helpCapture.help.stdout, { header: NOTES_HEADER, expected: reviewContract.notes.join(' ') });
  });

  it('review --help Settings section keys set-EQUAL the manifest appliesTo subset', () => {
    checkSettingsHelp(helpCapture.help.stdout, REVIEW_NAME);
  });

  it('--help names Node 22.21', () => {
    assert.match(helpCapture.help.stdout, nodeFloorPattern);
  });
});

const readReviewModes = () => [...new Set(readSubjectArms(reviewWrapperSource, REVIEW_MODE_CASE))].filter((arm) => arm !== SHELL_DEFAULT_ARM);

describe('codex-review.sh — source-level reverse guard (parser arms ⟷ manifest)', () => {
  it('the real mode arms equal the manifest modes (adding a mode without the manifest fails here)', () => {
    assert.ok(reviewRole.modes.length > 0);
    assertSameMembers(readReviewModes(), reviewRole.modes);
  });

  it('the first-arg entrypoints are exactly --help/-h (no undeclared resume/flag entrypoint)', () => {
    assertSameMembers(new Set(readSubjectArms(reviewWrapperSource, FIRST_ARGUMENT_CASE)), HELP_SWITCHES);
  });
});

describe('codex-review.sh — mode catalog ⟷ wrapper reality (manifest-pinned)', () => {
  it("the catalog submodes ARE the wrapper's real parser mode arms (both directions)", () => {
    const primaryModes = codexManifest.modeCatalog.filter((entry) => entry.role === REVIEW_ROLE && entry.kind === PRIMARY_MODE_KIND);
    assert.ok(primaryModes.length > 0);
    assertSameMembers(primaryModes.map((entry) => entry.submode), readReviewModes());
  });
});
