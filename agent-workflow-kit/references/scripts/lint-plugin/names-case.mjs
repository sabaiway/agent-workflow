const CAMEL_CASE = /^[a-z][A-Za-z0-9]*$/;
const PASCAL_CASE = /^(?=[A-Z])(?=.*[a-z])[A-Za-z0-9]+$/;
const UPPER_CASE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
const LITERAL_TYPES = new Set(['string', 'number', 'bigint', 'boolean']);

const isLiteral = (node) => {
  if (node?.type === 'Literal') return LITERAL_TYPES.has(typeof node.value);
  if (node?.type === 'TemplateLiteral') return node.expressions.length === 0;
  return node?.type === 'UnaryExpression' && ['+', '-'].includes(node.operator)
    && node.argument.type === 'Literal' && typeof node.argument.value === 'number';
};

const isTopLevel = (node) => {
  const declaration = node.parent;
  const parent = declaration.parent;
  return parent.type === 'Program' || (parent.type === 'ExportNamedDeclaration' && parent.parent.type === 'Program');
};

const getBindings = (pattern) => {
  if (!pattern) return [];
  switch (pattern.type) {
    case 'Identifier': return [pattern];
    case 'RestElement': return getBindings(pattern.argument);
    case 'AssignmentPattern': return getBindings(pattern.left);
    case 'ArrayPattern': return pattern.elements.flatMap(getBindings);
    case 'ObjectPattern': return pattern.properties.flatMap(getBindings);
    case 'Property': return getBindings(pattern.value);
    default: return [];
  }
};

export const namesCase = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { binding: 'Binding {{name}} breaks the names-case rule.' },
  },
  create: (context) => {
    const checkBindings = (pattern, { pascal = false, upper = false } = {}) => {
      for (const node of getBindings(pattern)) {
        const { name } = node;
        if (CAMEL_CASE.test(name) || (pascal && PASCAL_CASE.test(name)) || (upper && UPPER_CASE.test(name))) continue;
        context.report({ node, messageId: 'binding', data: { name } });
      }
    };
    const checkFunction = (node) => {
      checkBindings(node.id, { pascal: true });
      node.params.forEach((parameter) => checkBindings(parameter));
    };
    const checkClass = (node) => checkBindings(node.id, { pascal: true });
    return {
      VariableDeclarator: (node) => {
        const constant = node.parent.kind === 'const';
        const literal = isLiteral(node.init);
        checkBindings(node.id, { pascal: constant && !literal, upper: constant && literal && isTopLevel(node) });
      },
      FunctionDeclaration: checkFunction,
      FunctionExpression: checkFunction,
      ArrowFunctionExpression: checkFunction,
      ClassDeclaration: checkClass,
      ClassExpression: checkClass,
      CatchClause: (node) => checkBindings(node.param),
    };
  },
};
