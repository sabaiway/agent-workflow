import { ARROW_FUNCTIONS_RULE, NO_DEFAULT_EXPORT_RULE, NO_IMPORT_TYPE_SIDE_EFFECTS_RULE } from './rules-table.mjs';

const PREFER_INLINE = 'prefer-inline';

export const OPPOSITE_PAIRS = Object.freeze([
  Object.freeze({ id: 'func-style', option: 'declaration', kitId: ARROW_FUNCTIONS_RULE }),
  Object.freeze({ id: 'import/prefer-default-export', kitId: NO_DEFAULT_EXPORT_RULE }),
  Object.freeze({ id: 'import-x/prefer-default-export', kitId: NO_DEFAULT_EXPORT_RULE }),
  Object.freeze({ id: 'import/consistent-type-specifier-style', option: PREFER_INLINE, kitId: NO_IMPORT_TYPE_SIDE_EFFECTS_RULE }),
  Object.freeze({ id: 'import-x/consistent-type-specifier-style', option: PREFER_INLINE, kitId: NO_IMPORT_TYPE_SIDE_EFFECTS_RULE }),
]);
