import { compareDeclaredAttest } from '../coverage-declared/index.mjs';
import { digestOf } from '../script-priors/index.mjs';

export const ATTESTATION_NONCE_VARIABLE = 'AW_FINAL_ATTEST_NONCE';
export const ATTESTATION_FINGERPRINT_VARIABLE = 'AW_FINAL_ATTEST_FINGERPRINT';
export const ATTESTATION_BASE_VARIABLE = 'AW_FINAL_ATTEST_BASE';
export const ATTESTATION_DECLARED_VARIABLE = 'AW_FINAL_ATTEST_DECLARED';
export const ATTESTATION_VARIABLES = Object.freeze([ATTESTATION_NONCE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE, ATTESTATION_DECLARED_VARIABLE]);
export const NO_BYTES_NO_VERDICT = 'no lcov bytes were read at the checked path, so no verdict could be issued — a run that read nothing certifies nothing; if no gate produces the file, declare a coverage PRODUCER beside the checker (references/modes/gates.md names the exact form)';
export const ATTESTING = 'attesting';
const WITHHELD = 'withheld';
export const REFUSED = 'refused';
const NO_CONTEXT_STEM = 'no final-run attestation context — a verdict is issued only inside the run that owns the lcov (run-gates.mjs --final); findings ';
const INFORMATIONAL_SUFFIX = ' are informational';
export const FINDINGS_BELOW = 'below';
export const FINDINGS_ABOVE = 'above';
const STRING_TYPE = 'string';
const UNKNOWN_FINGERPRINT = 'the attestation context cannot be verified — this tree has no computable fingerprint';
const NO_ATTEMPT = 'the attestation context matches no recorded final-run attempt — the evidence store lost or never received the start record; re-run run-gates.mjs --final';
const FINAL_START_KIND = 'final-start';
const IDENTITY_PREFIX_LENGTH = 12;
const UNBORN = 'unborn';
const EMPTY_TEXT = '';
const LINE_FEED = '\n';
const START_INDEX = 0;

// Newline separation is unambiguous: the commitment fields are hex or empty.
export const composeCommitment = ({ nonce, fingerprint, base }) => digestOf([nonce, fingerprint, base ?? EMPTY_TEXT].join(LINE_FEED));

export const removeAttestationVariables = (environment) =>
  Object.fromEntries(Object.entries(environment).filter(([name]) => !ATTESTATION_VARIABLES.includes(name)));

export const composeNoContextReason = (findingsPlace) => NO_CONTEXT_STEM + findingsPlace + INFORMATIONAL_SUFFIX;

const describeIdentity = (fingerprint, base) =>
  `${fingerprint.slice(START_INDEX, IDENTITY_PREFIX_LENGTH)}…@${base.slice(START_INDEX, IDENTITY_PREFIX_LENGTH) || UNBORN}`;

const refuseAttestation = (refusal) => ({ kind: REFUSED, refusal });

export const judgeAttestation = ({ environment, records, fingerprint, base, declared }) => {
  const nonce = environment[ATTESTATION_NONCE_VARIABLE];
  if (typeof nonce !== STRING_TYPE || nonce === EMPTY_TEXT) return { kind: WITHHELD };
  const passedFingerprint = environment[ATTESTATION_FINGERPRINT_VARIABLE] ?? EMPTY_TEXT;
  const passedBase = environment[ATTESTATION_BASE_VARIABLE] ?? EMPTY_TEXT;
  if (fingerprint === null || fingerprint === undefined) return refuseAttestation(UNKNOWN_FINGERPRINT);
  const currentBase = base ?? EMPTY_TEXT;
  if (passedFingerprint !== fingerprint || passedBase !== currentBase) {
    return refuseAttestation(`the tree MOVED under the final run (the attestation context describes ${describeIdentity(passedFingerprint, passedBase)}, this tree is ${describeIdentity(fingerprint, currentBase)}) — a gate changed the working tree after the suite produced the lcov; re-run run-gates.mjs --final`);
  }
  const comparison = compareDeclaredAttest(environment[ATTESTATION_DECLARED_VARIABLE], declared);
  if (!comparison.accepted) {
    return refuseAttestation(`the declared coverage list is not the one the final run started with (${comparison.handed} handed, ${comparison.read} read); re-run run-gates.mjs --final`);
  }
  const commitment = composeCommitment({ nonce, fingerprint, base: currentBase });
  if (!records.some((record) => record.kind === FINAL_START_KIND && record.attempt === commitment)) return refuseAttestation(NO_ATTEMPT);
  return { kind: ATTESTING };
};
