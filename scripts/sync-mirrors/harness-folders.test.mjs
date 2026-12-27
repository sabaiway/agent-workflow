import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { writeFixtureText } from '../../agent-workflow-kit/references/scripts/test-support/index.mjs';
import { LINK_LOOP_CODE, freezeTable, makeRoot } from './fixture.mjs';
import { findConfigFolder, listSegmentsUnder, resolveRealPath } from './harness-folders.mjs';

const CONFIGURED_FOLDER = '/configured/claude';
const RELATIVE_CONFIGURED_FOLDER = 'configured/claude';
const HOME_FOLDER = '/environment-home/person';
const RELATIVE_HOME_FOLDER = 'environment-home/person';
const LOOKUP_HOME_FOLDER = '/lookup-home/person';
const FOLDER_UNDER_HOME = '/environment-home/person/.claude';
const FOLDER_UNDER_LOOKUP_HOME = '/lookup-home/person/.claude';
const NO_CALLS = 0;

const CONFIGURATION = 'configuration';
const LINKED_CONFIGURATION = 'linked-configuration';
const PRESENT_HOME = 'home';
const MEMORY = 'configuration/projects/project/memory';
const OUTSIDE_DOCUMENT = 'outside/document.md';
const LINK_INTO_MEMORY = 'outside/into-memory.md';
const LINK_OUT_OF_MEMORY = 'configuration/projects/project/memory/out-of-memory.md';
const LINKED_MEMORY = 'outside/linked-memory';
const LINK_BESIDE_MEMORY = 'configuration/projects/project/memory/beside-memory.md';
const LINK_LOOP = 'loop.md';
const LINK_THROUGH_LINK = 'outside/through-link.md';
const ABSOLUTE_LINK_THROUGH_LINK = 'outside/absolute-through-link.md';
const LINK_TO_PRESENT_THROUGH_LINK = 'outside/to-present-through-link.md';
const LINK_UP_FROM_ABSENT = 'outside/up-from-absent.md';
const ABSENT_CHAIN_START = 'outside/absent-chain-0.md';
const ABSENT_CHAIN_END = 'outside/absent-chain-1.md';
const LONG_CHAIN_LENGTH = 10;
const LONG_CHAIN_STEPS = 900;
const LONG_CHAIN_END = 'not-there-yet.md';
const NO_ENTRY_ERROR = 'ENOENT';
const LINK_TO_UNDECODABLE = 'outside/to-undecodable.md';
const LINK_TO_PRESENT_UNDECODABLE = 'outside/to-present-undecodable.md';
const OUTSIDE_FOLDER = 'outside/';
const UNDECODABLE_ERROR = 'ERR_ENCODING_INVALID_ENCODED_DATA';
const ABSENT_RELATIVE_PATH = 'no-such-folder/no-such-note.md';
const DOCUMENT_ABOVE_MEMORY = 'configuration/projects/project/document.md';
const DOCUMENT_TEXT = 'document\n';
const RECURSIVE = Object.freeze({ recursive: true });

const linkRows = freezeTable([
  { path: LINKED_CONFIGURATION, target: CONFIGURATION },
  { path: LINK_INTO_MEMORY, target: '../configuration/projects/project/memory/not-there-yet.md' },
  { path: LINK_OUT_OF_MEMORY, target: '../../../../outside/document.md' },
  { path: LINKED_MEMORY, target: '../configuration/projects/project/memory' },
  { path: LINK_BESIDE_MEMORY, target: '../not-there-yet.md' },
  { path: LINK_LOOP, target: LINK_LOOP },
  { path: LINK_THROUGH_LINK, target: 'linked-memory/../not-there-yet.md' },
  { path: LINK_TO_PRESENT_THROUGH_LINK, target: 'linked-memory/../document.md' },
  { path: LINK_UP_FROM_ABSENT, target: 'gone/../document.md' },
  { path: ABSENT_CHAIN_START, target: 'gone' },
  { path: ABSENT_CHAIN_END, target: 'absent-chain-0.md/../absent-chain-0.md' },
]);

