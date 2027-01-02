import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { UPGRADE_RUNLIST } from '../tools/upgrade-runlist.mjs';
import { main } from '../tools/ensure-configs.mjs';
import { RELAYED_ENSURE_TOKENS } from '../tools/ensure-vocabulary.mjs';
import * as orchestrationReadme from '../tools/orchestration-readme.mjs';
import { escapeRegExp } from '../tools/repo-lex.mjs';
import { SKIPPED_READONLY } from '../tools/setup-backends.mjs';
import { PARITY } from '../tools/refresh-parity.mjs';
import { readFamily } from '../references/scripts/family.mjs';
import { SPACE, TEXT_ENCODING, TEXT_TYPE } from '../../scripts/testing/process-text/index.mjs';
import { cutRegion } from './doc-region-harness.test.mjs';
import {
  LINE_SEPARATOR, RECOMMENDATIONS_MODE, REREADING_PATTERNS, findNamingExceptionRereading, normalizeWhitespace, readModeDocument, requirePatterns,
} from './mode-doc-harness.test.mjs';

const NOT_FOUND = -1;
const FOOTPRINT = 'footprint';
const CONFIGS = 'configs';
const GATES_MIGRATION = 'gates-migration';
const KIT_LINT = 'kit-lint';
const BRIDGES = 'bridges';
const TIER = 'tier';
const PLANS = 'plans';
const OPERATION_IDS = Object.freeze(['entry-block', FOOTPRINT, CONFIGS, GATES_MIGRATION, KIT_LINT, BRIDGES, TIER, 'bridge-settings', PLANS]);
const TOOLS_COMMAND_START = 'node ${CLAUDE_SKILL_DIR}/tools/';
const SCRIPTS_COMMAND_START = 'node ${CLAUDE_SKILL_DIR}/references/scripts/';
const MIGRATION_SCRIPT = 'gates/migrate-gates.mjs';
const APPLY_FLAG = '--apply';
const DECLINE_FLAG = '--decline';
const DRY_RUN_FLAG = '--dry-run';
const HELP_FLAG = '--help';
const CONSENT_RERUN_FLAGS = Object.freeze([
  Object.freeze({ id: FOOTPRINT, flags: Object.freeze([DRY_RUN_FLAG]) }),
  Object.freeze({ id: GATES_MIGRATION, flags: Object.freeze([APPLY_FLAG]) }),
  Object.freeze({ id: TIER, flags: Object.freeze([APPLY_FLAG, DECLINE_FLAG]) }),
]);
const CONSENT_MARKER = /consent/i;
const CUSTOMIZED_PRESERVED = 'customized-preserved';
const SKIPPED = 'skipped';

const UPGRADE_DOCUMENT_NAME = 'upgrade.md';
const CONTRACTS_DOCUMENT_NAME = 'contracts.md';
const STEP_THREE_START = '\n3. ';
const STEP_FOUR_START = '\n4. ';
const STEP_FIVE_START = '\n5. ';
const STEP_EIGHT_START = '\n8. ';
const PARAGRAPH_SEPARATOR = '\n\n';
const SENTENCE_SEPARATOR = '. ';
const CLAUSE_SEPARATOR = ';';
const REFERENCES_DIRECTORY = 'references';
const TOOLS_DIRECTORY = 'tools';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const memoryRoot = resolve(kitRoot, '..', 'agent-workflow-memory');
const referenceRoots = Object.freeze([kitRoot, memoryRoot].map((root) => resolve(root, REFERENCES_DIRECTORY)));
const upgradeDocument = readModeDocument('upgrade');
const contractsDocument = readFileSync(resolve(kitRoot, REFERENCES_DIRECTORY, CONTRACTS_DOCUMENT_NAME), TEXT_ENCODING);

const readStepThree = () => cutRegion(upgradeDocument, STEP_THREE_START, STEP_FOUR_START, UPGRADE_DOCUMENT_NAME);
const readStepFour = () => cutRegion(upgradeDocument, STEP_FOUR_START, STEP_FIVE_START, UPGRADE_DOCUMENT_NAME);
const readStepEight = () => cutRegion(upgradeDocument, STEP_EIGHT_START, undefined, UPGRADE_DOCUMENT_NAME);
const reportSteps = Object.freeze([
  Object.freeze({ name: 'step 4', readStep: readStepFour }),
  Object.freeze({ name: 'step 8', readStep: readStepEight }),
]);

const CHECKLIST_ROW = /^[^\S\n]*\d+\.[^\S\n]+`([a-z][a-z0-9-]*)` — `node \$\{CLAUDE_SKILL_DIR\}\/[^\n]*/gm;
const listChecklistRows = (section) => [...section.matchAll(CHECKLIST_ROW)].map((match) => ({ id: match[1], line: match[0], index: match.index }));

const RATIONALE_ANCHOR = /^\s*\*\*`([a-z][a-z0-9-]*)`/gm;
const listRationaleAnchors = (section) => [...section.matchAll(RATIONALE_ANCHOR)].map((match) => ({ id: match[1], index: match.index }));

const readRationaleBlock = (id) => {
  const section = readStepThree();
  const anchors = listRationaleAnchors(section);
  const position = anchors.findIndex((anchor) => anchor.id === id);
  assert.notEqual(position, NOT_FOUND, `step 3 anchors a \`${id}\` rationale block`);
  return section.slice(anchors[position].index, anchors[position + 1]?.index ?? section.length);
};
const readRationaleParagraph = (id) => normalizeWhitespace(readRationaleBlock(id).split(PARAGRAPH_SEPARATOR)[0]);

