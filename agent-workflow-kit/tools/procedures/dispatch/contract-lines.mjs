const CONTRACT_INDENT = '      ';
const DETAIL_INDENT = '        ';
const NESTED_INDENT = '          ';
const FLAG_SEPARATOR = ' ';
const continuationHeader = `${DETAIL_INDENT}round-2 delta (resume — never re-send the reviewed artifact):`;
const settingsHeader = `${DETAIL_INDENT}host settings (survive kit upgrades — set via /agent-workflow-kit bridge-settings):`;

const describeSetting = (setting) => setting.retired
  ? `${NESTED_INDENT}${setting.key} — RETIRED: recognized but arms nothing; the writer refuses --set, --unset clears an existing line`
  : `${NESTED_INDENT}${setting.key} — ${setting.allowed}`;
const describePassthrough = ({ policy, blocked, probeRelaxed }) =>
  `${DETAIL_INDENT}passthrough after '--' is ${policy}: blocked always: ${blocked.join(FLAG_SEPARATOR)}; relaxed only under CODEX_PROBE=1: ${probeRelaxed.join(FLAG_SEPARATOR)}`;
export const composeContractLines = ({ cmd: command, contract, settings }) => [
  `${CONTRACT_INDENT}${command} — driving contract (as bundled with this kit; copy-paste — \`${command} --help\` prints the same):`,
  ...contract.invocations.map((invocation) => `${DETAIL_INDENT}${invocation}`),
  ...(contract.flags ?? []).map((flag) => `${DETAIL_INDENT}${flag}`),
  ...(contract.grounding ? [`${DETAIL_INDENT}grounding: ${contract.grounding}`] : []),
  ...(contract.continue?.length ? [continuationHeader, ...contract.continue.map((line) => `${NESTED_INDENT}${line}`)] : []),
  ...(contract.passthrough ? [describePassthrough(contract.passthrough)] : []),
  ...(contract.notes ?? []).map((note) => `${DETAIL_INDENT}note: ${note}`),
  ...(settings?.length ? [settingsHeader, ...settings.map(describeSetting)] : []),
];
