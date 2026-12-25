import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { REVIEW_CMD_ALIASES } from './carriers.mjs';
import { KNOWN_BACKENDS } from './detect-backends.mjs';
import {
  addReviewer,
  bridgeMembersOf,
  expandShorthand,
  lensMembersOf,
  obligationsOf,
  parseSlotToken,
  removeReviewer,
  validateRoster,
} from './review-roster.mjs';
import {
  activeLineCell,
  deriveLensTemplate,
  lensVehicleSpec,
  remedyFor,
  resolveRoster,
  rosterLabel,
  skippedLine,
} from './review-roster-resolve.mjs';
import { persistedLensStems, renderRosterPreview } from './set-recipe-roster.mjs';

const CODEX = 'codex-review';
const AGY = 'agy-review';
const BARE_LENS = 'review-lens';
const FAMILY_LENS = 'review-lens:opus:high';

const PARSED_MEMBERS = Object.freeze([
  Object.freeze(['a bridge by its receipt id', Object.freeze({
    member: 'codex-review', instrument: 'codex-review', kind: 'bridge', stem: 'codex',
    model: null, effort: null, template: null, derived: false,
  })]),
  Object.freeze(['a lens derived for a model family', Object.freeze({
    member: 'review-lens:opus:high', instrument: 'review-lens', kind: 'lens', stem: 'review-lens-opus-high',
    model: 'opus', effort: 'high', template: 'review-lens', derived: true,
  })]),
  Object.freeze(['a lens derived for an exact model id, every hyphen of the id kept', Object.freeze({
    member: 'review-lens:claude-opus-5-6:high', instrument: 'review-lens', kind: 'lens',
    stem: 'review-lens-claude-opus-5-6-high',
    model: 'claude-opus-5-6', effort: 'high', template: 'review-lens', derived: true,
  })]),
  Object.freeze(['a bare hand-written lens, with no bundled template', Object.freeze({
    member: 'my-review-lens', instrument: 'my-review-lens', kind: 'lens', stem: 'my-review-lens',
    model: null, effort: null, template: null, derived: false,
  })]),
]);

const TOKEN_REFUSAL = 'has an invalid model or effort token: the token becomes a file name, so a model is lower-case letters, digits and single hyphens, and an effort is lower-case letters and digits';

const refusedRosters = Object.freeze([
  Object.freeze(['a bridge with a model and an effort', Object.freeze(['codex-review:opus:high']), 'bridge member "codex-review" takes no suffix']),
  Object.freeze(['a bridge with one token, never as a lens lacking its effort', Object.freeze(['codex-review:opus']), 'bridge member "codex-review" takes no suffix']),
  Object.freeze(['a lens with one token', Object.freeze(['review-lens:opus']), 'member "review-lens:opus" must be a bare stem or carry both model and effort']),
  Object.freeze(['a lens with three tokens', Object.freeze(['review-lens:opus:high:extra']), 'member "review-lens:opus:high:extra" must be a bare stem or carry both model and effort']),
  Object.freeze(['a stem with a capital', Object.freeze(['Review-Lens']), 'member instrument "Review-Lens" is not a slug']),
  Object.freeze(['a derived lens with no bundled template', Object.freeze(['other-lens:opus:high']), 'derived member "other-lens:opus:high" has no bundled lens template']),
  Object.freeze(['a member that is no string', Object.freeze([42]), 'every member must be a non-empty string']),
  Object.freeze(['an empty model token', Object.freeze(['review-lens::high']), `member "review-lens::high" ${TOKEN_REFUSAL}`]),
  Object.freeze(['an empty effort token', Object.freeze(['review-lens:opus:']), `member "review-lens:opus:" ${TOKEN_REFUSAL}`]),
  Object.freeze(['a model token with a dot', Object.freeze(['review-lens:claude-opus-5.6:high']), `member "review-lens:claude-opus-5.6:high" ${TOKEN_REFUSAL}`]),
  Object.freeze(['a model token with a capital', Object.freeze(['review-lens:Opus:high']), `member "review-lens:Opus:high" ${TOKEN_REFUSAL}`]),
  Object.freeze(['a model token with a double hyphen', Object.freeze(['review-lens:claude--opus:high']), `member "review-lens:claude--opus:high" ${TOKEN_REFUSAL}`]),
  Object.freeze(['an effort token with a hyphen, which the model token alone takes', Object.freeze(['review-lens:opus:extra-high']), `member "review-lens:opus:extra-high" ${TOKEN_REFUSAL}`]),
  Object.freeze(['an effort token with a capital', Object.freeze(['review-lens:opus:High']), `member "review-lens:opus:High" ${TOKEN_REFUSAL}`]),
  Object.freeze(['two members of one resolved stem', Object.freeze(['review-lens:opus:high', 'review-lens-opus-high']), 'duplicate resolved stem "review-lens-opus-high"']),
  Object.freeze(['a model token ending with a hyphen', Object.freeze(['review-lens:opus-:high']), `member "review-lens:opus-:high" ${TOKEN_REFUSAL}`]),
  Object.freeze(['a member its own iterator hides', Object.freeze(Object.assign([42], { [Symbol.iterator]: () => [BARE_LENS].values() })), 'every member must be a non-empty string']),
  Object.freeze(['a member its prototype lends', Object.freeze(Object.setPrototypeOf(new Array(1), Object.assign([], [BARE_LENS]))), 'every member must be a non-empty string']),
  Object.freeze(['a hole in place of a member', Object.freeze(new Array(1)), 'every member must be a non-empty string']),
  Object.freeze(['an empty array', Object.freeze([]), 'array must not be empty']),
]);