const findEntry = (id) => UPGRADE_RUNLIST.find((entry) => entry.id === id);

const findRow = (rows, id) => {
  const row = rows.find((candidate) => candidate.id === id);
  assert.ok(row, `a checklist row for \`${id}\``);
  return row;
};

const hasToken = (text, token) => new RegExp(`(?<![\\w-])${escapeRegExp(token)}(?![\\w-])`).test(text);
const listMissingTokens = (text, tokens) => tokens.filter((token) => !hasToken(text, token));
const listMissingPhrases = (text, phrases) => phrases.filter((phrase) => !text.includes(phrase));
const listPresentPhrases = (text, phrases) => phrases.filter((phrase) => text.includes(phrase));
const dropBackticks = (text) => text.replaceAll('`', '');
const splitClauses = (text) => normalizeWhitespace(text).split(/;|[.?!](?=\s|$)/);
const splitSentences = (text) => text.split(/(?<=\.)\s+/);

const readReportClause = ({ name, readStep }, { id, end }) => {
  const quotedId = `\`${id}\``;
  const reportLine = readStep().split(LINE_SEPARATOR).find((line) => line.includes(quotedId));
  assert.ok(reportLine, `${name} names ${id}`);
  return reportLine.slice(reportLine.indexOf(quotedId)).split(end)[0];
};

const listRegularFiles = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = resolve(directory, entry.name);
  if (entry.isDirectory()) return listRegularFiles(path);
  return entry.isFile() ? [path] : [];
});

describe('upgrade-runlist registry — the L1 nine, in order', () => {
  it('carries exactly the nine L1 ids, in the L1 order: entry-block first with the kit block writer, plans last, no pointers or lens entry', () => {
    assert.deepEqual(UPGRADE_RUNLIST.map(({ id }) => id), OPERATION_IDS);
    assert.equal(UPGRADE_RUNLIST[0].command, `${TOOLS_COMMAND_START}inject-methodology.mjs reconcile <project>/AGENTS.md`);
  });

  it('every entry is a frozen {id, command, consent, outcomes} record', () => {
    assert.ok(Object.isFrozen(UPGRADE_RUNLIST));
    for (const entry of UPGRADE_RUNLIST) {
      assert.ok(Object.isFrozen(entry), entry.id);
      assert.ok(Object.isFrozen(entry.outcomes), entry.id);
      assert.deepEqual(Object.keys(entry).sort(), ['command', 'consent', 'id', 'outcomes'], entry.id);
      assert.ok(entry.command.length > 0, entry.id);
      assert.ok(entry.outcomes.length > 0, entry.id);
      assert.deepEqual([...entry.outcomes].filter((token) => typeof token !== TEXT_TYPE || token.length === 0), [], entry.id);
    }
  });

  it('every command lives under tools/; the ONE exception is gates-migration (references/scripts)', () => {
    const migrationPaths = readFamily().filter(({ path, role }) => path === MIGRATION_SCRIPT && role === 'skill-home').map(({ path }) => path);
    assert.deepEqual(migrationPaths, [MIGRATION_SCRIPT], 'gates-migration runs the skill-home gates/migrate-gates.mjs');
    const readCommandStart = (id) => (id === GATES_MIGRATION ? `${SCRIPTS_COMMAND_START}${migrationPaths[0]} ` : TOOLS_COMMAND_START);
    assert.deepEqual(UPGRADE_RUNLIST.filter(({ id, command }) => !command.startsWith(readCommandStart(id))), []);
  });

  it('consent marks exactly the four L1 operations: footprint, gates-migration, kit-lint and tier', () => {
    assert.deepEqual(UPGRADE_RUNLIST.filter(({ consent }) => consent !== null).map(({ id }) => id), [FOOTPRINT, GATES_MIGRATION, KIT_LINT, TIER]);
    for (const { id, flags } of CONSENT_RERUN_FLAGS) {
      const { consent } = findEntry(id);
      assert.equal(typeof consent, TEXT_TYPE, id);
      assert.deepEqual(listMissingPhrases(consent, flags), [], `${id} consent gates the re-run its flags name`);
    }
  });

  it('the configs outcome copy equals the owning vocabulary leaf (RELAYED_ENSURE_TOKENS)', () => {
    assert.deepEqual([...findEntry(CONFIGS).outcomes], [...RELAYED_ENSURE_TOKENS]);
  });

  it('the bridges outcomes track the live refresh vocabulary (skipped-readonly)', () => {
    const { outcomes } = findEntry(BRIDGES);
    assert.ok(outcomes.includes(SKIPPED_READONLY));
    // A parity verdict rides the skipped-readonly line and is no outcome of its own.
    for (const verdict of Object.values(PARITY)) assert.ok(!outcomes.includes(verdict), verdict);
  });
});

