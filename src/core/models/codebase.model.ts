// ============================================================
// CODEBASE MODEL
// Represents the AST-derived structural analysis of a
// Next.js / React TypeScript codebase.
// ============================================================

export type ComponentType = 'page' | 'layout' | 'component' | 'widget' | 'provider' | 'hoc' | 'unknown';
export type HookType = 'custom' | 'data-fetching' | 'state' | 'effect' | 'context' | 'form' | 'unknown';
export type ApiCallMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'unknown';

export interface ComponentNode {
  id: string;
  name: string;
  filePath: string;
  relativePath: string;
  type: ComponentType;
  props: PropDefinition[];
  hooks: string[];              // hook names used
  apiCalls: ApiCallRef[];
  imports: ImportRef[];
  exports: ExportRef[];
  children: string[];           // component ids rendered inside
  parents: string[];            // component ids that render this
  stateSlices: string[];        // redux slices used
  contextUsage: string[];
  lineCount: number;
  complexity: number;           // cyclomatic complexity estimate
  hasDefaultExport: boolean;
  isServerComponent: boolean;   // Next.js RSC
  isClientComponent: boolean;   // "use client" directive
}

export interface PropDefinition {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface HookNode {
  id: string;
  name: string;
  filePath: string;
  relativePath: string;
  type: HookType;
  params: string[];
  returnType: string;
  dependencies: string[];        // other hooks / utils used
  apiCalls: ApiCallRef[];
  stateSlices: string[];
  hasAsyncLogic: boolean;
  usedIn: string[];              // component ids
}

export interface ApiCallRef {
  url: string;
  method: ApiCallMethod;
  line: number;
  via: 'fetch' | 'axios' | 'swr' | 'react-query' | 'redux-thunk' | 'custom' | 'unknown';
  handlerName?: string;
  isAuthenticated?: boolean;
}

export interface ImportRef {
  name: string;
  source: string;
  isExternal: boolean;
  isTypeOnly: boolean;
}

export interface ExportRef {
  name: string;
  isDefault: boolean;
  type: 'component' | 'hook' | 'util' | 'type' | 'constant' | 'unknown';
}

export interface DuplicatePattern {
  id: string;
  type: 'component' | 'hook' | 'logic' | 'api-call';
  description: string;
  occurrences: DuplicateOccurrence[];
  severity: 'critical' | 'high' | 'medium' | 'low';
  suggestion: string;
}

export interface DuplicateOccurrence {
  filePath: string;
  startLine: number;
  endLine: number;
  snippet: string;
}

export interface ArchitecturePattern {
  name: string;
  detected: boolean;
  confidence: number;          // 0-1
  evidence: string[];
}

export interface CodebaseModel {
  version: string;
  analyzedAt: string;
  rootPath: string;
  framework: 'next.js' | 'react' | 'vue' | 'angular' | 'unknown';
  components: ComponentNode[];
  hooks: HookNode[];
  duplicates: DuplicatePattern[];
  architecturePatterns: ArchitecturePattern[];
  stats: CodebaseStats;
}

export interface CodebaseStats {
  totalFiles: number;
  totalComponents: number;
  totalHooks: number;
  totalApiCalls: number;
  serverComponents: number;
  clientComponents: number;
  avgComponentComplexity: number;
  avgHooksPerComponent: number;
  duplicateRatio: number;
}

export interface CodebaseAnalysisResult {
  model: CodebaseModel;
  violations: CodebaseViolation[];
  insights: string[];
}

export interface CodebaseViolation {
  id: string;
  type: 'god-component' | 'missing-error-boundary' | 'prop-drilling' | 'api-call-in-render' |
        'missing-loading-state' | 'inline-style' | 'missing-memoization' | 'duplicate-logic' |
        'untyped-prop' | 'missing-key' | 'unsafe-any';
  severity: 'critical' | 'high' | 'medium' | 'low';
  filePath: string;
  line?: number;
  message: string;
  suggestion: string;
}
