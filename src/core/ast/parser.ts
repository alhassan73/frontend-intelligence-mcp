// ============================================================
// AST PARSER
// Uses ts-morph to traverse a TypeScript/React codebase and
// extract structured component, hook, and API call information.
// ============================================================

import {
  Project,
  SourceFile,
  Node,
  SyntaxKind,
  FunctionDeclaration,
  ArrowFunction,
  VariableDeclaration,
  CallExpression,
  JsxOpeningElement,
  JsxSelfClosingElement,
} from 'ts-morph';
import * as path from 'path';
import {
  ComponentNode,
  HookNode,
  ApiCallRef,
  ImportRef,
  ExportRef,
  PropDefinition,
  ComponentType,
  HookType,
} from '../models/codebase.model';

export interface ParseResult {
  components: ComponentNode[];
  hooks: HookNode[];
  filePath: string;
  errors: string[];
}

/**
 * Detects whether a file exports a React component.
 */
function isReactComponent(name: string, node: FunctionDeclaration | ArrowFunction | VariableDeclaration): boolean {
  // Heuristic: PascalCase name
  if (!name || !/^[A-Z]/.test(name)) return false;
  // Check for JSX return
  const text = node.getText();
  return text.includes('return (') || text.includes('return<') || text.includes('<>') || text.includes('jsx');
}

/**
 * Detects whether a function is a custom React hook.
 */
function isReactHook(name: string): boolean {
  return /^use[A-Z]/.test(name);
}

/**
 * Classifies a component type based on file path heuristics.
 */
function classifyComponentType(filePath: string): ComponentType {
  const rel = filePath.replace(/\\/g, '/').toLowerCase();
  if (rel.includes('/pages/') || rel.includes('/app/') && rel.endsWith('page.tsx')) return 'page';
  if (rel.includes('/layout') || rel.endsWith('layout.tsx')) return 'layout';
  if (rel.includes('/provider') || rel.includes('Provider')) return 'provider';
  if (rel.includes('/hoc/') || /with[A-Z]/.test(filePath)) return 'hoc';
  if (rel.includes('/widget')) return 'widget';
  if (rel.includes('/component')) return 'component';
  return 'component';
}

/**
 * Classifies hook type based on name heuristics.
 */
function classifyHookType(name: string): HookType {
  const lower = name.toLowerCase();
  if (lower.includes('fetch') || lower.includes('data') || lower.includes('query') || lower.includes('mutation')) return 'data-fetching';
  if (lower.includes('form')) return 'form';
  if (lower.includes('context') || lower.includes('store')) return 'context';
  if (lower.includes('state')) return 'state';
  if (lower.includes('effect')) return 'effect';
  return 'custom';
}

/**
 * Extracts API call references from a source text.
 */
