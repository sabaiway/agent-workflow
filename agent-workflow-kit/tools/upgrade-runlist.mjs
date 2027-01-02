// The registry imports vocabulary alone so a read-only consumer never reaches a writer.
import { RELAYED_ENSURE_TOKENS } from './ensure-vocabulary.mjs';

const SKILL_DIRECTORY = '${CLAUDE_SKILL_DIR}';
const TOOL_DIRECTORY = `${SKILL_DIRECTORY}/tools`;
const NODE_COMMAND = 'node';
const TOOL_COMMAND = `${NODE_COMMAND} ${TOOL_DIRECTORY}`;

export const UPGRADE_RUNLIST = Object.freeze([
  Object.freeze({
    id: 'entry-block',
    command: `${TOOL_COMMAND}/inject-methodology.mjs reconcile <project>/AGENTS.md`,
    consent: null,
    outcomes: Object.freeze(['added', 'already current', 'written', 'refused', 'STOP']),
  }),
  Object.freeze({
    id: 'footprint',
    command: `${TOOL_COMMAND}/hide-footprint.mjs --dir <project> --reconcile --dry-run`,
    consent: 'ambiguous → ask the user which it is; hidden → the conditional re-run without --dry-run (surfaced paths ask per bootstrap step 9)',
    outcomes: Object.freeze(['visible', 'ambiguous', 'hidden']),
  }),
  Object.freeze({
    id: 'configs',
    command: `${TOOL_COMMAND}/ensure-configs.mjs --reconcile --cwd <project>`,
    consent: null,
    outcomes: RELAYED_ENSURE_TOKENS,
  }),
  Object.freeze({
    id: 'gates-migration',
    command: `${NODE_COMMAND} ${SKILL_DIRECTORY}/references/scripts/gates/migrate-gates.mjs --kit-tools ${TOOL_DIRECTORY} --cwd <project> --apply`,
    consent: "the coverage-check add alone: on the user's explicit yes, run its printed OFFER line, the same command with --apply --add-checker",
    outcomes: Object.freeze(['SWITCH', 'EXTEND', 'REMOVE', 'KEPT', 'CUSTOMIZED', 'OFFER']),
  }),
  Object.freeze({
    id: 'kit-lint',
    command: `${TOOL_COMMAND}/kit-lint-adopt/cli.mjs --refresh --cwd <project>`,
    consent: "preview first — only when it answers changed: on an explicit yes, where an install line stands, keep package.json and every root lockfile of the project's package manager, "
      + "run that line once outside the sandbox and, only if it exited 0, its printed check, where one stands; after a failed install or a red check put the kept files back "
      + "(after a red check, and only once every one is back and verified byte for byte, run the project's own install), leave the item pending and run no apply; otherwise re-run with --refresh --apply",
    outcomes: Object.freeze(['not adopted', 'current', 'changed', 'refreshed', 'declined', 'stopped']),
  }),
  Object.freeze({
    id: 'bridges',
    command: `${TOOL_COMMAND}/setup-backends.mjs --refresh-placed`,
    consent: null,
    outcomes: Object.freeze([
      'refreshed',
      'already current',
      'skipped',
      'not placed',
      'newer than the bundle',
      'unsupported host',
      'skipped-readonly',
      'could not refresh',
    ]),
  }),
  Object.freeze({
    id: 'tier',
    command: `${TOOL_COMMAND}/tier-preview.mjs --cwd <project>`,
    consent: 'preview first — on an explicit yes re-run with --apply and run every other offered line with --apply; on an explicit no re-run with --decline',
    outcomes: Object.freeze(['present', 'offered', 'declined', 'undecidable', 'applied', 'recorded', 'refused']),
  }),
  Object.freeze({
    id: 'bridge-settings',
    command: `${TOOL_COMMAND}/bridge-settings.mjs --reconcile`,
    consent: null,
    outcomes: Object.freeze(['ok', 'absent', 'flagged', 'duplicates', 'unusable']),
  }),
  Object.freeze({
    id: 'plans',
    command: `${TOOL_COMMAND}/plan-approval/cli.mjs report --cwd <project>`,
    consent: null,
    outcomes: Object.freeze(['ACCEPT', 'REFUSE', 'ERROR', 'no plan in flight']),
  }),
]);
