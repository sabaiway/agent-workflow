const NAMING_MESSAGE_ID = 'naming';
const EMPTY_COUNT = 0;
const SINGLE_ARGUMENT_COUNT = 1;
const RANGE_START_INDEX = 0;
const FIRST_EXTRA_COMPONENT_INDEX = 1;
const CAMEL_CASE = Object.freeze(/^[a-z][A-Za-z0-9]*$/);
const PASCAL_CASE = Object.freeze(/^(?=[A-Z])(?=.*[a-z])[A-Za-z0-9]+$/);
const UPPER_CASE = Object.freeze(/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/);
const TYPESCRIPT_FILENAME = Object.freeze(/\.(?:[cm]?ts|tsx)$/);
const IDENTIFIER = 'Identifier';
const LITERAL = 'Literal';
const TEMPLATE_LITERAL = 'TemplateLiteral';
const UNARY_EXPRESSION = 'UnaryExpression';
const PROPERTY = 'Property';
const PROGRAM = 'Program';
const FUNCTION_DECLARATION = 'FunctionDeclaration';
const FUNCTION_EXPRESSION = 'FunctionExpression';
const ARROW_FUNCTION_EXPRESSION = 'ArrowFunctionExpression';
const DECLARED_FUNCTION = 'TSDeclareFunction';
const CONST_KIND = 'const';
const OBJECT_NAME = 'Object';
const NUMBER_TYPE = 'number';
const PRIMITIVE_TYPES = Object.freeze(['string', NUMBER_TYPE, 'bigint', 'boolean']);
const SIGN_OPERATORS = Object.freeze(['+', '-']);
const UNARY_OPERATORS = Object.freeze([...SIGN_OPERATORS, '!', '~']);
const BINARY_OPERATORS = Object.freeze([
  ...SIGN_OPERATORS, '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>',
  '==', '!=', '===', '!==', '<', '<=', '>', '>=',
]);
const LOGICAL_OPERATORS = Object.freeze(['&&', '||', '??']);
const FUNCTION_VALUE_TYPES = Object.freeze([FUNCTION_EXPRESSION, ARROW_FUNCTION_EXPRESSION]);
const FUNCTION_TYPES = Object.freeze([FUNCTION_DECLARATION, ...FUNCTION_VALUE_TYPES, DECLARED_FUNCTION]);
const VARIABLE_CONSTRUCT = 'Variable';
const PARAMETER_CONSTRUCT = 'Parameter';
const CAMEL_FORMS = Object.freeze([CAMEL_CASE]);
const PASCAL_FORMS = Object.freeze([PASCAL_CASE]);
const UPPER_FORMS = Object.freeze([UPPER_CASE]);
const MIXED_FORMS = Object.freeze([...CAMEL_FORMS, ...PASCAL_FORMS]);
const ALL_FORMS = Object.freeze([...MIXED_FORMS, ...UPPER_FORMS]);

const unwrapExpression = (expression) => {
  if (expression?.type === 'TSSatisfiesExpression') return unwrapExpression(expression.expression);
  if (['TSAsExpression', 'TSTypeAssertion'].includes(expression?.type)
    && expression.typeAnnotation.type === 'TSTypeReference'
    && expression.typeAnnotation.typeName.type === IDENTIFIER
    && expression.typeAnnotation.typeName.name === CONST_KIND) return unwrapExpression(expression.expression);
  return expression;
};

const isPrimitiveLiteral = (expression) => {
  if (expression?.type === LITERAL) return PRIMITIVE_TYPES.includes(typeof expression.value);
  if (expression?.type === TEMPLATE_LITERAL) return expression.expressions.length === EMPTY_COUNT;
  if (expression?.type !== UNARY_EXPRESSION || !SIGN_OPERATORS.includes(expression.operator)) return false;
  const operand = unwrapExpression(expression.argument);
  return operand.type === LITERAL && typeof operand.value === NUMBER_TYPE;
};

const isModuleLevel = (declarator) => {
  const container = declarator.parent.parent;
  return container.type === PROGRAM || (container.type === 'ExportNamedDeclaration' && container.parent.type === PROGRAM);
};

const isObjectShadowed = (scope) => {
  if (!scope) return false;
  const variable = scope.set.get(OBJECT_NAME);
  const isValueBinding = variable?.defs.length > EMPTY_COUNT && variable.isValueVariable !== false;
  return isValueBinding || isObjectShadowed(scope.upper);
};

const isFreezeCall = (expression, sourceCode) => {
  const { callee, arguments: callArguments } = expression;
  return !expression.optional && callee.type === 'MemberExpression' && !callee.computed && !callee.optional
    && callee.object.type === IDENTIFIER && callee.object.name === OBJECT_NAME
    && callee.property.type === IDENTIFIER && callee.property.name === 'freeze'
    && callArguments.length === SINGLE_ARGUMENT_COUNT && !isObjectShadowed(sourceCode.getScope(expression));
};

const isConstantPart = (expression, sourceCode) => {
  const part = unwrapExpression(expression);
  if (!part) return false;
  const isPart = (child) => isConstantPart(child, sourceCode);
  const isCollectionPart = (child) => {
    if (child?.type === 'SpreadElement') return isPart(child.argument);
    if (child?.type === PROPERTY) return (!child.computed || isPart(child.key)) && isPart(child.value);
    return isPart(child);
  };
  switch (part.type) {
    case LITERAL: return isPrimitiveLiteral(part) || part.value === null || Boolean(part.regex);
    case IDENTIFIER: return UPPER_CASE.test(part.name);
    case TEMPLATE_LITERAL: return part.expressions.every(isPart);
    case 'ArrayExpression': return part.elements.every(isCollectionPart);
    case 'ObjectExpression': return part.properties.every(isCollectionPart);
    case UNARY_EXPRESSION: return UNARY_OPERATORS.includes(part.operator) && isPart(part.argument);
    case 'BinaryExpression': return BINARY_OPERATORS.includes(part.operator) && isPart(part.left) && isPart(part.right);
    case 'LogicalExpression': return LOGICAL_OPERATORS.includes(part.operator) && isPart(part.left) && isPart(part.right);
    case 'ConditionalExpression': return isPart(part.test) && isPart(part.consequent) && isPart(part.alternate);
    case 'CallExpression': return isFreezeCall(part, sourceCode) && part.arguments.every(isPart);
    default: return false;
  }
};

