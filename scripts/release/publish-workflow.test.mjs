// publish-workflow.test.mjs — drift guard over the publish workflow's release step.
//
// The kit 4.1.0 release published to npm, pushed its tag, and then went RED on the very last line:
// `gh release edit "$tag" --draft=false`. A DRAFT release is not addressable by tag — gh answers
// "release not found" until it is published — so the un-draft must go through the API by release
// ID. The draft was published by hand afterwards. This test exists so the tag-addressed form cannot
// come back, in either of the two places that publish a draft.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKFLOW = join(HERE, '..', '..', '.github', 'workflows', '_publish-one.yml');
const source = readFileSync(WORKFLOW, 'utf8');

describe('publish workflow — a draft release is published by ID, never by tag', () => {
  it('no `gh release edit <tag> --draft=false` survives anywhere', () => {
    const offenders = source
      .split('\n')
      .map((line, index) => [index + 1, line.trim()])
      .filter(([, line]) => line.includes('gh release edit') && line.includes('--draft=false'));
    assert.deepEqual(
      offenders,
      [],
      `a draft is not addressable by tag; use the undraft helper instead:\n${offenders.map(([n, l]) => `  :${n} ${l}`).join('\n')}`,
    );
  });

  it('the undraft helper resolves the release ID and PATCHes draft=false', () => {
    assert.match(source, /undraft\(\)\s*\{/u);
    assert.match(source, /draft_id\(\)\s*\{/u);
    assert.match(source, /select\(\.tag_name == \\"\$1\\" and \.draft\)/u);
    assert.match(source, /-X PATCH -F draft=false/u);
  });

  it('both publish paths call the helper — the create path and the complete-a-draft path', () => {
    const calls = source.split('\n').filter((line) => line.trim().startsWith('undraft "$tag"'));
    assert.equal(calls.length, 2, 'both the create path and the stranded-draft completion path must un-draft by ID');
  });

  it('the helper fails LOUDLY when no draft is found, never silently', () => {
    assert.match(source, /::error::no DRAFT release found for tag/u);
  });

  // The kit 4.2.0 release failed HERE, one release after the ID fix landed. npm published, the tag
  // pushed, `gh release create --draft` succeeded and printed its `untagged-…` URL — and the very
  // next `draft_id` lookup, 1.2 seconds later, returned nothing. The releases LIST endpoint had not
  // caught up; minutes later the same query returned the draft with the correct tag_name. The draft
  // was left stranded exactly as in 4.1.0, for an entirely different reason.
  //
  // A single unretried read of an eventually-consistent endpoint is the defect. The lookup retries.
  // Extract a shell function body by NAME rather than by lexical position: slicing between two
  // `indexOf`s silently yields an empty string — and vacuously passing assertions — the moment
  // someone reorders the functions.
  const bodyOf = (name) => {
    const start = source.indexOf(`${name}() {`);
    assert.notEqual(start, -1, `${name}() is missing from the workflow`);
    const end = source.indexOf('\n          }', start);
    assert.notEqual(end, -1, `${name}() has no closing brace at the expected indent`);
    return source.slice(start, end);
  };

  it('the post-create lookup RETRIES with the pinned shape — a single read is the 4.2.0 defect', () => {
    const settled = bodyOf('draft_id_settled');
    assert.match(settled, /for _attempt in 1 2 3 4 5; do/u, 'five attempts, pinned — a one-shot loop would pass a looser check');
    assert.match(settled, /\[ "\$_attempt" = 5 \] \|\| sleep 3/u, 'back off 3s BETWEEN attempts, never after the last');
    assert.match(source, /id="\$\(draft_id_settled "\$1"\)"/u, 'undraft must use the retrying lookup');
  });

  it('the stranded-draft PROBE stays a single read — finding nothing is its normal answer', () => {
    // Retrying here would spend the full backoff on every green publish, where no draft existing is
    // exactly what is expected. Pinned from BOTH sides: the probe calls the plain form, and the
    // plain form itself must stay loop-free.
    assert.match(source, /existing_draft="\$\(draft_id "\$tag"\)"/u);
    const plain = bodyOf('draft_id');
    assert.doesNotMatch(plain, /\bfor\b|\bsleep\b|\bwhile\b/u, 'draft_id must stay a single read');
  });
});

// The script family's suites sit in module folders under both trees, so a flat glob drops all but the top level.
const REPO = join(HERE, '..', '..');
const read = (rel) => readFileSync(join(REPO, rel), 'utf8');

// A quoted word reaches node as one glob it expands itself; an unquoted word takes bash brace expansion first.
const expansions = (word) => {
  const quoted = /^(['"])(.*)\1$/u.exec(word);
  if (quoted) return { quoted: true, globs: [quoted[2]] };
  const globs = [];
  const expand = (w) => {
    const group = /\{([^{}]*)\}/u.exec(w);
    if (!group || !group[1].includes(',')) return void globs.push(w);
    for (const alt of group[1].split(',')) expand(w.slice(0, group.index) + alt + w.slice(group.index + group[0].length));
  };
  expand(word);
  return { quoted: false, globs };
};
const wordsOf = (text) => text.split('\n').filter((line) => !line.trim().startsWith('#')).join(' ').split(/\s+/u).filter(Boolean);
const treeWords = (text, root) => wordsOf(text).filter((word) => expansions(word).globs.some((glob) => glob.startsWith(root)));
const assertOneRecursive = (text, root, where) => {
  const seen = treeWords(text, root).map((word) => (expansions(word).quoted ? `quoted ${expansions(word).globs[0]}` : `bare ${word}`));
  assert.deepEqual(seen, [`quoted ${root}**/*.test.mjs`], `${where} must run ${root} by one quoted recursive glob`);
};
// A glob reaching <prefix>references/scripts/*.test.mjs with no sibling expansion reaching the module folders.
const flatGlobs = (text) =>
  wordsOf(text).filter((word) => {
    const { globs } = expansions(word);
    return globs.some((glob) => {
      const flat = /^(.*)references\/scripts\/\*\.test\.mjs$/u.exec(glob);
      return flat && ![`${flat[1]}references/scripts/*/*.test.mjs`, `${flat[1]}references/scripts/**/*.test.mjs`].some((deep) => globs.includes(deep));
    });
  });
// The lines of one workflow step after its `- name:` line, up to the next line at or above its indent.
const stepBody = (text, name) => {
  const lines = text.split('\n');
  const at = lines.findIndex((line) => line.trim() === `- name: ${name}`);
  assert.notEqual(at, -1, `step "${name}" is missing`);
  const indent = lines[at].search(/\S/u);
  const end = lines.findIndex((line, i) => i > at && line.trim() !== '' && line.search(/\S/u) <= indent);
  return lines.slice(at + 1, end === -1 ? undefined : end).join('\n');
};

const SUITE_LIST_COMMAND = 'node scripts/testing/suite-list/cli.mjs --';
const SHOPT_COMMAND = 'shopt';
const assertNoTestPath = (text) => assert.ok(!wordsOf(text).some((word) => word.includes('.test.mjs') || word.includes('*')));

describe('spec:script-family/S10 the unit-test gate and the CI test step on Node 22 and on Node 24 run the suite list\'s command and name no test path; the publish test step of _publish-one.yml runs every suite of the canon and of the mirror, one quoted recursive glob per tree; no workflow names a flat references/scripts/*.test.mjs glob; from revision 17 the CI test job and the publish job each run an unconditional npm ci at the repository root before their Seal package directories step', () => {
  for (const [path, job] of [['.github/workflows/ci.yml', 'test'], ['.github/workflows/_publish-one.yml', 'publish']]) {
    it(`${job} installs the root dependencies unconditionally before sealing`, () => {
      const workflow = read(path);
      const jobStart = workflow.indexOf(`\n  ${job}:\n`);
      assert.notEqual(jobStart, -1, job);
      const jobText = workflow.slice(jobStart).split(/\n  [\w-]+:\s*\n/u).at(1) ?? '';
      const seal = jobText.indexOf('- name: Seal package directories');
      assert.ok(seal >= 0, path);
      const names = [...jobText.slice(0, seal).matchAll(/^\s*- name: (.+)$/gm)].map((match) => match[1]);
      const install = names.map((name) => stepBody(jobText, name)).find((body) => /^\s*run:\s*(?:[|>]\s*\n\s*)?['"]?npm ci['"]?\s*$/m.test(body));
      assert.ok(install, `${path}: npm ci must precede Seal package directories`);
      assert.doesNotMatch(install, /^\s*if:/m);
      const directory = /^\s*working-directory:\s*(.+)$/m.exec(install)?.[1].trim();
      const defaultDirectory = /^\s*working-directory:\s*(.+)$/m.exec(jobText.split('steps:')[0])?.[1].trim();
      assert.ok([undefined, '.', './', '${{ github.workspace }}'].includes(directory ?? defaultDirectory), `${path}: npm ci must run at the workspace root`);
    });
  }
  it('the CI test step on Node 22 and on Node 24 runs the suite list and names no test path', () => {
    const ci = read('.github/workflows/ci.yml');
    const job = ci.split(/\n(?=  [\w-]+:\s*\n)/u).find((part) => /^\s*- name: Unit tests \(tracked content\)\s*$/mu.test(part));
    assert.ok(job, 'CI job containing the unit-test step');
    const versions = (/node-version:\s*\[([^\]]*)\]/u.exec(job)?.[1] ?? '').split(',').map((v) => v.trim().replace(/^['"]|['"]$/gu, ''));
    assert.ok(versions.some((v) => /^22(\.|$)/u.test(v)) && versions.some((v) => /^24(\.|$)/u.test(v)), `the test matrix: ${versions}`);
    const step = stepBody(job, 'Unit tests (tracked content)');
    const command = /^\s*run:\s*(?:\|\s*\n\s*)?([^\n]+)\s*$/u.exec(step)?.[1].trim();
    assert.equal(command, `${SUITE_LIST_COMMAND} node --test`, 'CI runs only the suite list command');
    assertNoTestPath(step);
  });

  it('the publish test step of _publish-one.yml runs the kit tree and the memory tree by one quoted recursive glob each', () => {
    const branches = {};
    let branch = null;
    for (const line of stepBody(source, 'Test the package before publish').split('\n').map((l) => l.trim())) {
      if (/^(?:if|elif) \[/u.test(line)) branch = /"agent-workflow-(kit|engine)"/u.exec(line)?.[1] ?? line;
      else if (line === 'else') branch = 'memory';
      else if (line.startsWith('node --test')) branches[branch] = line;
    }
    assert.deepEqual(Object.keys(branches).sort(), ['engine', 'kit', 'memory']);
    for (const pkg of ['kit', 'memory']) assertOneRecursive(branches[pkg], 'references/scripts/', `_publish-one.yml (${pkg})`);
  });

  it('the unit-test gate runs the suite list and names no test path', (t) => {
    const gates = join(REPO, 'docs', 'ai', 'gates.json');
    // docs/ai/ is machine-local in this repository: a CI checkout carries no gate declaration to judge.
    if (!existsSync(gates)) return t.skip('docs/ai/gates.json is machine-local and absent from this checkout');
    const gate = JSON.parse(readFileSync(gates, 'utf8')).gates.find((g) => g.id === 'unit-tests');
    assert.ok(gate, 'the unit-tests gate is declared');
    assert.ok(gate.cmd.includes(SUITE_LIST_COMMAND), 'the unit-tests gate runs the suite list');
    assertNoTestPath(gate.cmd);
    assert.ok(!gate.cmd.includes(SHOPT_COMMAND));
  });

  it('every checkout of a workflow that runs the kit suites fetches the whole history, since script-priors reads the last flat release by git show', () => {
    for (const rel of ['.github/workflows/ci.yml', '.github/workflows/_publish-one.yml']) {
      const lines = read(rel).split('\n');
      const checkouts = lines.flatMap((line, at) => (/^\s*- uses: actions\/checkout@/u.test(line) ? [at] : []));
      assert.ok(checkouts.length > 0, `${rel}: a checkout step`);
      for (const at of checkouts) {
        const indent = lines[at].indexOf('-');
        const end = lines.findIndex((line, i) => i > at && line.trim() !== '' && line.search(/\S/u) <= indent);
        const body = lines.slice(at + 1, end === -1 ? undefined : end).map((line) => line.trim());
        assert.ok(body.some((line) => /^fetch-depth: 0(?:\s+#.*)?$/u.test(line)), `${rel}:${at + 1}: the checkout fetches the whole history`);
      }
    }
  });

  it('no workflow names a flat references/scripts/*.test.mjs glob; the kit publish.yml runs its tree by references/scripts/{,*/}*.test.mjs', () => {
    const flat = ['.github/workflows', 'agent-workflow-kit/.github/workflows'].flatMap((dir) =>
      readdirSync(join(REPO, dir))
        .filter((name) => /\.ya?ml$/u.test(name))
        .flatMap((name) => flatGlobs(read(`${dir}/${name}`)).map((word) => `${dir}/${name}: ${word}`)));
    assert.deepEqual(flat, [], 'a workflow runs only the top level of a script tree');
    const step = stepBody(read('agent-workflow-kit/.github/workflows/publish.yml'), 'Test shipped enforcement scripts');
    assert.deepEqual(treeWords(step, 'references/scripts/'), ['references/scripts/{,*/}*.test.mjs']);
  });
});

const readWorkflowStep = (name) => {
  const body = stepBody(source, name);
  const lines = body.split('\n');
  const indent = lines.find((line) => line.trim()).search(/\S/u);
  const keys = Object.fromEntries(lines.filter((line) => line.search(/\S/u) === indent && !line.trim().startsWith('#'))
    .map((line) => line.trim().match(/^([\w-]+):\s*(.*)$/u)?.slice(1)).filter(Boolean));
  const runAt = lines.findIndex((line) => line.search(/\S/u) === indent && line.trim().startsWith('run:'));
  assert.notEqual(runAt, -1, `${name} has a run`);
  const run = [keys.run.replace(/^[|>][-+]?$/u, ''), ...lines.slice(runAt + 1)]
    .map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  return { body, keys, run };
};

describe('spec:shipped-change/S5 the workflow judges what an already-published package ships before publishing', () => {
  const judgeName = 'Judge an already-published package by what it ships';
  it('the judge has its id, workspace root, sole already-published condition and no continue-on-error', () => {
    const { keys } = readWorkflowStep(judgeName);
    assert.equal(keys.id, 'judge');
    assert.equal(keys['working-directory'], '${{ github.workspace }}');
    assert.equal(keys.if.replace(/^\$\{\{\s*|\s*\}\}$/gu, '').trim(), "steps.target.outputs.already_published == 'yes'");
    assert.equal(Object.hasOwn(keys, 'continue-on-error'), false);
  });
  it('the judge follows pack and precedes both Publish steps', () => {
    stepBody(source, judgeName);
    const names = [...source.matchAll(/^\s*- name: (.+)$/gmu)].map((match) => match[1]);
    const order = ['Pack the tarball once', judgeName, 'Publish (dry run \u2014 pack-only, no OIDC exchange)', 'Publish (OIDC trusted publishing)'];
    for (const name of order) assert.ok(names.includes(name), `step "${name}" exists`);
    assert.ok(names.indexOf(order[0]) < names.indexOf(judgeName));
    for (const name of order.slice(2)) assert.ok(names.indexOf(judgeName) < names.indexOf(name));
  });
  it('the judge runs exactly one script invocation with the six quoted flag values', () => {
    const { run } = readWorkflowStep(judgeName);
    const commands = run.join('\n').replace(/\\\n\s*/gu, ' ').split('\n');
    assert.equal(commands.length, 1);
    const words = commands[0].match(/"[^"]*"|'[^']*'|\S+/gu) ?? [];
    assert.deepEqual(words.slice(0, 2), ['node', 'scripts/release/shipped-change.mjs']);
    assert.equal(words.length, 14);
    const pairs = words.slice(2).flatMap((word, index, rest) => index % 2 === 0 ? [[word, rest[index + 1]]] : []);
    const expected = [
      ['--root', '"$GITHUB_WORKSPACE"'], ['--dir', '"${{ inputs.dir }}"'], ['--to', '"$GITHUB_SHA"'],
      ['--packed', '"$RUNNER_TEMP/pack.json"'], ['--packument', '"$RUNNER_TEMP/packument.json"'],
      ['--github-output', '"$GITHUB_OUTPUT"'],
    ];
    const byFlag = ([left], [right]) => left.localeCompare(right);
    assert.deepEqual(pairs.sort(byFlag), expected.sort(byFlag));
  });
  it('pack writes its JSON record and takes the filename only through the script', () => {
    const { run } = readWorkflowStep('Pack the tarball once');
    const text = run.join('\n');
    assert.match(text, />\s*"\$RUNNER_TEMP\/pack\.json"/u);
    assert.match(text, /node\s+"?(?:\$GITHUB_WORKSPACE\/)?scripts\/release\/shipped-change\.mjs"?\s+--filename\s+"\$RUNNER_TEMP\/pack\.json"/u);
    assert.doesNotMatch(text, /JSON\.parse|d\[0\]\.filename/u);
  });
  it('target writes the packument file the judge reads', () => {
    assert.match(readWorkflowStep('Show publish target').run.join('\n'), /(?:-o|>)\s*"\$RUNNER_TEMP\/packument\.json"/u);
  });
});

describe('spec:shipped-change/S6 the Release step takes the judge no-op before repair and the tag guard', () => {
  const releaseName = 'Create or repair the GitHub Release (draft-first, immutable-safe)';
  const marker = 'nothing to publish, nothing to repair';
  it('the no-op marker is a live echo immediately followed by exit 0', () => {
    const lines = readWorkflowStep(releaseName).body.split('\n').map((line) => line.trim()).filter(Boolean);
    const at = lines.findIndex((line) => /^echo\s/u.test(line) && line.includes(marker));
    assert.ok(at >= 0, 'the no-op marker exists');
    assert.equal(lines[at + 1], 'exit 0');
  });
  it('the nearest shell if before the no-op marker tests the judge noop against yes', () => {
    const { run } = readWorkflowStep(releaseName);
    const at = run.findIndex((line) => line.includes(marker));
    assert.ok(at >= 0, 'the no-op marker exists');
    const condition = run.slice(0, at).filter((line) => /^if \[/u.test(line)).at(-1);
    assert.match(condition ?? '', /^if \[\s*"\$\{\{\s*steps\.judge\.outputs\.noop\s*\}\}"\s*=\s*"yes"\s*\];\s*then$/u);
  });
  it('the no-op marker precedes dist.tarball, which precedes the tag-move guard', () => {
    const text = readWorkflowStep(releaseName).run.join('\n');
    const positions = [marker, 'dist.tarball', 'refusing to move it'].map((part) => text.indexOf(part));
    assert.ok(positions.every((position) => position >= 0));
    assert.ok(positions[0] < positions[1] && positions[1] < positions[2]);
  });
  for (const command of ['diff', 'fetch']) {
    it(`the Release step holds no git ${command}`, () => {
      const text = readWorkflowStep(releaseName).run.join('\n');
      assert.doesNotMatch(text, new RegExp(`\\bgit\\b[^\\n]*\\b${command}\\b`, 'u'));
      if (command === 'fetch') assert.doesNotMatch(text, /fetch --depth/u);
    });
  }
});