const SHORTHAND_EXPANSIONS = Object.freeze([
  Object.freeze(['solo', 'to no member', Object.freeze({ lossless: true, members: Object.freeze([]) })]),
  Object.freeze(['council', 'to both bridges in order', Object.freeze({ lossless: true, members: Object.freeze(['codex-review', 'agy-review']) })]),
  Object.freeze(['reviewed', 'to no roster, since either bridge fits it', Object.freeze({ lossless: false, members: null })]),
  Object.freeze(['bogus', 'to no roster, since it is no shorthand', Object.freeze({ lossless: false, members: null })]),
]);

describe('the member grammar and the shorthands (spec:review-roster/S1)', () => {
  for (const [title, parsed] of PARSED_MEMBERS) {
    it(`parses ${title}`, () => assert.deepEqual(parseSlotToken(parsed.member), parsed));
  }

  for (const [title, roster, reason] of refusedRosters) {
    it(`refuses ${title}`, () => {
      assert.throws(() => validateRoster(roster), { message: `review roster: ${reason}` });
    });
  }

  for (const [shorthand, title, expansion] of SHORTHAND_EXPANSIONS) {
    it(`expands ${shorthand} ${title}`, () => {
      assert.deepEqual(expandShorthand(shorthand), expansion);
    });
  }
});

const ROSTER_OBLIGATIONS = Object.freeze([
  Object.freeze(['a roster of a lens and a bridge obliges the bridge alone', Object.freeze([FAMILY_LENS, CODEX]), Object.freeze({
    recipe: 'reviewed', backends: Object.freeze(['codex']), minShip: 1, perBackend: true,
  })]),
  Object.freeze(['a roster of a lens alone obliges nothing', Object.freeze([BARE_LENS]), Object.freeze({
    recipe: 'solo', backends: Object.freeze([]), minShip: 0, perBackend: false,
  })]),
]);

const reviewerChanges = Object.freeze([
  Object.freeze({ title: 'appends to an array', change: addReviewer, slotValue: Object.freeze([CODEX]), member: BARE_LENS, expectedRoster: Object.freeze(['codex-review', 'review-lens']) }),
  Object.freeze({ title: 'removes from an array', change: removeReviewer, slotValue: Object.freeze([CODEX, BARE_LENS]), member: CODEX, expectedRoster: Object.freeze(['review-lens']) }),
  Object.freeze({ title: 'appends to the expanded council', change: addReviewer, slotValue: 'council', member: BARE_LENS, expectedRoster: Object.freeze(['codex-review', 'agy-review', 'review-lens']) }),
  Object.freeze({ title: 'appends to the expanded solo', change: addReviewer, slotValue: 'solo', member: AGY, expectedRoster: Object.freeze(['agy-review']) }),
  Object.freeze({ title: 'removes nothing from solo, no last member refused', change: removeReviewer, slotValue: 'solo', member: AGY, expectedRoster: Object.freeze([]) }),
]);

