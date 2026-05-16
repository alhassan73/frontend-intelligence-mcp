// ============================================================
// AST ANALYZER
// Higher-level analysis over parsed AST output:
// - detects duplicates
// - cross-links components/hooks
// - computes metrics
// ============================================================

import * as path from 'path';
import { ComponentNode, HookNode, DuplicatePattern, DuplicateOccurrence, ArchitecturePattern, CodebaseStats } from '../models/codebase.model';
import { ParseResult } from './parser';

export class AstAnalyzer {
  private components: ComponentNode[] = [];
  private hooks: HookNode[] = [];

  ingest(results: ParseResult[]): void {
    results.forEach((r) => {
      this.components.push(...r.components);
      this.hooks.push(...r.hooks);
    });
    this.buildRelationships();
  }

  /**
   * Cross-link parent/child component relationships via JSX usage detection.
   * Since we don't have full JSX render-tree, we use import-based heuristics.
   */
  private buildRelationships(): void {
    const componentByName = new Map<string, ComponentNode>();
    this.components.forEach((c) => componentByName.set(c.name, c));

    this.components.forEach((component) => {
      component.imports.forEach((imp) => {
        if (!imp.isExternal) {
          const importedName = path.basename(imp.source).replace(/\.[^.]+$/, '');
          // Check if the imported item is a known component
          componentByName.forEach((target, targetName) => {
            if (
              targetName.toLowerCase() === importedName.toLowerCase() ||
              target.filePath.endsWith(imp.source.replace(/^\.\//, ''))
            ) {
              if (!component.children.includes(target.id)) component.children.push(target.id);
              if (!target.parents.includes(component.id)) target.parents.push(component.id);
            }
          });
        }
      });
    });

    // Link hooks to components
    const hookByName = new Map<string, HookNode>();
    this.hooks.forEach((h) => hookByName.set(h.name, h));

    this.components.forEach((component) => {
      component.hooks.forEach((hookName) => {
        const hook = hookByName.get(hookName);
        if (hook && !hook.usedIn.includes(component.id)) {
          hook.usedIn.push(component.id);
        }
      });
    });
  }

  /**
   * Detect duplicate API calls across components/hooks.
   */
  detectDuplicates(): DuplicatePattern[] {
    const duplicates: DuplicatePattern[] = [];
    const apiUrlMap = new Map<string, { componentId: string; filePath: string; line: number }[]>();

    [...this.components, ...this.hooks].forEach((node) => {
      node.apiCalls.forEach((call) => {
        const normalized = call.url.replace(/^\/api\//, '').toLowerCase();
        if (!apiUrlMap.has(normalized)) apiUrlMap.set(normalized, []);
        apiUrlMap.get(normalized)!.push({
          componentId: node.id,
          filePath: node.filePath,
          line: call.line,
        });
      });
    });

    apiUrlMap.forEach((occurrences, url) => {
      if (occurrences.length >= 2) {
        duplicates.push({
          id: `dup-api-${url}`,
          type: 'api-call',
          description: `API endpoint "/${url}" is called from ${occurrences.length} different places without a shared hook`,
          occurrences: occurrences.map((o) => ({
            filePath: o.filePath,
            startLine: o.line,
            endLine: o.line,
            snippet: `API call to /${url}`,
          })),
          severity: occurrences.length >= 4 ? 'high' : 'medium',
          suggestion: `Extract API call into a shared custom hook (e.g. use${this.toPascalCase(url)}Data)`,
        });
      }
    });

    // Detect components that look nearly identical by name patterns
    const nameGroups = new Map<string, ComponentNode[]>();
    this.components.forEach((c) => {
      const base = c.name.replace(/^(Mobile|Desktop|Tablet|Small|Large|Dark|Light)/, '');
      if (!nameGroups.has(base)) nameGroups.set(base, []);
      nameGroups.get(base)!.push(c);
    });

    nameGroups.forEach((nodes, base) => {
      if (nodes.length >= 2) {
        duplicates.push({
          id: `dup-comp-${base}`,
          type: 'component',
          description: `Multiple variant components for "${base}" detected — consider using props/composition`,
          occurrences: nodes.map((n) => ({
            filePath: n.filePath,
            startLine: 1,
            endLine: n.lineCount,
            snippet: `Component: ${n.name}`,
          })),
          severity: 'medium',
          suggestion: `Merge ${nodes.map((n) => n.name).join(', ')} into a single component with variant props`,
        });
      }
    });

    return duplicates;
  }

  /**
   * Detect architecture patterns (atomic design, feature folders, etc.).
   */
  detectArchitecturePatterns(): ArchitecturePattern[] {
    const allPaths = this.components.map((c) => c.filePath);

    const atomicDesign = this.checkPattern(allPaths, ['/atoms/', '/molecules/', '/organisms/']);
    const featureFolders = this.checkPattern(allPaths, ['/features/', '/modules/', '/domains/']);
    const colocation = this.checkPattern(allPaths, ['.test.', '.spec.', '.stories.']);
    const layeredArch = this.checkPattern(allPaths, ['/api/', '/hooks/', '/components/', '/utils/']);

    return [
      { name: 'Atomic Design', detected: atomicDesign > 0.3, confidence: atomicDesign, evidence: ['Atom/Molecule/Organism folder structure'] },
      { name: 'Feature Folders', detected: featureFolders > 0.3, confidence: featureFolders, evidence: ['Feature/Module/Domain based grouping'] },
      { name: 'Co-location', detected: colocation > 0.1, confidence: colocation, evidence: ['Tests/stories next to components'] },
      { name: 'Layered Architecture', detected: layeredArch > 0.3, confidence: layeredArch, evidence: ['api/hooks/components/utils separation'] },
    ];
  }

  /**
   * Compute overall codebase statistics.
   */
  computeStats(): CodebaseStats {
    const totalApiCalls = [...this.components, ...this.hooks]
      .reduce((acc, n) => acc + n.apiCalls.length, 0);

    const avgComplexity = this.components.length
      ? this.components.reduce((a, c) => a + c.complexity, 0) / this.components.length
      : 0;

    const avgHooks = this.components.length
      ? this.components.reduce((a, c) => a + c.hooks.length, 0) / this.components.length
      : 0;

    return {
      totalFiles: [...new Set([...this.components, ...this.hooks].map((n) => n.filePath))].length,
      totalComponents: this.components.length,
      totalHooks: this.hooks.length,
      totalApiCalls,
      serverComponents: this.components.filter((c) => c.isServerComponent).length,
      clientComponents: this.components.filter((c) => c.isClientComponent).length,
      avgComponentComplexity: Math.round(avgComplexity * 100) / 100,
      avgHooksPerComponent: Math.round(avgHooks * 100) / 100,
      duplicateRatio: 0, // filled after detectDuplicates
    };
  }

  getComponents(): ComponentNode[] { return this.components; }
  getHooks(): HookNode[] { return this.hooks; }

  // ── Private helpers ──

  private checkPattern(paths: string[], segments: string[]): number {
    if (!paths.length) return 0;
    const hits = paths.filter((p) => segments.some((s) => p.replace(/\\/g, '/').includes(s)));
    return hits.length / paths.length;
  }

  private toPascalCase(str: string): string {
    return str.split(/[-_/]/).map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('');
  }
}
