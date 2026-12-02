import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BUDGET_SETTING, EMPTY, EXTRA_FLAG, FACT_TEXT, LINE_END, RESERVE_FLAG, STOP, SUCCESS, TRIM_BUDGET, USAGE_ERROR,
  TEXT_ENCODING, assertThrownRefusal, buildContext, causes, kitRoot, longFact, makeTemporaryDirectory, run,
} from '../harness.test.mjs';

const RESERVE = 17;
const LOWER_SETTING = 1000;
const ONE_BYTE = 1;
const FRACTION = 1.5;
const TEXT_SETTING = 'lots';
const NEGATIVE_SETTING = '-1';
const POSITIVE_SETTING = '+1';
const MARKER_TEXT = '\n[grounding] TRIMMED: the assembled facts exceeded the byte budget — tail dropped; tighten the sources or raise --reserve-bytes accounting.\n';
const FILL_CHARACTER = 'x';
const MULTIBYTE_CHARACTER = '\u00e9';
const REPLACEMENT_CHARACTER = '\uFFFD';
const PADDING_LENGTH = 500;
const smallBudgets = [1, 10, 40, 68, 69, 80];
const budgetPattern = /budget/i;
const refusedBudgets = [0, -1, FRACTION, NaN, '100'];
const paddedText = FILL_CHARACTER.repeat(PADDING_LENGTH);
const measureBytes = Buffer.byteLength;
const WRAPPER_PATH = 'bridges/antigravity-cli-bridge/bin/agy-review.sh';
const defaultPattern = /^AGY_MAX_PROMPT_BYTES="\$\{AGY_MAX_PROMPT_BYTES:-(\d+)\}"$/gm;
const ceilingPattern = /^AGY_ARGV_HARD_MAX=(\d+)$/gm;

const acceptedSettings = [
  ['absent', (limits) => limits.DEFAULT_MAX_PROMPT_BYTES, false],
  ['lower', () => LOWER_SETTING, true],
  ['above default', (limits) => limits.DEFAULT_MAX_PROMPT_BYTES + ONE_BYTE, true],
  ['ceiling', (limits) => limits.ARGV_HARD_MAX, true],
];
const refusedSettings = [
  ['text', () => TEXT_SETTING, causes.notInteger],
  ['negative sign', () => NEGATIVE_SETTING, causes.notInteger],
  ['positive sign', () => POSITIVE_SETTING, causes.notInteger],
  ['fraction', () => String(FRACTION), causes.notInteger],
  ['empty', () => EMPTY, causes.notInteger],
  ['above ceiling', (limits) => String(limits.ARGV_HARD_MAX + ONE_BYTE), 'single-argv ceiling'],
  ['no budget left', () => String(RESERVE), 'leaves no budget'],
];

describe('spec:grounding/S5 budget resolution subtracts reserve and enforces the ceiling', () => {
  for (const [name, chooseLimit, declared] of acceptedSettings) {
    it(name, async () => {
      const limits = await import('./budget.mjs');
      const maximum = chooseLimit(limits);
      const environment = declared ? { [BUDGET_SETTING]: String(maximum) } : {};
      assert.equal(limits.resolveBudget(environment, RESERVE), maximum - RESERVE);
    });
  }
  for (const [name, chooseSetting, cause] of refusedSettings) {
    it(name, async () => {
      const limits = await import('./budget.mjs');
      const read = () => limits.resolveBudget({ [BUDGET_SETTING]: chooseSetting(limits) }, RESERVE);
      assertThrownRefusal(read, { exitCode: USAGE_ERROR, subjects: [BUDGET_SETTING, cause] });
    });
  }
});

const readMarker = (trimToBudget) => {
  const answer = trimToBudget(paddedText, TRIM_BUDGET);
  const marker = answer.text.slice(answer.text.indexOf(LINE_END));
  assert.equal(marker, MARKER_TEXT);
  return marker;
};

const assertTrim = (answer, { payload, budget, marker, expectedText }) => {
  assert.equal(answer.text, expectedText);
  assert.ok(measureBytes(answer.text) <= budget);
  assert.equal(answer.trimmedBytes, measureBytes(payload) - Math.max(0, budget - measureBytes(marker)));
};

