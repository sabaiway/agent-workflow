// Contract: docs/ai/specs/kit/project-rules/themes.md.

import { RULES, RULES_EFFECTIVE, RULES_LOCAL, RULES_RECORD } from '../../references/scripts/shared/index.mjs';
import { LENS_THEME_REL } from '../engine-source.mjs';

export const PROJECT_LAYOUT_THEME_NAME = 'project-layout';
export const COMMUNICATION_THEME_NAME = 'communication';
export const STORY_SESSIONS_THEME_NAME = 'story-sessions';
export const LENS_THEME_NAME = 'lens';
export const CORE_RULES_THEME_NAME = 'code-rules';
export const JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME = 'code-rules-js-ts';
export const CODE_THEMES = Object.freeze([CORE_RULES_THEME_NAME, JAVASCRIPT_TYPESCRIPT_RULES_THEME_NAME]);
export const TOUCHED_FILE_THEMES = Object.freeze([PROJECT_LAYOUT_THEME_NAME, ...CODE_THEMES]);

const KIT_HOME = 'kit';
const ENGINE_HOME = 'engine';
const START_OF_SESSION_READ_WHEN = '**Start of every session**';
const BEFORE_CODE_CHANGE_READ_WHEN = '**Before any code change**';
const KIT_TEMPLATE_FOLDER = 'references/rules';
const MARKDOWN_SUFFIX = '.md';

const composeThemeFile = (folder, name) => `${folder}/${name}${MARKDOWN_SUFFIX}`;

const composeTheme = (name, {
  home = KIT_HOME,
  readWhen = BEFORE_CODE_CHANGE_READ_WHEN,
  template = composeThemeFile(KIT_TEMPLATE_FOLDER, name),
} = {}) => Object.freeze({ name, home, template, readWhen });

export const ruleThemes = Object.freeze([
  composeTheme(PROJECT_LAYOUT_THEME_NAME, { readWhen: START_OF_SESSION_READ_WHEN }),
  composeTheme(COMMUNICATION_THEME_NAME),
  composeTheme(STORY_SESSIONS_THEME_NAME),
  composeTheme(LENS_THEME_NAME, { home: ENGINE_HOME, template: LENS_THEME_REL }),
  ...CODE_THEMES.map((name) => composeTheme(name)),
]);

export const PRECEDENCE_LINE = "The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.";

export const RECORD_PATH = RULES_RECORD;

export const deriveThemePaths = (name) => Object.freeze({
  kit: composeThemeFile(RULES, name),
  local: composeThemeFile(RULES_LOCAL, name),
  effective: composeThemeFile(RULES_EFFECTIVE, name),
  record: RECORD_PATH,
});
