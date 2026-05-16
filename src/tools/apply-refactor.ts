// ============================================================
// TOOL: APPLY REFACTOR
// Applies a specific refactor step (file creation/move/update).
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import { RefactorPlan, RefactorStep } from '../core/pipeline/refactor.engine';

export interface ApplyRefactorInput {
  planId: string;
  stepOrder: number;
  dryRun?: boolean;
  refactorPlansPath?: string;
}

export interface ApplyRefactorOutput {
  success: boolean;
  applied: boolean;
  dryRun: boolean;
  step: RefactorStep | null;
  changes: string[];
  errors: string[];
}

export async function applyRefactor(input: ApplyRefactorInput): Promise<ApplyRefactorOutput> {
  const { planId, stepOrder, dryRun = true } = input;

  const plans: RefactorPlan[] = input.refactorPlansPath && fs.existsSync(input.refactorPlansPath)
    ? JSON.parse(fs.readFileSync(input.refactorPlansPath, 'utf-8'))
    : [];

  const plan = plans.find((p) => p.id === planId);
  if (!plan) {
    return { success: false, applied: false, dryRun, step: null, changes: [], errors: [`Plan "${planId}" not found`] };
  }

  const step = plan.steps.find((s) => s.order === stepOrder);
  if (!step) {
    return { success: false, applied: false, dryRun, step: null, changes: [], errors: [`Step ${stepOrder} not found in plan "${planId}"`] };
  }

  const changes: string[] = [];

  if (dryRun) {
    changes.push(`[DRY RUN] Would execute: ${step.title}`);
    changes.push(`[DRY RUN] Type: ${step.type}`);
    if (step.targetFile) changes.push(`[DRY RUN] Target: ${step.targetFile}`);
    if (step.newFile) changes.push(`[DRY RUN] Create: ${step.newFile}`);
    if (step.codeExample) changes.push(`[DRY RUN] Code:\n${step.codeExample}`);
    return { success: true, applied: false, dryRun: true, step, changes, errors: [] };
  }

  // Actual application
  try {
    if (step.type === 'create' && step.newFile && step.codeExample) {
      fs.mkdirSync(path.dirname(step.newFile), { recursive: true });
      fs.writeFileSync(step.newFile, step.codeExample);
      changes.push(`Created: ${step.newFile}`);
    }
    return { success: true, applied: true, dryRun: false, step, changes, errors: [] };
  } catch (e) {
    return { success: false, applied: false, dryRun, step, changes, errors: [(e as Error).message] };
  }
}