const cutCases = [
  ['split multibyte character', MULTIBYTE_CHARACTER, ONE_BYTE],
  ['whole replacement character', REPLACEMENT_CHARACTER, measureBytes(REPLACEMENT_CHARACTER)],
];

describe('spec:grounding/S6 byte-exact trim and one stderr report', () => {
  for (const offset of [0, ONE_BYTE]) {
    it(`untrimmed with ${offset} spare bytes`, async () => {
      const { trimToBudget } = await import('./budget.mjs');
      assert.deepEqual(trimToBudget(FACT_TEXT, measureBytes(FACT_TEXT) + offset), { text: FACT_TEXT, trimmedBytes: 0 });
    });
  }
  it('tail trim keeps the allowed prefix and entire marker', async () => {
    const { trimToBudget } = await import('./budget.mjs');
    const marker = readMarker(trimToBudget);
    const keep = TRIM_BUDGET - measureBytes(marker);
    assertTrim(trimToBudget(paddedText, TRIM_BUDGET), {
      payload: paddedText, budget: TRIM_BUDGET, marker, expectedText: paddedText.slice(0, keep) + marker,
    });
  });
  for (const budget of smallBudgets) {
    it(`marker truncated at ${budget} bytes`, async () => {
      const { trimToBudget } = await import('./budget.mjs');
      const marker = readMarker(trimToBudget);
      const prefix = [...marker].reduce((text, character) => measureBytes(text + character) <= budget && marker.startsWith(text + character) ? text + character : text, EMPTY);
      assertTrim(trimToBudget(paddedText, budget), { payload: paddedText, budget, marker, expectedText: prefix });
    });
  }
  for (const [name, character, keptBytes] of cutCases) {
    it(name, async () => {
      const { trimToBudget } = await import('./budget.mjs');
      const marker = readMarker(trimToBudget);
      const payload = FILL_CHARACTER + character + paddedText;
      const budget = measureBytes(FILL_CHARACTER) + keptBytes + measureBytes(marker);
      assertTrim(trimToBudget(payload, budget), { payload, budget, marker, expectedText: FILL_CHARACTER + marker });
    });
  }
  for (const budget of refusedBudgets) {
    it(`refuses invalid trim budget ${typeof budget} ${budget}`, async () => {
      const { trimToBudget } = await import('./budget.mjs');
      assert.throws(() => trimToBudget(FACT_TEXT, budget), { exitCode: STOP, message: budgetPattern });
    });
  }
  it('run reports the assembled, reserved and dropped bytes on one stderr line', async (testContext) => {
    const directory = makeTemporaryDirectory(testContext);
    const context = buildContext({
      workingDirectory: directory, temporaryDirectory: directory,
      environment: { [BUDGET_SETTING]: String(TRIM_BUDGET + RESERVE) },
    });
    const { trimToBudget } = await import('./budget.mjs');
    const marker = readMarker(trimToBudget);
    const dropped = measureBytes(longFact) - (TRIM_BUDGET - measureBytes(marker));
    const answer = await run([EXTRA_FLAG, longFact, RESERVE_FLAG, String(RESERVE)], context);
    assert.equal(answer.code, SUCCESS, answer.stderr);
    assert.ok(measureBytes(answer.stdout) <= TRIM_BUDGET);
    assert.ok(answer.stdout.endsWith(marker));
    assert.equal(answer.stderr, `[grounding] TRIM: assembled ${measureBytes(longFact)} bytes > budget ${TRIM_BUDGET} (${BUDGET_SETTING} minus ${RESERVE_FLAG} ${RESERVE}) — dropped ${dropped} tail bytes; the cut is marked in-band.`);
  });
});

it('spec:grounding/S7 both byte limits agree with the bundled wrapper', async () => {
  const limits = await import('./budget.mjs');
  const script = readFileSync(join(kitRoot, WRAPPER_PATH), TEXT_ENCODING);
  const patterns = [[defaultPattern, limits.DEFAULT_MAX_PROMPT_BYTES], [ceilingPattern, limits.ARGV_HARD_MAX]];
  for (const [pattern, expected] of patterns) {
    const matches = [...script.matchAll(pattern)];
    assert.equal(matches.length, 1, String(pattern));
    assert.equal(Number(matches[0][1]), expected);
  }
});