const refusedCalls = Object.freeze([
  Object.freeze(['adding to reviewed', () => addReviewer('reviewed', BARE_LENS), 'reviewed has no lossless roster expansion']),
  Object.freeze(['removing the last member', () => removeReviewer([CODEX], CODEX), 'removing the last member requires the solo shorthand']),
  Object.freeze(['the obligations of a shorthand never expanded', () => obligationsOf('council'), 'value must be an array']),
]);

describe('the members, the obligations and the reviewer changes of a roster', () => {
  it('bridgeMembersOf names the bridges and leaves the lens out', () => {
    assert.deepEqual(bridgeMembersOf([FAMILY_LENS, CODEX]), ['codex-review']);
  });

  it('lensMembersOf reads the review slots of a whole config and leaves the bridge out', () => {
    assert.deepEqual(lensMembersOf({ 'plan-authoring': { review: [FAMILY_LENS, CODEX] } }), ['review-lens:opus:high']);
  });

  for (const [title, roster, obligations] of ROSTER_OBLIGATIONS) {
    it(title, () => assert.deepEqual(obligationsOf(roster), obligations));
  }

  for (const { title, change, slotValue, member, expectedRoster } of reviewerChanges) {
    it(`${change.name} ${title}, the given value unchanged`, () => {
      const givenValue = structuredClone(slotValue);
      assert.deepEqual(change(givenValue, member), expectedRoster);
      assert.deepEqual(givenValue, slotValue);
    });
  }

  for (const [title, call, reason] of refusedCalls) {
    it(`refuses ${title}`, () => assert.throws(call, { message: `review roster: ${reason}` }));
  }

  it('REVIEW_CMD_ALIASES holds the two review commands, each with its backend and receipt id', () => {
    assert.deepEqual(REVIEW_CMD_ALIASES, {
      'codex-review': { backend: 'codex-cli-bridge', receiptId: 'codex' },
      'agy-review': { backend: 'antigravity-cli-bridge', receiptId: 'agy' },
    });
  });

  it('the backend registry offers no review command REVIEW_CMD_ALIASES lacks or gives to another backend', () => {
    const registryCommands = KNOWN_BACKENDS.filter((backend) => backend.roleCmds?.review).map((backend) => [backend.roleCmds.review, backend.name]);
    assert.deepEqual(new Map(Object.entries(REVIEW_CMD_ALIASES).map(([command, { backend }]) => [command, backend])), new Map(registryCommands));
  });
});

const REMEDIES = Object.freeze([
  Object.freeze(['a missing skill', Object.freeze({ readiness: 'needs-skill' }), 'bridge skill not installed — run /agent-workflow-kit setup']),
  Object.freeze(['a missing skill with a local hint', Object.freeze({ readiness: 'needs-skill', setupHint: Object.freeze({ local: '/x/SKILL.md' }) }), 'bridge skill not installed — /x/SKILL.md']),
  Object.freeze(['a missing CLI with a link', Object.freeze({ readiness: 'needs-cli', setupHint: Object.freeze({ url: 'https://x.invalid' }) }), 'the CLI is not installed — https://x.invalid']),
  Object.freeze(['a missing CLI', Object.freeze({ readiness: 'needs-cli' }), 'the CLI is not installed']),
  Object.freeze(['missing credentials', Object.freeze({ readiness: 'needs-credentials' }), 'not signed in (credentials missing)']),
  Object.freeze(['a wrapper not on PATH', Object.freeze({ readiness: 'degraded' }), 'wrapper not on PATH — run /agent-workflow-kit setup']),
  Object.freeze(['a state with no remedy of its own', Object.freeze({ readiness: 'other-state' }), 'other-state']),
  Object.freeze(['an entry with no state', Object.freeze({}), 'bridge readiness unavailable']),
]);

