// The rules mode doc and the upgrade's words that offer it. Contract: docs/ai/specs/kit/project-rules/rules-mode.md.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { KIT_LINT_SETTINGS } from '../../references/scripts/shared/index.mjs';
import { THEME_NAMES } from './rules-harness.test.mjs';

const KIT_ROOT = new URL('../../', import.meta.url);

const readDoc = (rel) => readFileSync(new URL(rel, KIT_ROOT), 'utf8');
const readRules = () => readDoc('references/modes/rules.md');
const readUpgrade = () => readDoc('references/modes/upgrade.md');
const findLine = (text, prefix) => text.split('\n').find((line) => line.trimStart().startsWith(prefix)) ?? '';
const assertPhrases = (text, phrases, what) => {
  const missing = phrases.filter((phrase) => !text.includes(phrase));
  assert.deepEqual(missing, [], `${what} carries every phrase`);
};

describe('spec:project-rules/S31 the rules mode doc changes the local file on a yes and keeps the effective file built', () => {
  it('opens with its header, the none declaration and the Requires line naming command-shapes.md', () => {
    const text = readRules();
    assert.equal(text.split('\n')[0], '### Mode: rules');
    assertPhrases(text, [
      '\n<!-- opt-in-capability: none — ',
      '\nRequires: ${CLAUDE_SKILL_DIR}/references/shared/command-shapes.md\n',
    ], 'the mode doc head');
  });

  it('the opening names the three files per theme and the consent for a local change', () => {
    assertPhrases(findLine(readRules(), '**The one place the user changes the project rules.**'), [
      "Each theme the kit block's rules table lists has three files under `docs/ai/rules/`",
      "on the user's request and yes, or on the user's answer on the upgrade",
    ], 'the opening paragraph');
  });

  it('names no registry theme except lens in an engine-homed paragraph', () => {
    const text = readRules();
    assert.deepEqual([...THEME_NAMES.filter((name) => name !== 'lens'), 'project layout', 'story sessions'].filter((name) => text.toLowerCase().includes(name)), []);
    for (const paragraph of text.split(/\n\s*\n/).filter((part) => /\blens\b/i.test(part))) assert.ok(paragraph.includes('engine-homed'), paragraph);
  });

  it('drops a whole kit theme by one local sentence with fates except for the precedence line', () => {
    const lines = readRules().split('\n').filter((line) => line.includes('whole kit theme'));
    assert.equal(lines.length, 1);
    assertPhrases(lines[0], ['one local sentence', 'replaced-by', 'precedence line', 'what-changed list'], 'the whole-theme drop');
  });

  it('starts with the ensure run --only rules and says the effective file is built, never written by hand', () => {
    assertPhrases(readRules(), [
      '**1. Start with the ensure.** Run `node ${CLAUDE_SKILL_DIR}/tools/ensure-configs.mjs --reconcile --only rules --cwd <project>`',
      'The effective file is built, never written by hand: this mode moves no edit out of it',
    ], 'the opening step');
  });

  it('changes a rule by showing the local text and writing it on the yes, the request and the yes being the consent', () => {
    assertPhrases(readRules(), [
      'Show the exact text you will write to `docs/ai/rules/local/<theme>.md`, its frontmatter included',
      "holding only the user's own rules and never a copy of the kit's, and write it on the user's yes.",
      'That request and that yes are the consent for the write of the local file.',
    ], 'the change step');
  });

  it('drops the local file on request, and neither the mode doc nor the README rules row offers a move of a kit-file edit or names carries your edit', () => {
    const rules = readRules();
    const row = findLine(readDoc('README.md'), '| `/agent-workflow-kit rules` |');
    const moves = (text) => ['carries your edit', 'Move an edit', 'moves an edit', 'delete the kit file'].filter((phrase) => text.includes(phrase));
    assert.deepEqual([moves(rules), moves(row)], [[], []], 'no move offered in the mode doc, then the README rules row');
    assertPhrases(rules, ["**Drop the local rules.** On the user's request, delete the local file"], 'the drop step');
    assertPhrases(row, ['and checks it is current. It also drops your local rules on request.'], 'the README rules row');
  });

  it('merges and records on pending, reruns on an unproved-merge refusal until it records or repeats, shows the what-changed list, and stops with nothing further written on failed, another refusal or a repeated one', () => {
    const rules = readRules();
    assertPhrases(rules, [
      '**3. After each of the two rules routes, run the ensure again.** On `pending`, do the merge its line states, then run the record command the line prints with the sha256 of the merged file',
      'On an `unproved-merge` refusal, fix the merge or its fates and run the command again, until it records or refuses exactly as the run before.',
      "adding one `--fate` for each kit rule the merged file does not hold word for word under its kit heading and in the kit's order, and for each local rule it does not hold word for word as a rule of its own.",
      'show the user the what-changed list the command prints',
      'When an ensure run answers `failed`, the record command exits non-zero with any condition but `unproved-merge` or refuses exactly as the run before, or the `--override` command exits non-zero, relay the line and stop: write, delete and record nothing further, and run no closing check as if the change held.',
    ], 'the pending, rerun and refusal steps');
    assert.equal(rules.includes('show the user what changed in the final rules'), false, 'the what-changed list the command prints replaces the agent-written summary');
  });

  it('ends with the --only index run and the --check run answering current, and states what it never does', () => {
    assertPhrases(readRules(), [
      'Run `node ${CLAUDE_SKILL_DIR}/tools/ensure-configs.mjs --reconcile --only index --cwd <project>`, then `node ${CLAUDE_SKILL_DIR}/tools/project-rules/rules-cli.mjs --check --cwd <project>`, which answers `current` for every theme',
      "It never writes the effective file except with the merge a `pending` line states, never changes the kit file's text, and never writes a local file without the user's request or, on the upgrade, the user's answer.",
    ], 'the closing checks and the never sentence');
  });
});

