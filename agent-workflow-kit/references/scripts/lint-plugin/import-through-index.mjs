import { statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

const INDEX_NAME = /^index(?:\.(?:[cm]?js|jsx|[cm]?ts|tsx))?$/;
const INDEX_EXTENSIONS = ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx'];

const containsPath = (directory, file) => {
  const local = relative(directory, file);
  return !isAbsolute(local) && local !== '..' && !local.startsWith(`..${sep}`);
};

const hasIndex = (directory) => INDEX_EXTENSIONS.some((extension) =>
  statSync(join(directory, `index${extension}`), { throwIfNoEntry: false })?.isFile());

const findForeignModule = (target, importer) => {
  if (containsPath(target, importer)) return undefined;
  return findForeignModule(dirname(target), importer) ?? (hasIndex(target) ? target : undefined);
};

export const importThroughIndex = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { crossing: 'Import {{specifier}} through the outermost foreign module index.' },
  },
  create: (context) => {
    const checkSource = (node) => {
      if (node?.type !== 'Literal' || typeof node.value !== 'string' || !/^\.\.?\//.test(node.value)) return;
      const target = resolve(dirname(context.filename), node.value);
      const module = findForeignModule(target, context.filename);
      if (!module || module === target) return;
      if (dirname(target) === module && INDEX_NAME.test(basename(target))) return;
      context.report({ node, messageId: 'crossing', data: { specifier: node.value } });
    };
    const checkDeclaration = (node) => checkSource(node.source);
    return {
      ImportDeclaration: checkDeclaration,
      ExportNamedDeclaration: checkDeclaration,
      ExportAllDeclaration: checkDeclaration,
      ImportExpression: checkDeclaration,
      CallExpression: (node) => {
        if (node.callee.type === 'Identifier' && node.callee.name === 'require' && node.arguments.length === 1) checkSource(node.arguments[0]);
      },
    };
  },
};
