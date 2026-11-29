import { basename, matchesGlob, relative } from 'node:path';

const CONFIG_NAME = /^eslint\.config\.(?:[cm]?js|jsx|[cm]?ts|tsx)$/;
const isDefault = (node) => node?.name === 'default' || node?.value === 'default';

export const noDefaultExport = {
  meta: {
    type: 'problem',
    schema: [{
      type: 'object',
      properties: { files: { type: 'array', items: { type: 'string' } } },
      additionalProperties: false,
    }],
    messages: { declaration: 'A default export breaks the named-exports-only rule.' },
  },
  create: (context) => {
    const file = relative(context.cwd, context.filename);
    if (CONFIG_NAME.test(basename(file))) return {};
    if ((context.options[0]?.files ?? []).some((pattern) => matchesGlob(file, pattern.replace(/^\.\//, '')))) return {};
    const reportDefault = (node) => context.report({ node, messageId: 'declaration' });
    return {
      ExportDefaultDeclaration: reportDefault,
      ExportNamedDeclaration: (node) => {
        for (const specifier of node.specifiers) {
          if (isDefault(specifier.exported)) reportDefault(specifier);
        }
      },
      ExportAllDeclaration: (node) => {
        if (isDefault(node.exported)) reportDefault(node);
      },
    };
  },
};