describe('spec:project-rules/S34 the rules mode routes a number to the size check override, never into a rules file', () => {
  it('shows the exact --override command with only the numbers the user named, --kit-default to return, run on the yes', () => {
    assertPhrases(readRules(), [
      "- **Change a size limit.** A request to change a limit of the size check, its value or its tolerance, is never written into a rules file: the kit keeps those numbers in its code",
      'Show the exact `node ${CLAUDE_SKILL_DIR}/tools/source-size-check.mjs --override <id> [--value <n>] [--tolerance <p>] --reason "<text>" --cwd <project>` command, passing only the numbers the user named',
      "with `--kit-default` in their place to return to the kit's numbers; run it on the user's yes and relay its lines.",
    ], 'the number route');
  });

  it('ends the number route with no ensure, merge, record or closing check', () => {
    assertPhrases(readRules(), [
      'This route ends there: it runs no ensure, merge, record or closing check.',
    ], 'the end of the number route');
  });

  it('counts three routes in step 2, names the two rules routes in step 3, and stops on a non-zero --override', () => {
    assertPhrases(readRules(), [
      '\n**2. Do what the user asks — one of three.**\n',
      '\n**3. After each of the two rules routes, run the ensure again.**',
      '**It stops on a refusal.** When an ensure run answers `failed`, the record command exits non-zero with any condition but `unproved-merge` or refuses exactly as the run before, or the `--override` command exits non-zero, relay the line and stop',
    ], 'the step headers and the stop');
  });
});