describe('upgrade.md step 3 — a normative run-list rendered from the registry', () => {
  const section = readStepThree();
  const rows = listChecklistRows(section);
  const anchors = listRationaleAnchors(section);

  it('(a) the checklist opens step 3 before the first rationale block', () => {
    assert.ok(rows.length > 0, 'step 3 opens with a checklist of registry rows');
    assert.ok(anchors.length > 0, 'step 3 carries per-operation rationale blocks');
    assert.ok(rows.at(-1).index < anchors[0].index, 'every checklist row precedes every rationale block');
  });

  it('(b) checklist rows ↔ registry entries: same ids, same order', () => {
    assert.deepEqual(rows.map(({ id }) => id), UPGRADE_RUNLIST.map(({ id }) => id));
  });

  it('(b) each row carries its registry command', () => {
    for (const { id, command } of UPGRADE_RUNLIST) {
      assert.ok(findRow(rows, id).line.includes(`\`${command}\``), `${id}: the row quotes the exact command`);
    }
  });

  it('(b) each row names its outcome vocabulary', () => {
    for (const { id, outcomes } of UPGRADE_RUNLIST) {
      assert.deepEqual(listMissingTokens(findRow(rows, id).line, outcomes), [], `${id}: the row names every outcome (boundary-guarded)`);
    }
  });

  it('(b) a consent marker rides exactly the consent-bearing rows', () => {
    for (const { id, consent } of UPGRADE_RUNLIST) {
      assert.equal(CONSENT_MARKER.test(findRow(rows, id).line), consent !== null, `${id}: the row carries a consent marker exactly when its entry has a consent`);
    }
  });

  it('(c) every backticked id anchors exactly one rationale block below the checklist', () => {
    for (const { id } of UPGRADE_RUNLIST) {
      const ownAnchors = anchors.filter((anchor) => anchor.id === id);
      assert.equal(ownAnchors.length, 1, `\`${id}\` anchors exactly one rationale block (got ${ownAnchors.length})`);
    }
    for (const { id } of anchors) assert.ok(OPERATION_IDS.includes(id), `rationale anchor \`${id}\` is a registry id`);
  });

  it('(d) every node ${CLAUDE_SKILL_DIR}/… command in step 3 is a registry command', () => {
    const registryScripts = new Set(UPGRADE_RUNLIST.map(({ command }) => command.split(SPACE)[1]));
    const namedScripts = [...section.matchAll(/node (\$\{CLAUDE_SKILL_DIR\}\/[^\s`]+)/g)].map((match) => match[1]);
    assert.ok(namedScripts.length >= UPGRADE_RUNLIST.length, 'the step names at least every registry command');
    for (const script of namedScripts) {
      assert.ok(registryScripts.has(script), `step 3 names "${script}" — prose cannot run an operation the checklist misses`);
    }
  });
});

describe('spec:tier-offer/S14 the tier item runs the offer and puts its one ask', () => {
  it('the tier entry carries the preview command, the two re-runs and the offer words', () => {
    const { command, consent, outcomes } = findEntry(TIER);
    assert.equal(command, `${TOOLS_COMMAND_START}tier-preview.mjs --cwd <project>`);
    assert.ok(consent.includes('every other offered line'), consent);
    assert.deepEqual([...outcomes], ['present', 'offered', 'declined', 'undecidable', 'applied', 'recorded', 'refused']);
  });

  for (const token of ['`offered`', `\`${APPLY_FLAG}\``, `\`${DECLINE_FLAG}\``, '`declined`', '`refused`', 're-stamp']) {
    it(`the tier block names ${token}`, () => {
      assert.ok(readRationaleBlock(TIER).includes(token), `the \`tier\` block names ${token}`);
    });
  }

  it('the tier block names no lens ask and no retired item', () => {
    const tierBlock = readRationaleBlock(TIER);
    assert.deepEqual(listPresentPhrases(tierBlock, ['`story-sessions-section`', '`session-close-rules`', 'lens', 'Communication']), []);
  });
});

// A comment line is not shipped text.
const COMMENT_LINE = /^\s*(?:\/\/|\/?\*)/;
const HAND_COPY_CLAUSE_END = /\.(?=\s|$)|[;:—!?()→]/;
const HAND_COPY = /\b(?:cop(?:y|ies|ied|ying)|refresh(?:es|ed|ing)?)\b.*(?:\b(?:scripts?|pairs?)\b|\bscripts\/).*\bby hand\b/i;
const findHandCopyClauses = (line) => (COMMENT_LINE.test(line) ? [] : line.split(HAND_COPY_CLAUSE_END).filter((clause) => HAND_COPY.test(clause)));

describe('spec:distribution-files/S10 the upgrade asks no yes for the spec layer and no line says copy by hand', () => {
  it('the configs row asks for neither yes nor replacement', () => {
    const { line } = findRow(listChecklistRows(readStepThree()), CONFIGS);
    assert.doesNotMatch(line, /\byes\b|replace/i);
  });
  it('the configs block has exactly one STOP sentence and it names no replace ask', () => {
    const configsBlock = readRationaleBlock(CONFIGS).replaceAll('**', '');
    const stopSentences = splitSentences(configsBlock).filter((sentence) => sentence.includes('STOP'));
    const replaceSentences = stopSentences.filter((sentence) => /replace|\byes\b|row 3/i.test(sentence));
    assert.deepEqual([(configsBlock.match(/STOP/g) ?? []).length, stopSentences.length, replaceSentences], [1, 1, []], stopSentences.join(LINE_SEPARATOR));
    assert.ok(stopSentences[0].includes('A non-zero exit STOPs this upgrade'), stopSentences[0]);
  });
  it("contracts.md names .agent-workflow/ the family's reserved folder and the copies an earlier release kept there the user's", () => {
    const phrases = ["`.agent-workflow/` is the family's reserved folder", "the copies an earlier release kept there are the user's"];
    assert.deepEqual(listMissingPhrases(normalizeWhitespace(contractsDocument).toLowerCase(), phrases), []);
  });
  it('no shipped line says to copy or refresh a script by hand', () => {
    const files = [...[resolve(kitRoot, TOOLS_DIRECTORY), ...referenceRoots].flatMap(listRegularFiles), resolve(memoryRoot, 'SKILL.md')];
    const handCopyLines = files.filter((file) => !/\.test\.mjs$|\.test\//.test(file)).flatMap((file) =>
      readFileSync(file, TEXT_ENCODING).split(LINE_SEPARATOR).flatMap((line, index) => (findHandCopyClauses(line).length > 0 ? [`${file}:${index + 1}: ${line}`] : [])));
    assert.deepEqual(handCopyLines, [], handCopyLines.join(LINE_SEPARATOR));
  });
  it('the judge catches a hand copy of a pair or a scripts/ path and spares the No-Node pointer paragraph', () => {
    assert.deepEqual(['copy the pair by hand, then re-run', 'refresh scripts/check-docs-size.mjs by hand', '// copy the pair by hand'].map((line) => findHandCopyClauses(line).length), [1, 1, 0]);
    const noNodeParagraph = readStepThree().split(LINE_SEPARATOR).find((line) => line.includes('**No-Node project:**'));
    assert.ok(noNodeParagraph?.includes('by hand') && /pair/.test(noNodeParagraph) && /copy/.test(noNodeParagraph), 'the spared paragraph names a pair, a copy and by hand');
    assert.deepEqual(findHandCopyClauses(noNodeParagraph), []);
  });
});

const FLAT_PAIR_PATH = /(?<![\w./-])scripts\/(?:spec-schema|check-docs-size)(?:\.test)?\.mjs/g;
const KIT_FOLDER = /(?<![\w./-])scripts\/agent-workflow\/(?![\w<.-])/;
const GATES_HOOK = '`.claude/hooks/agent-workflow-gates.mjs`';
const WIRED_HOOK = 'within a hook you wired';
const WRITTEN_CURRENT = 'written current on every upgrade with no question and no copy kept';
const findKeepAsideClauses = (text) => splitClauses(text).filter((clause) => !/an earlier release/i.test(clause)
  && ((/\b(?:keeps?|kept|keeping)\b.*\baside\b/i.test(clause) && /upgrade|\bedit/i.test(clause)) || /\.agent-workflow\/kept-aside\//.test(clause)));
const hasLocalPart = (path) => path.split(/[\\/]/).some((segment) => segment.split('.').includes('local'));

describe('spec:distribution-files/S26 the guide names the reserved names and channels, and no bundled name takes the local form', () => {
  it("the opening paragraph names the section, which names the kit's names, its agent and hook files, the vendor skill copy, the entry file's kit block and no rules-file section, the onboarding note, the nine channels and the name form with its two exceptions", async () => {
    const { BLOCK_ROUTE: blockRoute } = await import('../tools/inject-methodology.mjs');
    assert.equal(typeof blockRoute, TEXT_TYPE, 'inject-methodology.mjs exports BLOCK_ROUTE');
    const openingParagraph = cutRegion(contractsDocument, '# Setup contracts\n\n', PARAGRAPH_SEPARATOR, CONTRACTS_DOCUMENT_NAME);
    assert.ok(openingParagraph.includes('*Reserved names and channels*'), 'the opening paragraph names the section');
    const section = normalizeWhitespace(contractsDocument.split('\n## Reserved names and channels\n')[1] ?? '');
    assert.deepEqual(listMissingPhrases(section, [
      "Every name the kit bundles and writes over on an upgrade is the kit's", 'written over by the next upgrade with no question and no copy kept', 'A declaration seeded once from a template', "is the user's own file",
      '`.claude/agents/<name>.local.md`', GATES_HOOK, '`.claude/hooks/state-block-guard.mjs`', '`.claude/hooks/stage-write-guard.mjs`', '`.claude/hooks/agent-model-report.mjs`', '`.claude/hooks/memory-note-check.mjs`',
      WIRED_HOOK, '`.claude/hooks/<name>.local.mjs`', '`review-lens-<model>-<effort>.md`', '`scripts/pre-commit.local`', 'go in `scripts/` under names of your own', 'a config a script reads',
      '`docs/ai/rules/local/<theme>.md`', '`docs/ai/vehicles.json`', 'No path segment of a file the kit bundles and places as its own has a dot-separated part exactly `local`',
      '`.claude/settings.local.json`', "which the agent writes only on the user's own request or on the user's answer to a move the upgrade shows",
    ]), []);
    const hookSentence = section.split(SENTENCE_SEPARATOR).find((sentence) => sentence.includes(GATES_HOOK)) ?? '';
    assert.match(hookSentence, /`\.claude\/hooks\/agent-workflow-gates\.mjs`.*`\.claude\/hooks\/state-block-guard\.mjs`.*`\.claude\/hooks\/stage-write-guard\.mjs`.*`\.claude\/hooks\/agent-model-report\.mjs`.*`\.claude\/hooks\/memory-note-check\.mjs`/u);
    assert.ok(hookSentence.includes('with no question') && hookSentence.includes(WIRED_HOOK), hookSentence);
    const plainSection = dropBackticks(section);
    const plainSentences = plainSection.split(SENTENCE_SEPARATOR);
    const blockSentence = plainSentences.find((sentence) => sentence.includes('kit block of AGENTS.md') && sentence.includes('workflow:kit')) ?? '';
    assert.deepEqual([
      ...listMissingPhrases(plainSection, ['one of nine channels', 'the whole of docs/ai/agent_rules.md', 'the kit lays it only where it is absent', 'apart from the one-time 5.0.0 step', blockRoute, 'a code rule', 'old code-quality sections', 'local rules file', "only on the user's answer on the upgrade"]),
      ...listMissingPhrases(blockSentence, [WRITTEN_CURRENT]),
      ...listPresentPhrases(plainSection, ['Communication, Story sessions', "the kit's sections", 'Memory Map', 'workflow: --', 'around each pointer']),
    ], [], "the entry file's kit block, no rules-file section and no Memory Map row named, the eighth and ninth channels");
    const noteSentence = plainSentences.find((sentence) => sentence.includes('docs/ai/orchestration.json') && sentence.includes('onboarding note')) ?? '';
    assert.deepEqual(listMissingPhrases(noteSentence, [WRITTEN_CURRENT, String(orchestrationReadme.NOTE_ROUTE)]), [], "the orchestration config's onboarding note is the kit's, its route in the same sentence");
    assert.deepEqual([
      ...listMissingPhrases(section, ['the vendor skill copy the kit installs into the three agent skill roots', 'when it matches a pin the kit shipped', 'beside a copy at a kit pin', "a copy matching none is the user's, left and named"]),
      ...listPresentPhrases(section.toLowerCase(), ['jev', 'typesafe']),
    ], [], 'the vendor skill copy, by neither jev word');
    assert.deepEqual([
      ...listMissingPhrases(section, ['scripts/agent-workflow/run.mjs', 'executor-fallback.md', ...readdirSync(resolve(kitRoot, REFERENCES_DIRECTORY, 'agents'))]),
      ...[KIT_FOLDER, /\bname:`? of its own\b/, /\bno review roster names\b/, /<name>\.local\.mjs`[^.;]*\b(?:you|the user) wires?\b/].filter((pattern) => !pattern.test(section)).map(String),
      ...[...section.matchAll(FLAT_PAIR_PATH)].map((match) => match[0]),
    ], [], 'every kit script and bundled agent file written over, the kit folder named whole with the command in it and no flat pair path; the sixth channel takes a name: of its own that no review roster names; the seventh is a hook the user wires');
  });
  it('no clause of contracts.md says an upgrade keeps an edit aside or names a current kept-aside copy', () => {
    assert.deepEqual(findKeepAsideClauses(contractsDocument), []);
    assert.deepEqual(['Before an upgrade replaces a file, it keeps the edit aside', 'it is kept at `.agent-workflow/kept-aside/<16 hex>/<path>`', "the copies an earlier release kept aside there are the user's"].map((text) => findKeepAsideClauses(text).length), [1, 1, 0], 'the judge catches both forms and spares the earlier copies');
  });
  it('no file under the kit and memory references trees takes the reserved name form; the judge catches it and spares localize.mjs', () => {
    const referencePaths = referenceRoots.flatMap((root) => listRegularFiles(root).map((file) => relative(root, file)));
    assert.deepEqual(referencePaths.filter(hasLocalPart), []);
    assert.deepEqual(['scripts/pre-commit.local', 'docs/ai/rules/local/x.md', 'x.local.test.mjs', 'localize.mjs'].map(hasLocalPart), [true, true, true, false]);
  });
});

const WRITE_PHRASE = 'writes an edited spec-layer file with the bundled body with no question, its line naming where an edit meant to last goes';

describe('spec:docs-navigator/S4 the configs block and the spec-adoption item name the no-question write', () => {
  it('the index token list names customized-preserved', () => {
    assert.ok(readRationaleBlock(CONFIGS).includes('index → `regenerated` / `already-current` / `customized-preserved`'));
  });
  it('the spec-adoption example and risk text name the edited spec-layer file written with no question and its line, the risk text the prior refresh; neither a replace line, a replace block or a yes', () => {
    const lines = readModeDocument(RECOMMENDATIONS_MODE).split(LINE_SEPARATOR);
    const exampleSentence = splitSentences(lines.find((line) => line.startsWith('3. ')) ?? '').find((sentence) => sentence.includes("`spec-adoption`'s `ensure-configs --reconcile --only specs`")) ?? '';
    const riskText = lines.find((line) => line.startsWith('- `spec-adoption` — '))?.split('Risk profile:')[1] ?? '';
    assert.deepEqual([exampleSentence.includes(WRITE_PHRASE), riskText.includes(WRITE_PHRASE), riskText.includes('refreshes a script body a release shipped')], [true, true, true], `${exampleSentence}\n${riskText}`);
    assert.deepEqual([exampleSentence, riskText].filter((text) => /replace (?:line|block)|\byes\b/i.test(text)), []);
  });
});

const SPEC_LAYER_RETIRED = /replace (?:run|block|line|ask)|\baside\b|withh|\byes\b|--replace-custom|customized-preserved/i;
const SPEC_LAYER_RULE = 'no question and no copy kept';
const SPEC_LAYER_PARAGRAPH = 'paragraph';
const ENSURE_SPECS_HEADER = 'ensure-specs.mjs header';
const ENSURE_CONFIGS_SPECS_ROW = 'ensure-configs.mjs specs row';
const ENSURE_CONFIGS_HELP = 'ensure-configs.mjs --help';
const VOCABULARY_COMMENTS = 'ensure-vocabulary.mjs specs comments';
const ENSURE_CONFIGS = 'ensure-configs.mjs';

const readTool = (name) => readFileSync(resolve(kitRoot, TOOLS_DIRECTORY, name), TEXT_ENCODING);
const extractComments = (source) => source.split(LINE_SEPARATOR).filter((line) => line.trimStart().startsWith('//')).map((line) => line.replace(/^\s*\/\/ ?/, '')).join(LINE_SEPARATOR);
const extractHeader = (source) => extractComments(source.slice(0, source.indexOf('\nimport ')));
const joinMatchingClauses = (text, pattern) => splitClauses(text).filter((clause) => pattern.test(clause)).join(CLAUSE_SEPARATOR);
const readHelpClauses = (pattern) => joinMatchingClauses(main([HELP_FLAG]).stdout, pattern);

describe('spec:distribution-files/S4 the shipped text of the spec layer states the rule', () => {
  const configsHeader = extractHeader(readTool(ENSURE_CONFIGS));
  const parts = {
    arm: (readRationaleBlock(CONFIGS).split('specs → ')[1] ?? '').split(CLAUSE_SEPARATOR)[0],
    [SPEC_LAYER_PARAGRAPH]: readStepThree().split(LINE_SEPARATOR).find((line) => line.trim().startsWith('**What the spec-layer ensure does.**')) ?? '',
    [ENSURE_SPECS_HEADER]: extractHeader(readTool('ensure-specs.mjs')),
    [ENSURE_CONFIGS_SPECS_ROW]: configsHeader.slice(configsHeader.search(/^ {2}specs /m), configsHeader.search(/^ {2}rules /m)),
    [ENSURE_CONFIGS_HELP]: readHelpClauses(/spec[- ]layer/i),
    [VOCABULARY_COMMENTS]: joinMatchingClauses(extractComments(readTool('ensure-vocabulary.mjs')), /`specs`|spec[- ]layer/i),
    'script-priors door header': extractHeader(readTool('script-priors/index.mjs')),
  };
  it('upgrade.md: the specs token arm names seeded, refreshed, already-present and skipped-no-node-evidence and not customized-preserved', () => {
    assert.deepEqual([listMissingPhrases(parts.arm, ['`seeded`', '`refreshed`', '`already-present`', '`skipped-no-node-evidence`']), parts.arm.includes(CUSTOMIZED_PRESERVED)], [[], false], parts.arm);
  });
  it('the spec-layer paragraph, the ensure-specs.mjs header, the ensure-configs.mjs specs row and --help sentence and the ensure-vocabulary.mjs comments describe the rule', () => {
    const partsWithoutRule = [SPEC_LAYER_PARAGRAPH, ENSURE_SPECS_HEADER, ENSURE_CONFIGS_SPECS_ROW, ENSURE_CONFIGS_HELP].filter((part) => !normalizeWhitespace(parts[part]).includes(SPEC_LAYER_RULE));
    assert.deepEqual([partsWithoutRule, splitClauses(parts[VOCABULARY_COMMENTS]).some((clause) => clause.includes('`specs`') && clause.includes('no question'))], [[], true], JSON.stringify(parts, null, 1));
  });
  it("no spec-layer clause of them names a replace run, a replace block, kept aside, withheld, the user's yes, one yes or --replace-custom", () => {
    assert.deepEqual(Object.entries(parts).flatMap(([part, text]) => splitClauses(text).filter((clause) => SPEC_LAYER_RETIRED.test(clause)).map((clause) => `${part}: ${clause.trim()}`)), []);
  });
});

const CONFIGS_BLOCK_NAME = 'configs block';
const NOTE_PARAGRAPH = 'upgrade.md orchestration paragraph';
const NOTE_HEADER_ROW = 'ensure-configs.mjs header row';
const findNoteKeptClauses = (text) => splitClauses(text.replace(/`[a-z-]+`/g, SPACE)).filter((clause) =>
  /\bnote\b|_README/i.test(clause) && /preserved|verbatim|customi[sz]ed|your own wording/i.test(clause) && !/malformed/i.test(clause));

describe('spec:orchestration-note/S7 the shipped text writes the note current and names its route', () => {
  const orchestrationArm = cutRegion(readRationaleBlock(CONFIGS), 'orchestration → ', CLAUSE_SEPARATOR, CONFIGS_BLOCK_NAME);
  const slices = {
    'upgrade.md orchestration arm': orchestrationArm,
    [NOTE_PARAGRAPH]: cutRegion(upgradeDocument, '**What the orchestration-config ensure does.**', PARAGRAPH_SEPARATOR, UPGRADE_DOCUMENT_NAME),
    [NOTE_HEADER_ROW]: readTool(ENSURE_CONFIGS).split(LINE_SEPARATOR).find((line) => line.startsWith('//   orchestration ')) ?? '',
    [ENSURE_CONFIGS_HELP]: readHelpClauses(/onboarding note/i),
  };
  it('the token arms, the paragraph (the current note left, any other written current, the route, no module or refresher name) and the ensure-configs texts', () => {
    const indexArm = cutRegion(readRationaleBlock(CONFIGS), 'index → ', CLAUSE_SEPARATOR, CONFIGS_BLOCK_NAME);
    const orchestrationTokens = ['seeded', 'note-refreshed', 'already-current', 'malformed-preserved', CUSTOMIZED_PRESERVED];
    assert.deepEqual([...orchestrationTokens.map((token) => hasToken(orchestrationArm, token)), hasToken(indexArm, CUSTOMIZED_PRESERVED)], [true, true, true, true, false, true]);
    const paragraph = dropBackticks(slices[NOTE_PARAGRAPH]);
    const internalNames = listPresentPhrases(paragraph, ['orchestration-readme.mjs', 'orchestration-config.mjs', 'refreshReadme', 'refreshIfCanonical']);
    assert.deepEqual([
      /current note[^.;]*\bleft\b/i.test(paragraph),
      /any other note[^.;]*written current[^.;]*no question and no copy kept/i.test(paragraph),
      paragraph.includes(String(orchestrationReadme.NOTE_ROUTE)),
      internalNames,
      ...[NOTE_HEADER_ROW, ENSURE_CONFIGS_HELP].map((name) => /written current/i.test(slices[name])),
    ], [true, true, true, [], true, true], JSON.stringify(slices, null, 1));
  });
  it('no clause of those slices pairs the note with a word that keeps it, save the malformed-config clause; the judge catches one and spares a token and that clause', () => {
    assert.deepEqual([
      Object.entries(slices).flatMap(([name, text]) => findNoteKeptClauses(text).map((clause) => `${name}: ${clause.trim()}`)),
      ['a customized note is preserved verbatim', 'the note arm: `customized-preserved`', 'a malformed config is preserved untouched, the note too'].map((text) => findNoteKeptClauses(text).length),
    ], [[], [1, 0, 0]]);
  });
});

describe('upgrade.md steps 4 and 8 — the reports name every run-list operation', () => {
  for (const { id, name, readStep } of OPERATION_IDS.filter((id) => id !== PLANS && id !== KIT_LINT).flatMap((operationId) => reportSteps.map((step) => ({ id: operationId, ...step })))) {
    it(`${name} names \`${id}\``, () => {
      assert.ok(readStep().includes(`\`${id}\``), `${name} reports the \`${id}\` outcome`);
    });
  }
  it('the boundary guard is non-vacuous: skipped is not satisfied by skipped-readonly (injected)', () => {
    assert.equal(hasToken('lines: `skipped-readonly` only', SKIPPED), false);
    assert.equal(hasToken('lines: skipped — with its stated reason', SKIPPED), true);
  });
});

const SYNTHETIC_ID = 'pointers';

describe('the extractors are non-vacuous', () => {
  const syntheticDocument = [
    '\n3. **Run the list.**',
    '',
    '   1. `pointers` — `node ${CLAUDE_SKILL_DIR}/tools/inject-methodology.mjs reconcile <project>/AGENTS.md` → added',
    '',
    '   **`pointers` — why.** Because.',
    '\n4. next step',
  ].join(LINE_SEPARATOR);
  const sliceSyntheticStep = (text) => cutRegion(text, STEP_THREE_START, STEP_FOUR_START, 'synthetic');

  it('a synthetic step 3 yields its row and its anchor', () => {
    const section = sliceSyntheticStep(syntheticDocument);
    assert.deepEqual(listChecklistRows(section).map(({ id }) => id), [SYNTHETIC_ID]);
    assert.deepEqual(listRationaleAnchors(section).map(({ id }) => id), [SYNTHETIC_ID]);
  });

  it('a stripped row / a stripped anchor is reported missing', () => {
    const sectionWithoutRow = sliceSyntheticStep(syntheticDocument.replace('`pointers` — `node', 'pointers — node'));
    assert.deepEqual(listChecklistRows(sectionWithoutRow), []);
    const sectionWithoutAnchor = sliceSyntheticStep(syntheticDocument.replace('**`pointers`', '**pointers'));
    assert.deepEqual(listRationaleAnchors(sectionWithoutAnchor), []);
  });
});

describe("spec:kit-lint-adopt/S18 the run-list entry kit-lint stands right after gates-migration with its command, its consent clause and its six outcome words, and upgrade.md's step 3 counts nine operations, carries its row and its rationale block saying a stopped answer is relayed and never halts the upgrade and carrying the re-reading sentence of the naming exceptions (part refresh) with its condition on the preview, no install line and schema 1, its names-case off with fileKind ts beside the naming-convention exception, fileKind js on every existing names-case exception, its files copied unchanged, its schema 2 write and its yes or no question, the paragraph read being the one opening with the kit-lint anchor, and steps 4 and 8 name it with its words", () => {
  const refreshEntry = {
    id: KIT_LINT,
    command: `${TOOLS_COMMAND_START}kit-lint-adopt/cli.mjs --refresh --cwd <project>`,
    consent: "preview first — only when it answers changed: on an explicit yes, where an install line stands, keep package.json and every root lockfile of the project's package manager, run that line once outside the sandbox and, only if it exited 0, its printed check, where one stands; after a failed install or a red check put the kept files back (after a red check, and only once every one is back and verified byte for byte, run the project's own install), leave the item pending and run no apply; otherwise re-run with --refresh --apply",
    outcomes: ['not adopted', 'current', 'changed', 'refreshed', 'declined', 'stopped'],
  };
  it('places the exact refresh entry after gates-migration', () => {
    const migrationIndex = UPGRADE_RUNLIST.findIndex(({ id }) => id === GATES_MIGRATION);
    assert.deepEqual(UPGRADE_RUNLIST[migrationIndex + 1], refreshEntry);
  });
  it('names nine operations, the kit-lint rationale and both report steps', () => {
    const section = readStepThree();
    assert.match(section, /nine operations/);
    const rationale = readRationaleParagraph(KIT_LINT);
    requirePatterns(rationale, [/relay.*preview/i, /diagnostics/i, /once.*changed|changed.*once/i, /yes.*apply/i, /uncommitted/i, /declined/i, /stale/i, /stopped/i, /go on|continue|never halt/i]);
    const stoppedClause = cutRegion(rationale, 'On `stopped`', "Where the step's preview", 'the kit-lint block');
    requirePatterns(stoppedClause, [/\brelay the cause line\b/, /\bcarry what it names where (?:you|the agent) can\b/, /\broute of an agent's step\b/,
      /\b(?:only relay|relay only) a step that itself ends in the upgrade\b.*\bRecommendations section\b/, /\bgo on with the next operation\b/, /\bnever halting the upgrade\b/]);
    assert.doesNotMatch(stoppedClause, /\buser's own step\b/);
    const rereading = findNamingExceptionRereading(rationale);
    for (const pattern of REREADING_PATTERNS) assert.match(rereading, pattern);
    for (const step of reportSteps) {
      const kitLintReport = readReportClause(step, { id: KIT_LINT, end: `\`${BRIDGES}\`` });
      assert.deepEqual(listMissingTokens(kitLintReport, refreshEntry.outcomes), [], step.name);
    }
  });
});

const PLANS_REPORT_END = /;| — rather than reciting a version number/;
const plansBlockText = [
  "**`plans` — the plans in flight the installed kit stops.** Relay the count line when present, and for each refused plan say, in the user's language,",
  'the plan, what stops it and its way out. A plan whose only refusal is the missing yes gets both steps its refused line names, with no guess at its history:',
  'recorded again from its essence file only if the approved text still stands, otherwise a new yes first. Relay each malformed entry line once, with its path',
  'and line number, and say that no new approval can be recorded while any malformed line remains in the record. This operation changes no plan and no epic and',
  'records no yes, and neither does the agent that relays it. On `ERROR` relay the cause, and the upgrade goes on.',
].join(SPACE);

describe('spec:plan-approval/S19 the run list ends with the report of the plans in flight, and upgrade.md relays it', () => {
  const plansEntry = {
    id: PLANS,
    command: `${TOOLS_COMMAND_START}plan-approval/cli.mjs report --cwd <project>`,
    consent: null,
    outcomes: ['ACCEPT', 'REFUSE', 'ERROR', 'no plan in flight'],
  };
  it('catches a last entry with another command, a consent or other outcome words', () => {
    assert.deepEqual(UPGRADE_RUNLIST.at(-1), plansEntry);
  });
  it('catches a plans block that leaves out, turns round or adds a statement', () => {
    assert.equal(readRationaleParagraph(PLANS).trim(), plansBlockText);
  });
  for (const step of reportSteps) {
    it(`catches a plans clause of ${step.name} without one of its four outcome words`, () => {
      assert.deepEqual(listMissingTokens(readReportClause(step, { id: PLANS, end: PLANS_REPORT_END }), plansEntry.outcomes), []);
    });
  }
});