const surveyPlacedLens = (vehicle) => ({
  state: 'placed', reason: null, rel: `.claude/agents/${vehicle.stem}.md`, model: 'opus', effort: 'high',
});

const resolvedRosters = Object.freeze([
  Object.freeze(['a ready bridge with no posture and a surveyed lens with its own', Object.freeze({
    value: Object.freeze([CODEX, BARE_LENS]),
    readiness: Object.freeze([Object.freeze({ name: 'codex-cli-bridge', readiness: 'ready' })]),
    surveyLens: surveyPlacedLens,
  }), Object.freeze([
    Object.freeze({ member: 'codex-review', stem: 'codex', kind: 'bridge', state: 'ready', reason: null, posture: null }),
    Object.freeze({ member: 'review-lens', stem: 'review-lens', kind: 'lens', state: 'placed', reason: null, posture: 'model=opus effort=high' }),
  ])]),
  Object.freeze(['a lens nobody surveyed, never as a missing one', Object.freeze({ value: Object.freeze([BARE_LENS]) }), Object.freeze([
    Object.freeze({ member: 'review-lens', stem: 'review-lens', kind: 'lens', state: 'unsurveyed', reason: null, posture: null }),
  ])]),
  Object.freeze(['a bridge the detector does not list, as a missing skill with its remedy', Object.freeze({ value: Object.freeze([AGY]), readiness: Object.freeze([]) }), Object.freeze([
    Object.freeze({
      member: 'agy-review', stem: 'agy', kind: 'bridge', state: 'needs-skill',
      reason: 'bridge skill not installed — run /agent-workflow-kit setup', posture: null,
    }),
  ])]),
]);

const LABELLED_ROSTER = Object.freeze([Object.freeze({ member: CODEX, state: 'ready' }), Object.freeze({ member: BARE_LENS, state: 'missing' })]);
const SKIPPED_ROW = Object.freeze({ state: 'needs-credentials', reason: 'not signed in (credentials missing)' });
const QUOTED_APPLY_LINE = "to place it, run exactly: node x.mjs --apply --cwd '/repo (backup)'";

describe('the resolved roster, its remedies and its wording', () => {
  for (const [title, entry, remedy] of REMEDIES) {
    it(`remedyFor words ${title}`, () => assert.equal(remedyFor(entry), remedy));
  }

  for (const [title, rosterInput, rows] of resolvedRosters) {
    it(`resolveRoster answers ${title}`, () => assert.deepEqual(resolveRoster(rosterInput), rows));
  }

  it('lensVehicleSpec names the derived vehicle of a member', () => {
    assert.deepEqual(lensVehicleSpec(FAMILY_LENS), {
      stem: 'review-lens-opus-high', template: 'review-lens', model: 'opus', effort: 'high',
      tools: 'read-only', derived: true,
    });
  });

  it('deriveLensTemplate replaces the name, the model and the effort and no other line', () => {
    const template = '---\nname: review-lens\nmodel: sonnet\neffort: medium\ntools: Read\n---\nbody\n';
    assert.equal(
      deriveLensTemplate(template, { stem: 'review-lens-opus-high', model: 'opus', effort: 'high', derived: true }),
      '---\nname: review-lens-opus-high\nmodel: opus\neffort: high\ntools: Read\n---\nbody\n',
    );
  });

  it('rosterLabel states only a member that is not ready', () => {
    assert.equal(rosterLabel(LABELLED_ROSTER), 'codex-review + review-lens (missing)');
  });

  it('activeLineCell puts the label in brackets', () => {
    assert.equal(activeLineCell(LABELLED_ROSTER), '[codex-review + review-lens (missing)]');
  });

  it("skippedLine gives the row's own reason where no remedy is handed in", () => {
    assert.equal(skippedLine(SKIPPED_ROW), 'skipped this round — needs-credentials: not signed in (credentials missing)');
  });

  it('skippedLine hands a remedy through untouched, its shell quotes kept', () => {
    assert.equal(
      skippedLine(SKIPPED_ROW, QUOTED_APPLY_LINE),
      "skipped this round — needs-credentials: to place it, run exactly: node x.mjs --apply --cwd '/repo (backup)'",
    );
  });
});

