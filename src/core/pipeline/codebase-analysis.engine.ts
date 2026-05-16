// ============================================================
// CODEBASE ANALYSIS ENGINE
// Phase 3: Scans a Next.js codebase using AST and builds
// the internal component/hook/API graph.
// ============================================================

import * as path from 'path';
import fg from 'fast-glob';
import { AstParser } from '../ast/parser';
import { AstAnalyzer } from '../ast/analyzer';
import { DependencyGraphBuilder } from '../graph/dependency.graph';
import {
  CodebaseModel, CodebaseAnalysisResult, CodebaseViolation,
} from '../models/codebase.model';

export class CodebaseAnalysisEngine {
  async analyze(rootPath: string, tsConfigPath?: string): Promise<CodebaseAnalysisResult> {
    const parser = new AstParser(tsConfigPath);
    const analyzer = new AstAnalyzer();

    // Discover TypeScript/React files
    const patterns = [
      `${rootPath}/**/*.tsx`,
      `${rootPath}/**/*.ts`,
      `!${rootPath}/**/node_modules/**`,
      `!${rootPath}/**/*.test.*`,
      `!${rootPath}/**/*.spec.*`,
      `!${rootPath}/**/*.d.ts`,
      `!${rootPath}/dist/**`,
      `!${rootPath}/.next/**`,
    ];

    const files = await fg(patterns.map((p) => p.replace(/\\/g, '/')));
    parser.addSourceFiles(files);
    const parseResults = parser.parseAll();

    // Ingest into analyzer
    analyzer.ingest(parseResults);
    const components = analyzer.getComponents();
    const hooks = analyzer.getHooks();
    const duplicates = analyzer.detectDuplicates();
    const architecturePatterns = analyzer.detectArchitecturePatterns();
    const stats = analyzer.computeStats();
    stats.duplicateRatio = duplicates.length / Math.max(1, components.length + hooks.length);

    // Build dependency graph
    const graphBuilder = new DependencyGraphBuilder();
    components.forEach((c) => {
      graphBuilder.addNode({ id: c.id, type: c.type === 'page' ? 'page' : 'component', label: c.name, filePath: c.filePath, metadata: {} });
    });
    hooks.forEach((h) => {
      graphBuilder.addNode({ id: h.id, type: 'hook', label: h.name, filePath: h.filePath, metadata: {} });
    });
    components.forEach((c) => {
      c.children.forEach((childId) => graphBuilder.addEdge({ from: c.id, to: childId, type: 'renders', weight: 1 }));
      c.hooks.forEach((hookName) => {
        const hookNode = hooks.find((h) => h.name === hookName);
        if (hookNode) graphBuilder.addEdge({ from: c.id, to: hookNode.id, type: 'uses-hook', weight: 1 });
      });
      c.apiCalls.forEach((call) => {
        const apiId = `api::${call.url}`;
        graphBuilder.addNode({ id: apiId, type: 'api', label: call.url, metadata: { method: call.method } });
        graphBuilder.addEdge({ from: c.id, to: apiId, type: 'calls-api', weight: 1 });
      });
    });

    // Detect violations
    const violations = this.detectViolations(components, hooks);

    const model: CodebaseModel = {
      version: '1.0.0',
      analyzedAt: new Date().toISOString(),
      rootPath,
      framework: this.detectFramework(files),
      components,
      hooks,
      duplicates,
      architecturePatterns,
      stats,
    };

    return {
      model,
      violations,
      insights: this.generateInsights(model, violations),
    };
  }

  private detectViolations(
    components: import('../models/codebase.model').ComponentNode[],
    hooks: import('../models/codebase.model').HookNode[]
  ): CodebaseViolation[] {
    const violations: CodebaseViolation[] = [];
    let counter = 0;

    components.forEach((c) => {
      // God component
      if (c.lineCount > 300) {
        violations.push({
          id: `CV-${++counter}`,
          type: 'god-component',
          severity: 'high',
          filePath: c.filePath,
          message: `Component "${c.name}" is ${c.lineCount} lines — likely a "God Component"`,
          suggestion: 'Break it down into smaller, focused components (aim for <150 lines)',
        });
      }
      // Too many hooks
      if (c.hooks.length > 10) {
        violations.push({
          id: `CV-${++counter}`,
          type: 'god-component',
          severity: 'medium',
          filePath: c.filePath,
          message: `Component "${c.name}" uses ${c.hooks.length} hooks — high coupling`,
          suggestion: 'Extract related hooks into a custom hook or split the component',
        });
      }
      // API calls directly in component (not via hook)
      const directApiCalls = c.apiCalls.filter(() => !c.hooks.some((h) => h.includes('use')));
      if (directApiCalls.length > 0) {
        violations.push({
          id: `CV-${++counter}`,
          type: 'api-call-in-render',
          severity: 'medium',
          filePath: c.filePath,
          message: `Component "${c.name}" makes API calls directly — not encapsulated in a hook`,
          suggestion: 'Move API calls into a custom data-fetching hook',
        });
      }
      // Untyped props
      c.props.forEach((prop) => {
        if (prop.type === 'any' || prop.type === 'unknown') {
          violations.push({
            id: `CV-${++counter}`,
            type: 'untyped-prop',
            severity: 'medium',
            filePath: c.filePath,
            message: `Prop "${prop.name}" in "${c.name}" is typed as "${prop.type}"`,
            suggestion: 'Replace with a specific interface or type',
          });
        }
      });
    });

    return violations;
  }

  private detectFramework(files: string[]): CodebaseModel['framework'] {
    const joined = files.join(' ');
    if (joined.includes('/app/') || joined.includes('/pages/')) return 'next.js';
    return 'react';
  }

  private generateInsights(model: CodebaseModel, violations: CodebaseViolation[]): string[] {
    const insights: string[] = [];
    insights.push(`Framework detected: ${model.framework}`);
    insights.push(`${model.stats.serverComponents} Server Components, ${model.stats.clientComponents} Client Components`);
    insights.push(`Average component complexity: ${model.stats.avgComponentComplexity}`);
    if (model.duplicates.length > 0) {
      insights.push(`${model.duplicates.length} duplicate patterns detected — refactoring recommended`);
    }
    if (violations.filter((v) => v.severity === 'critical').length > 0) {
      insights.push(`⚠️ Critical violations found — immediate attention required`);
    }
    return insights;
  }
}