const getBindings = (pattern) => {
  if (!pattern) return [];
  switch (pattern.type) {
    case IDENTIFIER: return pattern.name === 'this' ? [] : [pattern];
    case 'RestElement': return getBindings(pattern.argument);
    case 'AssignmentPattern': return getBindings(pattern.left);
    case 'ArrayPattern': return pattern.elements.flatMap(getBindings);
    case 'ObjectPattern': return pattern.properties.flatMap(getBindings);
    case PROPERTY: return getBindings(pattern.value);
    case 'TSParameterProperty': return getBindings(pattern.parameter);
    default: return [];
  }
};

const getContainingFunctions = (child) => {
  const parent = child.parent;
  if (!parent) return [];
  const containingFunctions = FUNCTION_TYPES.includes(parent.type) && parent.body === child ? [parent] : [];
  return [...containingFunctions, ...getContainingFunctions(parent)];
};

export const namesCase = Object.freeze({
  meta: Object.freeze({
    type: 'problem',
    schema: Object.freeze([]),
    messages: Object.freeze({ [NAMING_MESSAGE_ID]: '{{construct}} {{name}} breaks the names-case rule.' }),
  }),
  create: (context) => {
    const functionBindings = new Map();
    const functions = [];
    const jsxFunctions = new Set();
    const reportNaming = (binding, construct) => {
      context.report({ node: binding, messageId: NAMING_MESSAGE_ID, data: { construct, name: binding.name } });
    };
    const checkBindings = (pattern, { construct, forms }) => {
      for (const binding of getBindings(pattern)) {
        if (!forms.some((form) => form.test(binding.name))) reportNaming(binding, construct);
      }
    };
    const checkVariable = (declarator) => {
      if (declarator.parent.kind !== CONST_KIND) {
        checkBindings(declarator.id, { construct: VARIABLE_CONSTRUCT, forms: CAMEL_FORMS });
        return;
      }
      const initializer = unwrapExpression(declarator.init);
      const hasSingleBinding = declarator.id.type === IDENTIFIER;
      if (hasSingleBinding && FUNCTION_VALUE_TYPES.includes(initializer?.type)) {
        functionBindings.set(initializer, declarator.id);
        return;
      }
      const isModuleBinding = hasSingleBinding && isModuleLevel(declarator);
      if (isModuleBinding && isConstantPart(initializer, context.sourceCode)) {
        checkBindings(declarator.id, { construct: 'Constant', forms: UPPER_FORMS });
        return;
      }
      if (isModuleBinding && !initializer && TYPESCRIPT_FILENAME.test(context.filename)) {
        checkBindings(declarator.id, { construct: VARIABLE_CONSTRUCT, forms: ALL_FORMS });
        return;
      }
      const forms = isPrimitiveLiteral(initializer) ? CAMEL_FORMS : MIXED_FORMS;
      checkBindings(declarator.id, { construct: VARIABLE_CONSTRUCT, forms });
    };
    const checkParameter = (parameter) => checkBindings(parameter, { construct: PARAMETER_CONSTRUCT, forms: CAMEL_FORMS });
    const checkParameters = (functionNode) => functionNode.params.forEach(checkParameter);
    const collectFunction = (functionNode) => {
      const bindings = [functionBindings.get(functionNode), functionNode.id].filter(Boolean);
      functions.push({ functionNode, bindings });
      checkParameters(functionNode);
    };
    const checkClass = (classNode) => checkBindings(classNode.id, { construct: 'Class', forms: PASCAL_FORMS });
    const markJsx = (jsxNode) => getContainingFunctions(jsxNode).forEach((functionNode) => jsxFunctions.add(functionNode));
    const checkFunctions = () => {
      const components = [];
      for (const { functionNode, bindings } of functions) {
        const holdsJsx = jsxFunctions.has(functionNode);
        const forms = holdsJsx ? MIXED_FORMS : CAMEL_FORMS;
        bindings.forEach((binding) => checkBindings(binding, { construct: 'Function', forms }));
        const componentBinding = holdsJsx && bindings.find((binding) => PASCAL_CASE.test(binding.name));
        if (componentBinding) components.push(componentBinding);
      }
      components.sort((firstBinding, secondBinding) => firstBinding.range[RANGE_START_INDEX] - secondBinding.range[RANGE_START_INDEX]);
      components.slice(FIRST_EXTRA_COMPONENT_INDEX).forEach((binding) => reportNaming(binding, 'Component'));
    };
    return {
      VariableDeclarator: checkVariable,
      [FUNCTION_DECLARATION]: collectFunction,
      [FUNCTION_EXPRESSION]: collectFunction,
      [ARROW_FUNCTION_EXPRESSION]: collectFunction,
      [DECLARED_FUNCTION]: collectFunction,
      TSEmptyBodyFunctionExpression: checkParameters,
      ClassDeclaration: checkClass,
      ClassExpression: checkClass,
      CatchClause: (clause) => checkParameter(clause.param),
      JSXElement: markJsx,
      JSXFragment: markJsx,
      [`${PROGRAM}:exit`]: checkFunctions,
    };
  },
});
