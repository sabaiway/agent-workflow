import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ORCHESTRATION_FILE, UTF8, referencesRoot } from './canon-text.test.mjs';

const orchestration = readFileSync(join(referencesRoot, ORCHESTRATION_FILE), UTF8);
const COST_LANE_TOKENS = Object.freeze([
  'forbidden lane downgrade', 'vehicle mandate a host cannot satisfy', 'stay at the frontier lane',
  'no deterministic gate classifies a dispatch', 'unbatched writer scatter', 'host-diff', 'nested inside a harness sandbox',
]);

it('the orchestration.md §5 canon carries the cost-lane tokens the kit advisor paraphrases', () => {
  for (const token of COST_LANE_TOKENS) assert.ok(orchestration.includes(token), `orchestration.md carries the "${token}" canon token`);
});