const DERIVED_MEMBER = 'review-lens:opus:xhigh';
const DERIVED_STEM = 'review-lens-opus-xhigh';
const AGENTS_APPLY = 'node cheap-agents.mjs --apply --cwd /p';
const DERIVED_CHANGE_LINE = '  plan-execution.review: solo → ["review-lens:opus:xhigh"]';
const DERIVED_APPLY_LINE = '      ↳ review-lens:opus:xhigh: skipped this round — missing: to place it, run exactly: node cheap-agents.mjs --apply --cwd /p';
const AFTER_WRITE_LINE = '        after --write — the agents writer derives this lens from what docs/ai/orchestration.json names';
const GATE_LINE = '      gate: solo [] → solo []';

const buildMissingLensRow = (from, member) => {
  const { stem } = parseSlotToken(member);
  return {
    activity: 'plan-execution',
    slot: 'review',
    from,
    to: [member],
    beforeValue: from,
    afterValue: [member],
    changed: !Array.isArray(from),
    named: new Set([stem]),
    roster: [{ member, stem, kind: 'lens', state: 'missing', reason: null, posture: null }],
  };
};

const previews = Object.freeze([
  Object.freeze(['a derived lens the config does not name yet waits for --write', Object.freeze({
    from: 'solo', member: DERIVED_MEMBER, makeOptions: () => ({}),
  }), Object.freeze([DERIVED_CHANGE_LINE, DERIVED_APPLY_LINE, AFTER_WRITE_LINE, GATE_LINE])]),
  Object.freeze(['a bundled lens is placed whatever the config names', Object.freeze({
    from: 'solo', member: BARE_LENS, makeOptions: () => ({}),
  }), Object.freeze([
    '  plan-execution.review: solo → ["review-lens"]',
    '      ↳ review-lens: skipped this round — missing: to place it, run exactly: node cheap-agents.mjs --apply --cwd /p',
    GATE_LINE,
  ])]),
  Object.freeze(['a derived lens this slot already names waits for nothing', Object.freeze({
    from: Object.freeze([DERIVED_MEMBER]), member: DERIVED_MEMBER, makeOptions: () => ({}),
  }), Object.freeze(['  plan-execution.review: already ["review-lens:opus:xhigh"] (no change)', DERIVED_APPLY_LINE, GATE_LINE])]),
  Object.freeze(['a derived lens another slot already names waits for nothing', Object.freeze({
    from: 'solo', member: DERIVED_MEMBER, makeOptions: () => ({ persistedLenses: new Set([DERIVED_STEM]) }),
  }), Object.freeze([DERIVED_CHANGE_LINE, DERIVED_APPLY_LINE, GATE_LINE])]),
  Object.freeze(['a derived lens the run has just written waits for nothing', Object.freeze({
    from: 'solo', member: DERIVED_MEMBER, makeOptions: () => ({ wrote: true }),
  }), Object.freeze([DERIVED_CHANGE_LINE, DERIVED_APPLY_LINE, GATE_LINE])]),
]);

const PERSISTED_STEMS = Object.freeze([
  Object.freeze(['a derived member by its stem', DERIVED_MEMBER, Object.freeze(['review-lens-opus-xhigh'])]),
  Object.freeze(['no bare stem, which the agents writer derives from nothing', DERIVED_STEM, Object.freeze([])]),
]);

describe('the preview of a lens that is not on disk', () => {
  for (const [title, { from, member, makeOptions }, lines] of previews) {
    it(title, () => {
      const row = buildMissingLensRow(from, member);
      assert.equal(renderRosterPreview(row, { agentsApply: AGENTS_APPLY, ...makeOptions() }), lines.join('\n'));
    });
  }

  for (const [title, member, stems] of PERSISTED_STEMS) {
    it(`persistedLensStems holds ${title}`, () => {
      assert.deepEqual(persistedLensStems({ 'plan-authoring': { review: [member] } }), new Set(stems));
    });
  }
});