const composeChainName = (index) => (index === LONG_CHAIN_LENGTH ? LONG_CHAIN_END : `long-chain-${index}.md`);
const undecodableName = Buffer.concat([Buffer.from([0xff]), Buffer.from('.md')]);
const presentUndecodableName = Buffer.concat([Buffer.from([0xfe]), Buffer.from('.md')]);
const longChainRows = freezeTable([...Array(LONG_CHAIN_LENGTH).keys()].map((index) => ({
  path: composeChainName(index), target: `${'./'.repeat(LONG_CHAIN_STEPS)}${composeChainName(index + 1)}`,
})));

const configurationRows = freezeTable([
  {
    name: 'an absolute CLAUDE_CONFIG_DIR decides, not HOME beside it',
    environment: { CLAUDE_CONFIG_DIR: CONFIGURED_FOLDER, HOME: HOME_FOLDER }, folder: CONFIGURED_FOLDER, isLookupCalled: false,
  },
  {
    name: 'a CLAUDE_CONFIG_DIR with a ".." gives the folder with it taken out as text, not left for the links before it',
    environment: { CLAUDE_CONFIG_DIR: '/configured/link/../claude' }, folder: CONFIGURED_FOLDER, isLookupCalled: false,
  },
  {
    name: 'an absolute CLAUDE_CONFIG_DIR with no HOME does not call the lookup before it is needed',
    environment: { CLAUDE_CONFIG_DIR: CONFIGURED_FOLDER }, folder: CONFIGURED_FOLDER, isLookupCalled: false,
  },
  {
    name: 'a relative CLAUDE_CONFIG_DIR is not taken, HOME decides',
    environment: { CLAUDE_CONFIG_DIR: RELATIVE_CONFIGURED_FOLDER, HOME: HOME_FOLDER }, folder: FOLDER_UNDER_HOME, isLookupCalled: false,
  },
  {
    name: 'an absent CLAUDE_CONFIG_DIR leaves the choice to HOME, not to the lookup',
    environment: { HOME: HOME_FOLDER }, folder: FOLDER_UNDER_HOME, isLookupCalled: false,
  },
  {
    name: 'an absent HOME leaves the choice to the lookup handed in, not to the home of the process',
    environment: {}, folder: FOLDER_UNDER_LOOKUP_HOME, isLookupCalled: true,
  },
  {
    name: 'a relative HOME is not taken, the lookup handed in decides',
    environment: { HOME: RELATIVE_HOME_FOLDER }, folder: FOLDER_UNDER_LOOKUP_HOME, isLookupCalled: true,
  },
]);

const realPathRows = freezeTable([
  {
    name: 'a target under a configuration folder that is not there yet keeps every absent folder, not its last name alone',
    path: 'home/.claude/projects/project/memory/note.md', realPath: 'home/.claude/projects/project/memory/note.md',
  },
  {
    name: 'an absent leaf under a configuration folder that is a link is joined to the real folder, not to the link that names it',
    path: 'linked-configuration/projects/project/memory/note.md', realPath: 'configuration/projects/project/memory/note.md',
  },
  {
    name: 'a link into the memory folder is followed to a note not there yet, not taken for an absent leaf',
    path: LINK_INTO_MEMORY, realPath: 'configuration/projects/project/memory/not-there-yet.md',
  },
  {
    name: 'a link out of the memory folder is followed at the leaf, not judged where it stands',
    path: LINK_OUT_OF_MEMORY, realPath: OUTSIDE_DOCUMENT,
  },
  {
    name: 'a link to an absent file, reached through a linked folder, is read against the real folder it stands in, not against the name of the folder link',
    path: 'outside/linked-memory/beside-memory.md', realPath: 'configuration/projects/project/not-there-yet.md',
  },
  {
    name: 'a link to an absent file whose text goes up through another link is read from where that link points, its ".." not taken out as text',
    path: LINK_THROUGH_LINK, realPath: 'configuration/projects/project/not-there-yet.md',
  },
  {
    name: 'an absolute link to an absent file is walked the same way from the root, not from the folder it stands in',
    path: ABSOLUTE_LINK_THROUGH_LINK, realPath: 'configuration/projects/project/not-there-yet.md',
  },
  {
    name: 'a link to a file that is there goes up through another link too, not to the file of that name beside the link, which Node 22 and 24 answer without the native call',
    path: LINK_TO_PRESENT_THROUGH_LINK, realPath: DOCUMENT_ABOVE_MEMORY,
  },
  {
    name: 'a chain of links whose texts hold thousands of parts is walked to its absent end, not ended by the depth of the call stack',
    path: composeChainName(0), realPath: LONG_CHAIN_END,
  },
]);