const PROJECT_RULES_PARAGRAPH = "**What the project-rules ensure does.** Each theme's kit file `docs/ai/rules/<theme>.md` is seeded, refreshed from a body a release shipped, and any other body replaced by the template with no question and no copy kept, its line naming the local rules file `docs/ai/rules/local/<theme>.md` for a rule meant to last; with no local file its effective copy and record are rebuilt. With a local file it writes neither: `pending` prints the merge to do and its record command — do the merge and run that command; on an `unproved-merge` refusal, fix the merge or its fates and run it again, until it records or refuses exactly as the run before; show the user the what-changed list it prints. Where this run refreshed or merged a theme, the report says beside it that a plan approved before the upgrade meets the refreshed rules — each first-level file brought whole to every rule, or each part left undone named with a reason, which asks its approval again.";
const RULES_TOKEN_ARM = '; rules → `seeded` / `refreshed` / `regenerated` / `pending` / `already-current`; index → ';
const WRITTEN_OVER = 'written over by the next upgrade with no question and no copy kept';

describe("spec:project-rules/S53 old code rules are merged on the upgrade's one yes, with no question per rule", () => {
  const RULES_FILE = 'docs/ai/agent_rules.md';
  it('the paragraph after the kit-lint rationale merges old code rules on one yes, in order, with no question per rule', () => {
    const paragraphs = readUpgrade().split(/\n\s*\n/).map((paragraph) => paragraph.replace(/\s+/g, ' ').trim());
    const index = paragraphs.findIndex((paragraph) => paragraph.startsWith('**`kit-lint` —'));
    assert.ok(index >= 0, 'the kit-lint rationale paragraph is found');
    const paragraph = paragraphs[index + 1] ?? '';
    const opening = paragraph.split('. ').slice(0, 3).join('. ');
    assert.match(opening, /after.*kit-lint.*whatever.*(?:outcome|answer)/i);
    assert.match(opening, /`not adopted`/);
    const wait = paragraph.match(/[^.!?]*kit.s lint gate is declared[^.!?]*kit-lint[^.!?]*answered neither[^.!?]*current[^.!?]*refreshed[^.!?]*[.!?]/i)?.[0] ?? '';
    assert.match(wait, /waits.*lint refresh/i);
    assert.match(wait, /list/);
    assert.match(wait, /writes nothing|nothing.*written/i);
    assert.match(wait, /upgrade.*goes on|upgrade.*continue/i);
    assertPhrases(paragraph, [
      RULES_FILE, 'Clean Code', 'Strict Compliance', 'item 4', 'requirement by requirement',
      'the effective files of every rules theme', 'whoever wrote it', 'no question per rule', 'silent on an exception or condition',
      'covers only part', 'more loosely', 'a clause about precedence', 'explicitly asks more', 'only what it adds',
      'the local file of the theme whose effective file holds the rule it adds to',
      'explicitly allows what an effective rule forbids', 'weaker bound', 'moves as it stands', 'wins the merge',
      'is not written', 'none speaks to', 'whose files it governs', 'word for word or as its addition, is not written again', 'one list', 'one yes',
      'removals included', 'named as relaxing the kit rule it overrides', 'named beside the local rule it contradicts',
      "the prune where the kit's lint gate is declared", 'existing rules kept', 'change route',
      `kit lint settings file \`${KIT_LINT_SETTINGS}\``, '"schema": 2', '`files`, or `fileKind` where the file says `"schema": 2`', '`exceptions`', 'least exception', '`off`', '`error`', "all of the check's options", 'same change', '`options`', 'no exception', 'reason naming the local rule', 'every exception or options change', 'covered, written, or not written against a local rule in force',
      'written in this run or an earlier one', 'answers `pruned`', '`--only rules`', 'record command',
      'rules check', 'answers `current`', 'one removal condition', 'goes with its heading', 'keeps only `Follow §2 (Self-Review).`',
    ], 'the upgrade move paragraph');
    const positions = ['one list', 'answers `pruned`', '`--only rules`', 'answers `current`', 'goes with its heading']
      .map((phrase) => paragraph.indexOf(phrase));
    assert.ok(positions.every((position, positionIndex) => positionIndex === 0 || position > positions[positionIndex - 1]), 'the list, prune, ensure, check and removal occur in order');
    assert.doesNotMatch(paragraph.replace(wait, '').replaceAll('answers `current`', '').replaceAll('answers `pruned`', ''), /\banswer\w*\b/i);
    assert.doesNotMatch(paragraph.replaceAll('no question per rule', ''), /\bper rule\b/);
    assert.doesNotMatch(paragraph, /take the effective rule|\bkeep it\b/);
  });

  it("the change route names the moved rule's local file, the upgrade's yes and the one removal condition, with no registry theme", () => {
    const lines = readRules().split('\n');
    const moved = lines.filter((line) => line.includes('moved on the upgrade'));
    assert.equal(moved.length, 1, 'exactly one line says moved on the upgrade');
    assertPhrases(moved[0], [
      'the local file of the theme whose effective file holds the rule it speaks to', 'none speaks to',
      'whose files it governs', 'existing rules kept', RULES_FILE, "written on the upgrade's yes", 'one removal condition',
    ], 'the change route move sentence');
    assert.deepEqual(THEME_NAMES.filter((name) => moved[0].toLowerCase().includes(name)), []);
    assert.deepEqual(lines.filter((line) => line.includes('kept on the upgrade')), []);
  });
});

