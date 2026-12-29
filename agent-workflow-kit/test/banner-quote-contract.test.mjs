import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles } from '../../scripts/sync-mirrors/index.mjs';
import { EMPTY_TEXT, SPACE, TEXT_ENCODING, TEXT_TYPE } from '../../scripts/testing/process-text/index.mjs';
import { AGY_BRIDGE, CODEX_BRIDGE } from '../tools/bridge-catalog.mjs';
import { wrapperContractFor } from '../tools/detect-backends.mjs';
import { cutRegion } from './doc-region-harness.test.mjs';
import { LINE_SEPARATOR, normalizeWhitespace } from './mode-doc-harness.test.mjs';

const BRIDGES = [CODEX_BRIDGE, AGY_BRIDGE];
const EXECUTE_ROLE = 'execute';
const REVIEW_ROLE = 'review';
const MANIFEST_FILE = 'capability.json';
const SKILL_FILE = 'SKILL.md';
const FLAGS_REFERENCE = 'references/models-and-flags.md';
const FIRST_LINE_ONLY = 1;
const MANIFEST_EXTENSION = '.json';
const MARKDOWN_EXTENSION = '.md';
const TEST_EXTENSION = '.test.mjs';
const MODELS_HEADING = '\n## Models';
const NEXT_HEADING = '\n## ';
const EXEC_BANNER_NAME = 'exec posture';

const QUOTE_DUTY = 'quote the posture banner verbatim';
const ASKED_MODEL_DUTY = 'the banner names the model asked for; whenever the agent model report line names a change of model, tell the user so in plain words, in the message that reports the verdict or the work';
const RUN_WORDS_DEFINITION = 'Where a text says which model or posture a run is on, runs on or uses, the host posture included, it says what the wrapper hands to the CLI, never which model the vendor then ran.';
const INIT_EVENT_REPEATS_FLAG = 'its init event repeats the --model flag';
const INIT_EVENT_NAMES_MODEL = 'names the resolved model';

