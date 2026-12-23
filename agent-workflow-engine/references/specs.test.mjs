import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EMPTY, NOT_FOUND, UTF8, normalize, readLastSection, referencesRoot, splitBullets } from './canon-text.test.mjs';

const SPECS_FILE = 'specs.md';
const LIFECYCLE_HEADING = 'Lifecycle, binding and approval';
const BINDING_LEAD = '- **Test-as-spec binding is per scenario.**';

const readBulletAfterBinding = () => {
  const bullets = splitBullets(readLastSection(readFileSync(join(referencesRoot, SPECS_FILE), UTF8), LIFECYCLE_HEADING));
  const bindingIndex = bullets.findIndex((bullet) => bullet.startsWith(BINDING_LEAD));
  assert.notEqual(bindingIndex, NOT_FOUND, `${SPECS_FILE}: no bullet ${BINDING_LEAD}`);
  return normalize(bullets[bindingIndex + 1] ?? EMPTY);
};
const stateBullet = readBulletAfterBinding();

const STATE_CLAUSES = [
  { wrongText: 'the author or the reviewer alone matches the reads and writes', pattern: /\bauthor and reviewer both match each read and each write\b/i },
  { wrongText: 'a read or a write whose handling alone changes is left out', pattern: /\b(?:each|every) read and (?:(?:each|every) )?write\b[^.]*\badds\b[^.]*\bwhose handling it changes\b/i },
  { wrongText: 'the reads and writes come from the plan, not from the calls the code makes', pattern: /\bfound\b[^.]*\bcalls the code makes\b/i },
  { wrongText: 'what a child process itself reads is left out', pattern: /\bchild process(?:es)?\b[^.,;]*\breads?\b/i },
  { wrongText: 'a change with no governing spec has nothing to match', pattern: /\bgoverning contract\b[^.]*\bno governing spec\b[^.]*\bVerification bullet\b/i },
  { wrongText: 'a Verification bullet for such an outcome is refused as more completeness', pattern: /\bcheck\b[^.;]*\bnever\b[^.;]*\bcompleteness\b/i },
  { wrongText: 'what must be proven to proceed is unsaid', pattern: /\bmust be prove[nd]\b[^.;]*\bproceed\b/i },
  { wrongText: 'a difference the user sees has no outcome of its own', pattern: /\boutcome\b[^.;]*\b(?:each|every) difference\b[^.;]*\bchanges what the user sees\b/i },
  { wrongText: 'a state nobody listed has no outcome', pattern: /\b(?:one|a single) closing outcome\b[^.;]*\bevery other state\b/i },
  { wrongText: 'an expected absence is taken for a failure', pattern: /\bexpected absence\b[^.;]*\bstate\b[^.;]*\bown answer\b/i },
  { wrongText: 'an unreadable input is taken for an absent one', pattern: /\bunreadable\b[^.;]*\bnever\b[^.;]*\babsen(?:ce|t)\b/i },
  { wrongText: 'a write goes on after its target moved', pattern: /\bwrite\b[^.;]*\bonly while\b[^.;]*\btarget\b[^.;]*\bstill\b[^.;]*\bproven\b/i },
  { wrongText: 'what a failed write leaves is unsaid', pattern: /\bwhat stands when (?:it|the write|a write) fails\b/i },
  { wrongText: 'the outcome names neither its input nor the fact not proven', pattern: /\boutcome\b[^.;]*\bfixed whole\b[^.;]*\binput\b[^.;]*\b(?:fact not proven|unproven fact)\b/i },
  { wrongText: 'the parts of a relayed answer are left open', pattern: /\banother program's answer\b[^.;]*\brelayed\b[^.;]*\bwhich parts\b/i },
  { wrongText: 'a relayed answer loses its signal or a stream', pattern: /\bexit\b[^.;]*\bsignal\b[^.;]*\bevery line of both streams\b/i },
  { wrongText: 'an outcome "with its cause" counts as decided', pattern: /\bwith its cause\b[^.;]*\bdecides nothing\b/i },
  { wrongText: 'the closing outcome is tried only on a state the contract lists', pattern: /\bscenario\b[^.;]*\bclosing outcome\b[^.;]*\bat least one state\b[^.;]*\bnot list(?:ed)?\b/i },
  { wrongText: 'a new assertion is written where an existing one tells the state apart', pattern: /\bexisting assertion\b[^.;]*\btells it apart\b[^.;]*\bfirst\b/i },
  { wrongText: 'a state found late that fails a listed proof gets an outcome of its own', pattern: /\bstate found late\b[^.;]*\bfails a listed proof\b[^.;]*\btakes the closing outcome\b/i },
  { wrongText: 'an existing assertion that catches the late break is rewritten', pattern: /\bexisting assertion\b[^.;]*\bcatches the break\b[^.;]*\bunchanged\b/i },
  { wrongText: 'the code is fixed before its one test row stands', pattern: /\botherwise\b[^.;]*\bone test row\b[^.;]*\badded or tightened\b[^.;]*\bbefore the code is fixed\b/i },
  { wrongText: 'the row of a late state is written in the code session', pattern: /\btests session\b[^.;]*\bbefore the diff review\b[^.;]*\bred first\b[^.;]*\bdiff[- ]review fold\b/i },
  { wrongText: 'a late state takes another outcome with the contract unchanged', pattern: /\bneeds another outcome\b[^.;]*\b(?:change of the contract|contract change)\b/i },
];

describe('specs.md: the bullet right after the binding per scenario has the contract decide every state', () => {
  for (const { wrongText, pattern } of STATE_CLAUSES) {
    it(`catches a text where ${wrongText}`, () => assert.match(stateBullet, pattern));
  }
});