const refusedPathRows = freezeTable([
  { name: 'a link loop, not answered as it stands', path: LINK_LOOP, code: LINK_LOOP_CODE },
  { name: 'a link whose text goes up from an absent folder, not taken for a file beside that folder', path: LINK_UP_FROM_ABSENT, code: NO_ENTRY_ERROR },
  { name: 'a link whose text goes up from a broken link, not walked again from that link, a doubling at each such link', path: ABSENT_CHAIN_END, code: NO_ENTRY_ERROR },
  { name: 'a broken link whose text is no UTF-8, not read as a name with other characters in place of its bytes', path: LINK_TO_UNDECODABLE, code: UNDECODABLE_ERROR },
  { name: 'a link to a file that is there and whose name is no UTF-8, not answered as another file', path: LINK_TO_PRESENT_UNDECODABLE, code: UNDECODABLE_ERROR },
]);

const segmentRows = freezeTable([
  {
    name: 'a path below the folder gives every segment, not its last one alone',
    path: '/configured/claude/projects/project/memory/note.md', segments: ['projects', 'project', 'memory', 'note.md'],
  },
  { name: 'the folder itself gives no list, not a list of one empty segment', path: CONFIGURED_FOLDER, segments: undefined },
  { name: 'the parent of the folder lies outside it, not one segment up', path: '/configured', segments: undefined },
  { name: 'a neighbour whose name begins with the name of the folder lies outside it', path: '/configured/claude-other/note.md', segments: undefined },
  { name: 'a name below the folder that begins with two dots is inside it', path: '/configured/claude/..notes/note.md', segments: ['..notes', 'note.md'] },
]);

const seedLinkedFolders = (root) => {
  for (const folder of [PRESENT_HOME, MEMORY]) mkdirSync(join(root, folder), RECURSIVE);
  for (const relativePath of [OUTSIDE_DOCUMENT, DOCUMENT_ABOVE_MEMORY]) writeFixtureText(root, { relativePath, text: DOCUMENT_TEXT });
  for (const { path, target } of [...linkRows, ...longChainRows]) symlinkSync(target, join(root, path));
  writeFileSync(Buffer.concat([Buffer.from(join(root, OUTSIDE_FOLDER)), presentUndecodableName]), DOCUMENT_TEXT);
  symlinkSync(undecodableName, join(root, LINK_TO_UNDECODABLE));
  symlinkSync(presentUndecodableName, join(root, LINK_TO_PRESENT_UNDECODABLE));
  symlinkSync(`${root}/${LINKED_MEMORY}/../not-there-yet.md`, join(root, ABSOLUTE_LINK_THROUGH_LINK));
};

describe('spec:memory-note-check/S8 the definition of the harness\'s folders, called directly', () => {
  const root = realpathSync(makeRoot({ after }));
  seedLinkedFolders(root);

  describe('findConfigFolder', () => {
    for (const { name, environment, folder, isLookupCalled } of configurationRows) {
      it(name, (testContext) => {
        const findHomeFolder = testContext.mock.fn(() => LOOKUP_HOME_FOLDER);
        const foundFolder = findConfigFolder(environment, findHomeFolder);
        assert.deepEqual({ folder: foundFolder, isLookupCalled: findHomeFolder.mock.callCount() !== NO_CALLS }, { folder, isLookupCalled });
      });
    }
  });

  describe('resolveRealPath', () => {
    for (const { name, path, realPath } of realPathRows) {
      it(name, () => {
        assert.equal(resolveRealPath(join(root, path)), join(root, realPath));
      });
    }

    it('a relative path that is not there is read against the working folder, not from an empty root', () => {
      assert.equal(resolveRealPath(ABSENT_RELATIVE_PATH), join(realpathSync(resolve('.')), ABSENT_RELATIVE_PATH));
    });

    for (const { name, path, code } of refusedPathRows) {
      it(`has no real path, so the error of the file system is thrown: ${name}`, () => {
        assert.throws(() => resolveRealPath(join(root, path)), { code });
      });
    }
  });

  describe('listSegmentsUnder', () => {
    for (const { name, path, segments } of segmentRows) {
      it(name, () => {
        assert.deepEqual(listSegmentsUnder(CONFIGURED_FOLDER, path), segments);
      });
    }
  });
});
