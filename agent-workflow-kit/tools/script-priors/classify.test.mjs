import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readLastFlatBody } from '../../../scripts/testing/flat-release.mjs';
import { classifyDeployedScript, digestOf } from './classify.mjs';

const SCHEMA_PATH = 'spec-schema/spec-schema.mjs';
const MARKDOWN_PATH = 'shared/markdown-blocks.mjs';
const FLAT_SCHEMA_NAME = 'spec-schema.mjs';
const FLAT_MARKDOWN_NAME = 'markdown-blocks.mjs';
const UNLISTED_PATH = 'unlisted/not-shipped.mjs';
const CURRENT = 'current';
const PRIOR = 'prior';
const CUSTOM = 'custom';
const FIRST_BYTE = 0;
const LAST_BYTE_DISTANCE = 1;
const BYTE_FLIP = 0x01;
const TRAILING_BYTE_FLIPS = Object.freeze([0x80, 0x81]);
const TEXT_ENCODING = 'utf8';
const REPLACEMENT_CHARACTER = '\uFFFD';
const UNSHIPPED_TEXT = 'not a shipped script body\n';
const DIGEST_INPUT = 'abc';
const EXPECTED_DIGEST = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

const bundleDirectory = new URL('../../references/scripts/', import.meta.url);
const readBundledBody = (path) => readFileSync(new URL(path, bundleDirectory));

const flipByte = (bytes, { offset, mask }) => {
  const flippedBytes = Buffer.from(bytes);
  flippedBytes[offset] ^= mask;
  return flippedBytes;
};

describe('spec:script-priors/S2 — classification by manifest path over raw bytes', () => {
  const schemaBody = readLastFlatBody(FLAT_SCHEMA_NAME);
  const markdownBody = readLastFlatBody(FLAT_MARKDOWN_NAME);
  const schemaInput = { path: SCHEMA_PATH, bundleBytes: readBundledBody(SCHEMA_PATH) };
  const markdownInput = { path: MARKDOWN_PATH, bundleBytes: readBundledBody(MARKDOWN_PATH) };
  const flippedBody = flipByte(markdownBody, { offset: FIRST_BYTE, mask: BYTE_FLIP });
  const trailingFlips = TRAILING_BYTE_FLIPS.map((mask) => flipByte(markdownBody, { offset: markdownBody.length - LAST_BYTE_DISTANCE, mask }));
  const [firstTrailingFlip, secondTrailingFlip] = trailingFlips;
  const unshippedBody = Buffer.from(UNSHIPPED_TEXT);
  const cases = [
    { name: 'bundled schema at its manifest path is current', input: { ...schemaInput, deployedBytes: Buffer.from(schemaInput.bundleBytes) }, expected: CURRENT },
    { name: 'last-flat schema at its kit-folder path is prior by default', input: { ...schemaInput, deployedBytes: schemaBody }, expected: PRIOR },
    { name: 'last-flat markdown at its kit-folder path is prior by default', input: { ...markdownInput, deployedBytes: markdownBody }, expected: PRIOR },
    { name: 'cataloged markdown at another manifest path is custom', input: { ...schemaInput, deployedBytes: markdownBody }, expected: CUSTOM },
    { name: 'cataloged markdown under its flat name is custom', input: { ...markdownInput, path: FLAT_MARKDOWN_NAME, deployedBytes: markdownBody }, expected: CUSTOM },
    { name: 'cataloged markdown at an unlisted path is custom', input: { ...markdownInput, path: UNLISTED_PATH, deployedBytes: markdownBody }, expected: CUSTOM },
    { name: 'one flipped byte of cataloged markdown is custom', input: { ...markdownInput, deployedBytes: flippedBody }, expected: CUSTOM },
    ...trailingFlips.map((deployedBytes, index) => ({
      name: `lossy trailing flip ${TRAILING_BYTE_FLIPS[index]} is custom`, input: { ...markdownInput, deployedBytes }, expected: CUSTOM,
    })),
    {
      name: 'a deployed body that decodes like the bundle but differs in bytes is custom',
      input: { ...markdownInput, bundleBytes: firstTrailingFlip, deployedBytes: secondTrailingFlip }, expected: CUSTOM,
    },
    { name: 'a cataloged body equal to the bundle is current', input: { ...markdownInput, bundleBytes: Buffer.from(markdownBody), deployedBytes: markdownBody }, expected: CURRENT },
    { name: 'an empty injected catalog makes a shipped body custom', input: { ...markdownInput, deployedBytes: markdownBody, catalog: [] }, expected: CUSTOM },
    {
      name: 'an injected row makes unshipped bytes prior at its path',
      input: { ...markdownInput, deployedBytes: unshippedBody, catalog: [{ path: MARKDOWN_PATH, sha256: digestOf(unshippedBody) }] },
      expected: PRIOR,
    },
  ];

  for (const { name, input, expected } of cases) {
    it(name, () => {
      const deployedBytes = Buffer.from(input.deployedBytes);
      const bundleBytes = Buffer.from(input.bundleBytes);
      const deployedBefore = Buffer.from(deployedBytes);
      const bundleBefore = Buffer.from(bundleBytes);
      assert.equal(classifyDeployedScript({ ...input, deployedBytes, bundleBytes }), expected);
      assert.ok(deployedBytes.equals(deployedBefore), 'deployed bytes changed');
      assert.ok(bundleBytes.equals(bundleBefore), 'bundled bytes changed');
    });
  }

  it('trailing flips that decode to the same replacement text keep distinct digests', () => {
    const decodedText = firstTrailingFlip.toString(TEXT_ENCODING);
    assert.ok(decodedText.endsWith(REPLACEMENT_CHARACTER));
    assert.equal(decodedText, secondTrailingFlip.toString(TEXT_ENCODING));
    assert.notEqual(digestOf(firstTrailingFlip), digestOf(secondTrailingFlip));
  });

  it('digestOf returns the known sha256 of abc', () => {
    assert.equal(digestOf(Buffer.from(DIGEST_INPUT)), EXPECTED_DIGEST);
  });
});
