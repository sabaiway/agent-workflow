const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression']);
const OVERLOAD_TYPE = 'TSDeclareFunction';

const usesOwnThis = (node, visitorKeys) => {
  if (!node || FUNCTION_TYPES.has(node.type)) return false;
  if (node.type === 'ThisExpression') return true;
  return (visitorKeys[node.type] ?? []).some((key) => {
    const child = node[key];
    return Array.isArray(child)
      ? child.some((entry) => usesOwnThis(entry, visitorKeys))
      : usesOwnThis(child, visitorKeys);
  });
};

const isOverload = (node) => {
  if (node.type !== 'FunctionDeclaration') return false;
  const declaration = node.parent.type === 'ExportNamedDeclaration' ? node.parent : node;
  const siblings = declaration.parent.body;
  if (!Array.isArray(siblings)) return false;
  return siblings.some((sibling) => {
    const candidate = sibling.type === 'ExportNamedDeclaration' ? sibling.declaration : sibling;
    return candidate?.type === OVERLOAD_TYPE && candidate.id?.name === node.id?.name;
  });
};

const isRequiredMethod = (node) => node.parent.type === 'MethodDefinition'
  || (node.parent.type === 'Property' && ['get', 'set'].includes(node.parent.kind));

export const arrowFunctions = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { replace: 'Use an arrow function instead of this function or method.' },
  },
  create: (context) => {
    const checkFunction = (node) => {
      if (node.generator || isRequiredMethod(node) || isOverload(node)) return;
      if (usesOwnThis(node.body, context.sourceCode.visitorKeys)) return;
      context.report({ node, messageId: 'replace' });
    };
    return { FunctionDeclaration: checkFunction, FunctionExpression: checkFunction };
  },
};
