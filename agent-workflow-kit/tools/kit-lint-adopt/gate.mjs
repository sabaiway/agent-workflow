import { KIT_FOLDER, KIT_LINT_SUPPRESSIONS } from '../../references/scripts/shared/index.mjs';

export const KIT_LINT_GATE_ID = 'kit-lint';
export const KIT_LINT_TITLE = 'Kit lint';
const LINT_CONFIG_PATH = `${KIT_FOLDER}/${KIT_LINT_GATE_ID}/config.mjs`;
export const ESLINT_COMMAND = 'eslint';
export const ESLINT_CONFIG_BODY = `${ESLINT_COMMAND} --config ${LINT_CONFIG_PATH}`;
export const SUPPRESSIONS_FLAG = '--suppressions-location';
export const KIT_LINT_BODY = `${ESLINT_CONFIG_BODY} ${SUPPRESSIONS_FLAG} ${KIT_LINT_SUPPRESSIONS} .`;
