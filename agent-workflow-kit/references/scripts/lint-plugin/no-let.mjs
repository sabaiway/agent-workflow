export const noLet = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { declaration: 'A let declaration breaks the const-only rule.' },
  },
  create: (context) => ({
    VariableDeclaration: (node) => {
      if (node.kind === 'let') context.report({ node, messageId: 'declaration' });
    },
  }),
};
