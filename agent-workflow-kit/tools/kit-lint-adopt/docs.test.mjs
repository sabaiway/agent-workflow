import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const readMode = (name) => readFileSync(new URL(`../../references/modes/${name}.md`, import.meta.url), 'utf8');
const GUARANTEE = [/commit guard/i, /armed/i, /count/i, /file/i, /one check/i, /suppress/i, /diff review/i, /offset/i, /hidden deployment/i, /host without the kit/i, /same file/i];
const requirePatterns = (text, patterns) => {
  const normalized = text.replace(/\s+/g, ' ');
  for (const pattern of patterns) assert.match(normalized, pattern);
};

describe("spec:kit-lint-adopt/S19 shipped text: gates.md declares the kit-lint capability and carries its candidate paragraph with the guarantee, its commit-guard condition, its two limits, the prune line, the moved-file limit and the visible deployment's optional CI step; recommendations.md carries the kit-lint note naming kit-lint.versions as a chat preview and the migration's risk to the project's own lint, type-check and tests and the re-reading sentence of the naming exceptions (part refresh) with its condition on the preview, " +
  "no install line and schema 1, its names-case off with fileKind ts beside the naming-convention exception, fileKind js on every existing names-case exception, its files copied unchanged, its schema 2 write and its yes or no question, and its lane paragraph names the kit-lint items' yes over the relayed preview with the install line run once outside the sandbox, the migration's preview run once more after its install, and a refusal left as the user's own step", () => {
  it('the gates doc declares the capability and describes the candidate, guarantee and limits', () => {
    const text = readMode('gates');
    assert.equal(text.split('\n').filter((line) => line === '<!-- opt-in-capability: kit-lint -->').length, 1);
    const clause = text.split(/\n\s*\n/).find((paragraph) => paragraph.includes('kit-lint-adopt/cli.mjs') && paragraph.includes('--prune'));
    assert.ok(clause, 'kit-lint candidate paragraph');
    requirePatterns(clause, [...GUARANTEE, /not armed/i, /gate matrix/i, /no commit|not refuse a commit/i, /JS.*TS|JavaScript.*TypeScript/i, /(?:never|does not) load.*project.s (own )?lint config/i, /advisor|recommendations/i, /one yes|single yes/i, /fix of old code/i, /same change/i, /linked work tree/i, /moved|move/i, /settings.*ignores/i, /added or changed/i, /visible deployment/i, /optional CI/i]);
    assert.match(clause.replace(/\s+/g, ' '), /node .*kit-lint-adopt\/cli\.mjs --prune --cwd <project>/);
  });

  it('the Recommendations note and lane state the install risk and one-yes route', () => {
    const text = readMode('recommendations');
    const note = text.split('\n').find((line) => line.startsWith('- `kit-lint` — '));
    assert.ok(note, 'kit-lint risk note');
    requirePatterns(note, [...GUARANTEE, /install line/i, /package\.json/i, /lockfile/i, /inline/i, /only where the kit is/i]);
    requirePatterns(note, [/kit-lint\.versions/, /chat preview/i, /--migrate/, /own lint/i, /type-check/i, /\btests\b/i]);
    const rereadingStart = note.search(/(?:Where|When) [^.]*preview[^.]*`agent-workflow\/names-case`/i);
    assert.ok(rereadingStart >= 0, 'the naming exceptions re-reading condition is present');
    const rereading = note.slice(rereadingStart);
    requirePatterns(rereading, [/preview.*both.*`agent-workflow\/names-case`.*`@typescript-eslint\/naming-convention`.*changed ids/i,
      /no install line.*or.*adopt.s.*and.*docs\/ai\/kit-lint\.json.*`"schema": 1`/i,
      /beside.*naming-convention.*names-case.*`off`.*reason.*`files`.*`"fileKind": "ts"`/i,
      /every existing names-case exception.*`"fileKind": "js"`.*`files`.*unchanged/i,
      /write.*`"schema": 2`/i, /files.*copied (?:as they stand|unchanged)/i, /no pattern is rewritten/i,
      /preview.*on that yes.*otherwise.*no question/i, /what-changed list/i]);
    const lane = text.split('\n').find((line) => line.startsWith('3. **The apply-through-agent lane'));
    assert.ok(lane, 'the lane paragraph');
    requirePatterns(lane, [/kit-lint/, /yes.*relayed preview/i, /install line.*once.*outside the sandbox/i, /refus.*user.s own step/i]);
    requirePatterns(lane, [/migrat.*once more.*install|migrat.*install.*once more|once more.*migrat/i]);
  });
});
