import { constants, writeFileSync } from 'node:fs';
import { fail } from '../../../references/scripts/shared/index.mjs';
import { OUT_FLAG } from '../arguments.mjs';
import { COLLISION_CODE, describeFailureCode, STOP } from '../failures.mjs';
import { NOTICE_PREFIX } from '../payload/index.mjs';
import { FRESH_KIND } from './scratch-destination.mjs';

const CREATE_ONLY_FLAG = 'wx';

export const composeRewriteFlag = (shown, openFlags = constants) => {
  if (!openFlags.O_NOFOLLOW) throw fail(STOP, `${OUT_FLAG} cannot rewrite the destination (${shown}): this platform has no no-follow open — use a fresh gitignored in-repo path`);
  return openFlags.O_WRONLY | openFlags.O_CREAT | openFlags.O_TRUNC | openFlags.O_NOFOLLOW;
};

export const writeFacts = ({ destination, shown, text }, writeFile = writeFileSync) => {
  const exclusive = destination.kind === FRESH_KIND;
  const flag = exclusive ? CREATE_ONLY_FLAG : composeRewriteFlag(shown);
  try {
    writeFile(destination.path, text, { flag });
  } catch (failure) {
    if (exclusive && failure.code === COLLISION_CODE) throw fail(STOP, `${OUT_FLAG} lost the create-only race: ${shown} appeared between the guard and the write — an in-repo destination is never overwritten; re-run with a fresh path or temp scratch`);
    throw fail(STOP, `${OUT_FLAG} cannot write the destination (${shown}: ${describeFailureCode(failure)}) — STOP`);
  }
  return `${NOTICE_PREFIX} wrote ${Buffer.byteLength(text)} bytes to ${shown} — pass it as: agy-review code --facts @${shown}`;
};
