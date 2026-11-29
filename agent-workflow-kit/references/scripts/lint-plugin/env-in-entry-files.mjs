import { resolve } from 'node:path';

const isProcess = (node) => node?.type === 'Identifier' && node.name === 'process';
const isImportMeta = (node) => node?.type === 'MetaProperty' && node.meta.name === 'import' && node.property.name === 'meta';
const isEnvKey = (key) => key?.name === 'env' || key?.value === 'env';
const isEnvProperty = (node) => node.computed ? node.property?.value === 'env' : isEnvKey(node.property);

export const envInEntryFiles = {
  meta: {
    type: 'problem',
    schema: [{
      type: 'object',
      properties: { entryFiles: { type: 'array', items: { type: 'string' } } },
      additionalProperties: false,
    }],
    messages: { read: 'Reading env is permitted only in entry files under the environment rule.' },
  },
  create: (context) => {
    const entries = context.options[0]?.entryFiles ?? [];
    if (entries.some((file) => resolve(context.cwd, file) === context.filename)) return {};
    const reportRead = (node) => context.report({ node, messageId: 'read' });
    const checkPattern = (pattern, source) => {
      if (!isProcess(source) || pattern?.type !== 'ObjectPattern') return;
      for (const property of pattern.properties) {
        if (property.computed ? property.key?.value === 'env' : isEnvKey(property.key)) reportRead(property);
      }
    };
    return {
      MemberExpression: (node) => {
        if ((isProcess(node.object) || isImportMeta(node.object)) && isEnvProperty(node)) reportRead(node);
      },
      VariableDeclarator: (node) => checkPattern(node.id, node.init),
      AssignmentExpression: (node) => checkPattern(node.left, node.right),
      AssignmentPattern: (node) => checkPattern(node.left, node.right),
      ImportDeclaration: (node) => {
        if (!['node:process', 'process'].includes(node.source.value)) return;
        for (const specifier of node.specifiers) {
          if (isEnvKey(specifier.imported)) reportRead(specifier);
        }
      },
    };
  },
};
