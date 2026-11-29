export const noClass = {
  meta: {
    type: 'problem',
    schema: [{
      type: 'object',
      properties: { allowedBaseClasses: { type: 'array', items: { type: 'string' } } },
      additionalProperties: false,
    }],
    messages: { declaration: 'A class must extend an allowed base class under the no-class rule.' },
  },
  create: (context) => {
    const allowed = new Set(['Error', ...(context.options[0]?.allowedBaseClasses ?? [])]);
    const checkClass = (node) => {
      if (node.superClass?.type === 'Identifier' && allowed.has(node.superClass.name)) return;
      context.report({ node, messageId: 'declaration' });
    };
    return { ClassDeclaration: checkClass, ClassExpression: checkClass };
  },
};
