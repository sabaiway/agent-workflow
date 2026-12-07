import { it } from 'node:test';
import assert from 'node:assert/strict';
import {
  judgeAttestation, REFUSED, ATTESTATION_NONCE_VARIABLE, ATTESTATION_FINGERPRINT_VARIABLE, ATTESTATION_BASE_VARIABLE,
} from './attestation.mjs';

const NONCE = 'n';
const FINGERPRINT = 'f';
const BASE = 'b';
const NO_FINGERPRINT_PATTERN = /no computable fingerprint/;

it('an UNDECIDABLE identity refuses rather than attesting (the seam the CLI cannot reach)', () => {
  const attestationDecision = judgeAttestation({
    environment: { [ATTESTATION_NONCE_VARIABLE]: NONCE, [ATTESTATION_FINGERPRINT_VARIABLE]: FINGERPRINT, [ATTESTATION_BASE_VARIABLE]: BASE },
    records: [], fingerprint: null, base: null,
  });
  assert.equal(attestationDecision.kind, REFUSED);
  assert.match(attestationDecision.refusal, NO_FINGERPRINT_PATTERN);
});