describe('spec:project-rules/S32 upgrade.md states the project-rules words, contracts.md names the kit rules files as written over, the entry-block row and paragraph name one row per theme, and no report names a Memory Map row', () => {
  it('the project-rules paragraph is exactly the words rules-ensure states, and the rules token arm names no customized-preserved', () => {
    const text = readUpgrade();
    assert.deepEqual([findLine(text, '**What the project-rules ensure does.**').trimStart(), text.includes(RULES_TOKEN_ARM)], [PROJECT_RULES_PARAGRAPH, true]);
  });

  it("contracts.md's Reserved names and channels names docs/ai/rules/<theme>.md in its written-over sentence", () => {
    const contracts = readDoc('references/contracts.md');
    const section = contracts.slice(contracts.indexOf('## Reserved names and channels')).split('\n## ')[0].replace(/\s+/g, ' ');
    const sentence = section.split('. ').find((one) => one.includes(WRITTEN_OVER)) ?? '';
    assert.ok(sentence.includes('docs/ai/rules/<theme>.md'), sentence);
  });

  it('the entry-block run-list row and its paragraph each say the kit block carries one row per theme', () => {
    const lines = readUpgrade().split('\n').map((line) => line.trimStart());
    const row = lines.find((line) => /^[0-9]+\. `entry-block`/.test(line)) ?? '';
    const paragraph = lines.find((line) => line.startsWith('**`entry-block`')) ?? '';
    for (const [what, text] of [['the entry-block run-list row', row], ['the entry-block paragraph', paragraph]]) {
      assert.match(text, /\bone (?:table )?row per (?:rules )?theme\b/, `${what}: ${text}`);
    }
  });

  it('neither the step-4 report nor step 8 names a Memory Map row of a theme', () => {
    const text = readUpgrade();
    const reports = [findLine(text, "- **Report step 3's outcome in plain language**"), findLine(text, '8. Re-stamp')];
    assert.ok(reports.every((line) => line.length > 0), 'both reports are found');
    assert.deepEqual(reports.filter((line) => line.includes('Memory Map row')), []);
  });
});

describe('spec:project-rules/S38 the mode waits for the engine before it writes or drops the local file of an engine-homed theme', () => {
  it('runs the ensure --only rules first, and on the no-engine line relays it and stops with the engine install command, no local file written or dropped', () => {
    const route = readRules().split('\n\n').find((paragraph) => paragraph.includes('engine-homed')) ?? '';
    assertPhrases(route, [
      'before',
      '--only rules',
      'no installed engine supplies',
      'npx @sabaiway/agent-workflow-engine@latest init',
      'writing and dropping no local file',
    ], 'the engine-homed theme route');
    assert.match(route, /relay/i);
    assert.match(route, /\bstops?\b/);
  });
});