const PARAGRAPH_BREAK = /\n\s*\n/u;
const LIST_ITEM_BREAK = /\n(?=\s*(?:[-*+]|\d+\.)\s)/u;
const MARKDOWN_EMPHASIS = /[*_`]/gu;
const ACTUAL_POSTURE = /\bactual(?:\W+(?:\w+\W+){0,2}(?:posture|model)\b|\s+\{model\b)/giu;

const trees = [
  { label: 'canon', directory: fileURLToPath(new URL('../../', import.meta.url)) },
  { label: 'kit copies', directory: fileURLToPath(new URL('../bridges/', import.meta.url)) },
];

// Each wrapper's own suite holds its help Notes to the manifest notes, so those sections are not listed here.
const BRIDGE_DUTY_PLACES = [
  'codex-cli-bridge/capability.json roles execute contract notes',
  'codex-cli-bridge/capability.json roles review contract notes',
  'codex-cli-bridge/SKILL.md',
  'codex-cli-bridge/references/driving-codex.md',
  'codex-cli-bridge/bin/codex-review.sh Honesty + posture (D4/D5):',
  'antigravity-cli-bridge/capability.json roles review contract notes',
  'antigravity-cli-bridge/SKILL.md',
  'antigravity-cli-bridge/references/driving-agy.md',
  'antigravity-cli-bridge/bin/agy-review.sh Honesty + posture (D4/D5):',
];
const REGISTRY_DUTY_PLACES = [
  'codex-cli-bridge execute notes',
  'codex-cli-bridge review notes',
  'antigravity-cli-bridge review notes',
];
const REGISTRY_CONTRACTS = [
  { bridge: CODEX_BRIDGE, role: EXECUTE_ROLE },
  { bridge: CODEX_BRIDGE, role: REVIEW_ROLE },
  { bridge: AGY_BRIDGE, role: REVIEW_ROLE },
];
const EXEC_MODES = [
  {
    bridge: CODEX_BRIDGE,
    modes: [
      { key: 'exec', namesBanner: true },
      { key: 'exec.resume', namesBanner: true },
      { key: 'exec.resume-last', namesBanner: true },
    ],
  },
  { bridge: AGY_BRIDGE, modes: [] },
];
const bridgeCopies = trees.flatMap((tree) => BRIDGES.map((bridge) => ({ ...tree, bridge })));
const execModeCopies = trees.flatMap((tree) => EXEC_MODES.map((row) => ({ ...tree, ...row })));

const readText = (...segments) => readFileSync(join(...segments), TEXT_ENCODING);

const normalizeProse = (text) => normalizeWhitespace(text.replace(MARKDOWN_EMPHASIS, EMPTY_TEXT));

const holdsSentence = (text, sentence) => {
  const [firstLetter] = sentence;
  const remainder = sentence.slice(firstLetter.length);
  return [firstLetter.toLowerCase(), firstLetter.toUpperCase()].some((letter) => text.includes(`${letter}${remainder}`));
};

const collectStrings = ({ content, place }) => {
  if (typeof content === TEXT_TYPE) return [{ place, text: content }];
  if (Array.isArray(content)) return content.flatMap((entry) => collectStrings({ content: entry, place }));
  return Object.entries(content ?? {}).flatMap(([key, entry]) => collectStrings({ content: entry, place: `${place}${SPACE}${key}` }));
};

const splitIntoBlocks = (path, text) => {
  const extension = extname(path);
  if (extension === MANIFEST_EXTENSION) return collectStrings({ content: JSON.parse(text), place: path });
  const paragraphs = text.split(PARAGRAPH_BREAK);
  if (extension === MARKDOWN_EXTENSION) {
    return paragraphs.flatMap((paragraph) => paragraph.split(LIST_ITEM_BREAK)).map((block) => ({ place: path, text: block }));
  }
  return paragraphs.map((section) => ({ place: `${path}${SPACE}${section.split(LINE_SEPARATOR, FIRST_LINE_ONLY)}`, text: section }));
};

const readBridgeBlocks = ({ directory, bridge }) => walkFiles(join(directory, bridge))
  .filter((path) => !path.endsWith(TEST_EXTENSION))
  .flatMap((path) => splitIntoBlocks(`${bridge}/${path}`, readText(directory, bridge, path)));

const normalizeBlocks = (blocks) => blocks.map(({ place, text }) => ({ place, text: normalizeProse(text) }));

const surfaces = [
  ...trees.map(({ label, directory }) => ({
    label,
    dutyPlaces: BRIDGE_DUTY_PLACES,
    blocks: normalizeBlocks(BRIDGES.flatMap((bridge) => readBridgeBlocks({ directory, bridge }))),
  })),
  {
    label: 'kit registry',
    dutyPlaces: REGISTRY_DUTY_PLACES,
    blocks: normalizeBlocks(REGISTRY_CONTRACTS.flatMap(({ bridge, role }) =>
      collectStrings({ content: wrapperContractFor(bridge, role), place: `${bridge}${SPACE}${role}` }))),
  },
];

const findDutyBlocks = (blocks) => blocks.filter(({ text }) => text.toLowerCase().includes(QUOTE_DUTY));

describe('the duty to quote the posture banner stands in every place that owns it', () => {
  for (const { label, dutyPlaces, blocks } of surfaces) {
    it(`${label}: no role, document or help section has lost it to another`, () => {
      const heldPlaces = findDutyBlocks(blocks).map(({ place }) => place);
      assert.deepEqual(dutyPlaces.filter((place) => !heldPlaces.includes(place)), []);
    });
  }
});

describe('spec:bridge-model-report/S10 the shipped texts claim the model asked for, never the one that ran', () => {
  for (const { label, blocks } of surfaces) {
    it(`${label}: no paragraph, note or help section holds the duty without the sentence on the model asked for, a second place in one text included`, () => {
      const bareDuties = findDutyBlocks(blocks).filter(({ text }) => !holdsSentence(text, ASKED_MODEL_DUTY));
      assert.deepEqual(bareDuties.map(({ place }) => place), []);
    });

    it(`${label}: no text calls the posture of a run the actual one`, () => {
      const claims = blocks.flatMap(({ place, text }) => (text.match(ACTUAL_POSTURE) ?? []).map((claim) => ({ place, claim })));
      assert.deepEqual(claims, []);
    });
  }

  for (const { label, directory, bridge } of bridgeCopies) {
    it(`${label}: Models of ${bridge}/${SKILL_FILE} says what "on", "runs on" and "uses" mean, no other section in its place`, () => {
      const modelsSection = cutRegion(readText(directory, bridge, SKILL_FILE), MODELS_HEADING, NEXT_HEADING, `${bridge}/${SKILL_FILE}`);
      assert.ok(holdsSentence(normalizeProse(modelsSection), RUN_WORDS_DEFINITION), 'the section lacks the definition sentence');
    });
  }

  for (const { label, directory } of trees) {
    it(`${label}: models-and-flags.md says that the init event repeats the flag, and not that it names a resolved model`, () => {
      const flagsReference = normalizeProse(readText(directory, AGY_BRIDGE, FLAGS_REFERENCE));
      assert.deepEqual(
        { repeatsFlag: holdsSentence(flagsReference, INIT_EVENT_REPEATS_FLAG), namesModel: holdsSentence(flagsReference, INIT_EVENT_NAMES_MODEL) },
        { repeatsFlag: true, namesModel: false },
      );
    });
  }
});

describe('every execute-role mode of a manifest guarantees the exec posture banner', () => {
  for (const { label, directory, bridge, modes } of execModeCopies) {
    it(`${label}: ${bridge} has no execute-role mode beyond the listed ones and none without the banner`, () => {
      const { modeCatalog } = JSON.parse(readText(directory, bridge, MANIFEST_FILE));
      const execModes = modeCatalog
        .filter(({ role }) => role === EXECUTE_ROLE)
        .map((mode) => ({ key: mode.key, namesBanner: JSON.stringify(mode).includes(EXEC_BANNER_NAME) }))
        .toSorted((left, right) => left.key.localeCompare(right.key));
      assert.deepEqual(execModes, modes);
    });
  }
});
