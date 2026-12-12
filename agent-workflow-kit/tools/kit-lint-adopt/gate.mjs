import { KIT_LINT_CONFIG, KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';

import { COMMAND_SEPARATOR } from './command-line.mjs';

export const KIT_LINT_GATE_ID = 'kit-lint';
export const KIT_LINT_TITLE = 'Kit lint';
export const ESLINT_COMMAND = 'eslint';
export const ESLINT_CONFIG_BODY = `${ESLINT_COMMAND} --config ${KIT_LINT_CONFIG}`;
const SUPPRESSIONS_FLAG = '--suppressions-location';
export const GATE_MODE = 'gate';
const SUPPRESSIONS_BODY = `${ESLINT_CONFIG_BODY} ${SUPPRESSIONS_FLAG}`;
const PROJECT_FILES = '.';
export const KIT_LINT_BODY = `${SUPPRESSIONS_BODY} ${KIT_LINT_SUPPRESSIONS} ${PROJECT_FILES}`;

export const composeLintBody = ({ mode, suppressionsPath, arguments: modeArguments }) => {
  if (mode === GATE_MODE) return KIT_LINT_BODY;
  return [SUPPRESSIONS_BODY, suppressionsPath, modeArguments, PROJECT_FILES].filter(Boolean).join(COMMAND_SEPARATOR);
};
