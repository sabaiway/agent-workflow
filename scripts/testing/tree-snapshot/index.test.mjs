import assert from 'node:assert/strict';
import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { describe, it } from 'node:test';
import { makeTemporaryDirectory } from '../repository-builders/index.mjs';
import { snapshotTree } from './index.mjs';

const FILE_NAME = 'file';
const FOLDER_NAME = 'folder';
const NESTED_TEXT = 'other';
const LINK_NAME = 'reference';
const UNDECODABLE_LINK_NAME = 'unreadable';
const linkTarget = posix.join(FOLDER_NAME, FILE_NAME);
const UNDECODABLE_BYTE = 0xff;
const EXPECTED_SNAPSHOT = Object.freeze([
  'file\tfile\ta8100ae6aa1940d0b663bb31cd466142ebbdbd5187131b92d93818987832eb89',
  'folder\tdirectory',
  'folder/file\tfile\td9298a10d1b0735837dc4bd85dac641b0f3cef27a47e5d53a54f2f3f5b2fcffa',
  'reference\tlink\t89881aaf055ceb316020277a042fb6ab0844a7b6e965dd24c0831e7029749eb1',
  'unreadable\tlink\ta8100ae6aa1940d0b663bb31cd466142ebbdbd5187131b92d93818987832eb89',
]);

describe('the snapshot of a folder', () => {
  it('gives each entry its path, its kind and the digest of a file\'s own bytes or of a link\'s target bytes, a link never followed', (context) => {
    const root = makeTemporaryDirectory(context);
    const undecodableBytes = Buffer.from([UNDECODABLE_BYTE]);
    mkdirSync(join(root, FOLDER_NAME));
    symlinkSync(linkTarget, join(root, LINK_NAME));
    symlinkSync(undecodableBytes, join(root, UNDECODABLE_LINK_NAME));
    writeFileSync(join(root, FOLDER_NAME, FILE_NAME), NESTED_TEXT);
    writeFileSync(join(root, FILE_NAME), undecodableBytes);
    assert.deepEqual(snapshotTree(root), EXPECTED_SNAPSHOT);
  });
});
