// The test-support module's one door (spec script-family): the expect shim, fixture writers and deep-freeze assertion the suites use; no runtime file imports it.
export { expect } from './_expect-shim.mjs';
export { writeFixtureText, writeFixtureJson, writeFixtureDocument } from './fixture-files.mjs';
export { assertDeepFrozen } from './deep-frozen.mjs';