function extractApiCalls(text: string, filePath: string): ApiCallRef[] {
  const calls: ApiCallRef[] = [];

  // fetch() calls
  const fetchRegex = /fetch\s*\(\s*[`'"](.*?)[`'"]/g;
  let match;
  while ((match = fetchRegex.exec(text)) !== null) {
    calls.push({
      url: match[1],
      method: text.substring(Math.max(0, match.index - 100), match.index).includes('POST') ? 'POST' : 'GET',
      line: text.substring(0, match.index).split('\n').length,
      via: 'fetch',
    });
  }

  // axios calls
  const axiosRegex = /axios\.(get|post|put|patch|delete)\s*\(\s*[`'"](.*?)[`'"]/g;
  while ((match = axiosRegex.exec(text)) !== null) {
    calls.push({
      url: match[2],
      method: match[1].toUpperCase() as ApiCallRef['method'],
      line: text.substring(0, match.index).split('\n').length,
      via: 'axios',
    });
  }

  // useSWR
  const swrRegex = /useSWR\s*\(\s*[`'"](.*?)[`'"]/g;
  while ((match = swrRegex.exec(text)) !== null) {
    calls.push({
      url: match[1],
      method: 'GET',
      line: text.substring(0, match.index).split('\n').length,
      via: 'swr',
    });
  }

  // useQuery (react-query)
  const queryRegex = /useQuery\s*\(\s*\[.*?\],\s*\(\)\s*=>\s*(?:fetch|axios)/g;
  while ((match = queryRegex.exec(text)) !== null) {
    calls.push({
      url: 'dynamic',
      method: 'GET',
      line: text.substring(0, match.index).split('\n').length,
      via: 'react-query',
    });
  }

  return calls;
}

/**
 * Extracts import references from a source file.
 */
function extractImports(sourceFile: SourceFile): ImportRef[] {
  return sourceFile.getImportDeclarations().map((imp) => ({
    name: imp.getDefaultImport()?.getText() || imp.getNamespaceImport()?.getText() || imp.getModuleSpecifierValue(),
    source: imp.getModuleSpecifierValue(),
    isExternal: !imp.getModuleSpecifierValue().startsWith('.'),
    isTypeOnly: imp.isTypeOnly(),
  }));
}

/**
 * Extracts export references from a source file.
 */
function extractExports(sourceFile: SourceFile): ExportRef[] {
  const exports: ExportRef[] = [];

  sourceFile.getExportedDeclarations().forEach((decls, name) => {
    decls.forEach((decl) => {
      let type: ExportRef['type'] = 'unknown';
      if (Node.isFunctionDeclaration(decl) || Node.isArrowFunction(decl)) {
        type = isReactHook(name) ? 'hook' : /^[A-Z]/.test(name) ? 'component' : 'util';
      } else if (Node.isInterfaceDeclaration(decl) || Node.isTypeAliasDeclaration(decl)) {
        type = 'type';
      } else if (Node.isVariableDeclaration(decl)) {
        type = 'constant';
      }
      exports.push({ name, isDefault: false, type });
    });
  });

  const defaultExport = sourceFile.getDefaultExportSymbol();
  if (defaultExport) {
    exports.push({ name: 'default', isDefault: true, type: 'unknown' });
  }

  return exports;
}

/**
 * Main AST Parser class.
 */
export class AstParser {
  private project: Project;

  constructor(tsConfigPath?: string) {
    this.project = new Project({
      tsConfigFilePath: tsConfigPath,
      skipAddingFilesFromTsConfig: !tsConfigPath,
    });
  }

  /**
   * Add source files to the project by glob patterns.
   */
  addSourceFiles(patterns: string[]): void {
    patterns.forEach((p) => this.project.addSourceFilesAtPaths(p));
  }

  /**
   * Parse a single source file and extract structural info.
   */
  parseFile(filePath: string): ParseResult {
    const components: ComponentNode[] = [];
    const hooks: HookNode[] = [];
    const errors: string[] = [];

    let sourceFile: SourceFile;
    try {
      sourceFile = this.project.addSourceFileAtPath(filePath);
    } catch (e) {
      return { components, hooks, filePath, errors: [`Failed to parse: ${(e as Error).message}`] };
    }

    const text = sourceFile.getFullText();
    const imports = extractImports(sourceFile);
    const exports = extractExports(sourceFile);
    const apiCalls = extractApiCalls(text, filePath);

    const isClient = text.includes('"use client"') || text.includes("'use client'");
    const isServer = !isClient && (filePath.includes('app/') || filePath.includes('server'));

    const relativePath = path.relative(process.cwd(), filePath);

    // Process function declarations
    sourceFile.getFunctions().forEach((fn) => {
      const name = fn.getName() || 'anonymous';
      if (isReactHook(name)) {
        hooks.push(buildHookNode(fn, name, filePath, relativePath, apiCalls, imports));
      } else if (isReactComponent(name, fn)) {
        components.push(buildComponentNode(fn, name, filePath, relativePath, apiCalls, imports, exports, isClient, isServer));
      }
    });

    // Process variable declarations (arrow function components/hooks)
    sourceFile.getVariableDeclarations().forEach((varDecl) => {
      const name = varDecl.getName();
      const initializer = varDecl.getInitializer();
      if (!initializer) return;
      if (Node.isArrowFunction(initializer)) {
        const text = initializer.getText();
        if (isReactHook(name)) {
          hooks.push(buildHookNode(initializer, name, filePath, relativePath, apiCalls, imports));
        } else if (/^[A-Z]/.test(name) && (text.includes('return') || text.includes('<'))) {
          components.push(buildComponentNode(initializer, name, filePath, relativePath, apiCalls, imports, exports, isClient, isServer));
        }
      }
    });

    return { components, hooks, filePath, errors };
  }

  /**
   * Parse all source files in the project.
   */
  parseAll(): ParseResult[] {
    return this.project.getSourceFiles().map((sf) => this.parseFile(sf.getFilePath()));
  }
}

// ── Builder Helpers ──────────────────────────────────────────

function buildComponentNode(
  node: FunctionDeclaration | ArrowFunction,
  name: string,
  filePath: string,
  relativePath: string,
  apiCalls: ApiCallRef[],
  imports: ImportRef[],
  exports: ExportRef[],
  isClient: boolean,
  isServer: boolean
): ComponentNode {
  const text = node.getText();
  const hookNames = extractHookNames(text);
  const stateSlices = extractReduxSlices(text);
  const contextUsage = extractContextUsage(text);

  return {
    id: `${relativePath}::${name}`,
    name,
    filePath,
    relativePath,
    type: classifyComponentType(filePath),
    props: extractProps(node),
    hooks: hookNames,
    apiCalls,
    imports,
    exports,
    children: [],
    parents: [],
    stateSlices,
    contextUsage,
    lineCount: text.split('\n').length,
    complexity: estimateComplexity(text),
    hasDefaultExport: exports.some((e) => e.isDefault),
    isServerComponent: isServer,
    isClientComponent: isClient,
  };
}

function buildHookNode(
  node: FunctionDeclaration | ArrowFunction,
  name: string,
  filePath: string,
  relativePath: string,
  apiCalls: ApiCallRef[],
  imports: ImportRef[]
): HookNode {
  const text = node.getText();
  return {
    id: `${relativePath}::${name}`,
    name,
    filePath,
    relativePath,
    type: classifyHookType(name),
    params: [],
    returnType: 'unknown',
    dependencies: imports.filter((i) => !i.isExternal).map((i) => i.source),
    apiCalls,
    stateSlices: extractReduxSlices(text),
    hasAsyncLogic: text.includes('async') || text.includes('await'),
    usedIn: [],
  };
}

function extractHookNames(text: string): string[] {
  const matches = text.match(/use[A-Z]\w+/g) || [];
  return [...new Set(matches)];
}

function extractReduxSlices(text: string): string[] {
  const matches = text.match(/useSelector|useDispatch|use\w+Slice/g) || [];
  return [...new Set(matches)];
}

function extractContextUsage(text: string): string[] {
  const matches = text.match(/useContext\s*\(\s*(\w+)/g) || [];
  return matches.map((m) => m.replace(/useContext\s*\(\s*/, ''));
}

function extractProps(node: FunctionDeclaration | ArrowFunction): PropDefinition[] {
  const props: PropDefinition[] = [];
  const params = Node.isFunctionDeclaration(node) ? node.getParameters() : (node as ArrowFunction).getParameters();
  params.forEach((param) => {
    const typeNode = param.getTypeNode();
    if (typeNode) {
      props.push({
        name: param.getName(),
        type: typeNode.getText(),
        required: !param.hasQuestionToken(),
      });
    }
  });
  return props;
}

function estimateComplexity(text: string): number {
  let score = 1;
  const patterns = [/if\s*\(/, /else\s*{/, /\?\s*/, /&&/, /\|\|/, /for\s*\(/, /while\s*\(/, /switch\s*\(/, /catch\s*\(/];
  patterns.forEach((p) => {
    const matches = text.match(p) || [];
    score += matches.length;
  });
  return score;
}
