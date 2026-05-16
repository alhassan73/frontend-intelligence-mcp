// ============================================================
// TOOL: SUGGEST REFACTORS
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import { RefactorEngine } from '../core/pipeline/refactor.engine';
import { CodebaseModel, CodebaseViolation } from '../core/models/codebase.model';
import { AlignmentGap } from '../core/pipeline/alignment.engine';

export interface SuggestRefactorsInput {
  codebaseModelPath?: string;
  alignmentResultPath?: string;
  outputDir?: string;
}

export async function suggestRefactors(input: SuggestRefactorsInput) {
  const loadJson = <T>(p?: string): T | undefined => {
    if (!p || !fs.existsSync(p)) return undefined;
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
  };

  const codebaseModel = loadJson<CodebaseModel>(input.codebaseModelPath);
  const alignmentResult = loadJson<{ gaps: AlignmentGap[] }>(input.alignmentResultPath);

  if (!codebaseModel) {
    return { success: false, plans: [], errors: ['Missing codebase model — run scan-codebase first'] };
  }

  const engine = new RefactorEngine();
  const violations: CodebaseViolation[] = [];  // would come from violations stored in cache
  const gaps: AlignmentGap[] = alignmentResult?.gaps || [];

  const plans = engine.generatePlans(codebaseModel, violations, gaps);

  if (input.outputDir) {
    const cacheDir = path.join(input.outputDir, '.mcp', 'cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, 'refactor-plans.json'), JSON.stringify(plans, null, 2));
  }

  return {
    success: true,
    plans,
    totalSteps: plans.reduce((acc, p) => acc + p.steps.length, 0),
    errors: [],
  };
}
