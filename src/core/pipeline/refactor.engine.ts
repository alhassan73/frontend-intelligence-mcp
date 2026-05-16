// ============================================================
// REFACTOR ENGINE
// Generates step-by-step refactoring plans based on detected
// violations, duplicates, and alignment gaps.
// ============================================================

import { CodebaseViolation, CodebaseModel, DuplicatePattern } from '../models/codebase.model';
import { AlignmentGap } from './alignment.engine';

export interface RefactorStep {
  order: number;
  title: string;
  description: string;
  type: 'extract' | 'rename' | 'move' | 'split' | 'merge' | 'delete' | 'create' | 'update';
  targetFile?: string;
  newFile?: string;
  codeExample?: string;
  effort: 'trivial' | 'small' | 'medium' | 'large' | 'epic';
  risk: 'none' | 'low' | 'medium' | 'high';
  rollback: string;
  dependencies: number[];  // step orders that must complete first
}

export interface RefactorPlan {
  id: string;
  title: string;
  description: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  estimatedEffort: string;
  steps: RefactorStep[];
  breakingChanges: string[];
  backwardCompatibilityNotes: string[];
  testingRequirements: string[];
}

export class RefactorEngine {
  generatePlans(
    model: CodebaseModel,
    violations: CodebaseViolation[],
    gaps: AlignmentGap[]
  ): RefactorPlan[] {
    const plans: RefactorPlan[] = [];
    let planCounter = 0;

    // Plan: Extract God Components
    const godComponents = violations.filter((v) => v.type === 'god-component');
    if (godComponents.length > 0) {
      plans.push(this.planGodComponentRefactor(godComponents, ++planCounter));
    }

    // Plan: Extract Duplicate API Calls into Hooks
    const apiDuplicates = model.duplicates.filter((d) => d.type === 'api-call');
    if (apiDuplicates.length > 0) {
      plans.push(this.planDuplicateApiExtraction(apiDuplicates, ++planCounter));
    }

    // Plan: Fix API-to-Codebase Gaps (missing implementations)
    const missingImplementations = gaps.filter((g) => g.type === 'api-to-codebase' && g.severity === 'high');
    if (missingImplementations.length > 0) {
      plans.push(this.planMissingImplementations(missingImplementations, ++planCounter));
    }

    // Plan: Business-to-API Gaps (missing endpoints)
    const missingEndpoints = gaps.filter((g) => g.type === 'business-to-api');
    if (missingEndpoints.length > 0) {
      plans.push(this.planMissingEndpoints(missingEndpoints, ++planCounter));
    }

    return plans.sort((a, b) => {
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[a.priority] - order[b.priority];
    });
  }

  private planGodComponentRefactor(violations: CodebaseViolation[], id: number): RefactorPlan {
    const steps: RefactorStep[] = [];
    violations.forEach((v, i) => {
      const componentName = v.message.match(/"([^"]+)"/)?.[1] || 'Component';
      steps.push(
        {
          order: i * 4 + 1,
          title: `Audit ${componentName} responsibilities`,
          description: `List all distinct concerns in ${componentName}: data fetching, presentation, business logic, error handling`,
          type: 'extract',
          targetFile: v.filePath,
          effort: 'small',
          risk: 'none',
          rollback: 'No code changes yet — analysis only',
          dependencies: [],
        },
        {
          order: i * 4 + 2,
          title: `Extract data-fetching from ${componentName} into a hook`,
          description: `Create use${componentName}Data hook that wraps all API calls from ${componentName}`,
          type: 'extract',
          targetFile: v.filePath,
          newFile: `hooks/use${componentName}Data.ts`,
          codeExample: `export function use${componentName}Data() {\n  const { data, isLoading, error } = useSWR('/api/...', fetcher);\n  return { data, isLoading, error };\n}`,
          effort: 'small',
          risk: 'low',
          rollback: 'Revert hook extraction and inline the calls back',
          dependencies: [i * 4 + 1],
        },
        {
          order: i * 4 + 3,
          title: `Split ${componentName} into sub-components`,
          description: 'Identify logical UI sections and extract them into focused presentational components',
          type: 'split',
          targetFile: v.filePath,
          effort: 'medium',
          risk: 'medium',
          rollback: 'Git revert the split commits; components are independently testable',
          dependencies: [i * 4 + 2],
        },
        {
          order: i * 4 + 4,
          title: `Add tests for ${componentName} sub-components`,
          description: 'Write unit tests for each extracted sub-component to ensure behavioral parity',
          type: 'create',
          effort: 'medium',
          risk: 'none',
          rollback: 'Delete test files',
          dependencies: [i * 4 + 3],
        }
      );
    });

    return {
      id: `PLAN-${id}`,
      title: 'God Component Decomposition',
      description: `Decompose ${violations.length} oversized components into focused, testable units`,
      priority: 'high',
      estimatedEffort: `${violations.length * 2}-${violations.length * 4} hours`,
      steps,
      breakingChanges: ['Component prop interfaces may change during split'],
      backwardCompatibilityNotes: ['Create re-export barrel files to preserve import paths'],
      testingRequirements: ['Unit tests for each extracted component', 'Integration tests for data flow'],
    };
  }

  private planDuplicateApiExtraction(duplicates: DuplicatePattern[], id: number): RefactorPlan {
    const steps: RefactorStep[] = duplicates.flatMap((dup, i) => {
      const hookName = `use${this.toPascalCase(dup.id.replace('dup-api-', ''))}Data`;
      return [
        {
          order: i * 2 + 1,
          title: `Create shared hook ${hookName}`,
          description: `Extract the API call "${dup.description}" into a reusable custom hook`,
          type: 'create' as const,
          newFile: `hooks/${hookName}.ts`,
          codeExample: `export function ${hookName}() {\n  return useSWR('/api/...', fetcher);\n}`,
          effort: 'trivial' as const,
          risk: 'low' as const,
          rollback: 'Delete the hook file and revert call sites',
          dependencies: [],
        },
        {
          order: i * 2 + 2,
          title: `Migrate call sites to ${hookName}`,
          description: `Replace the ${dup.occurrences.length} direct API calls with the new shared hook`,
          type: 'update' as const,
          effort: 'small' as const,
          risk: 'medium' as const,
          rollback: 'Revert each file individually from git',
          dependencies: [i * 2 + 1],
        },
      ];
    });

    return {
      id: `PLAN-${id}`,
      title: 'Deduplicate API Calls via Shared Hooks',
      description: `Consolidate ${duplicates.length} duplicate API call patterns into reusable hooks`,
      priority: 'medium',
      estimatedEffort: `${duplicates.length * 1}-${duplicates.length * 2} hours`,
      steps,
      breakingChanges: [],
      backwardCompatibilityNotes: ['Shared hooks return the same data shape as original calls'],
      testingRequirements: ['Mock API responses in hook tests', 'Verify all call sites return correct data'],
    };
  }

  private planMissingImplementations(gaps: AlignmentGap[], id: number): RefactorPlan {
    const steps: RefactorStep[] = gaps.flatMap((gap, i) => [
      {
        order: i * 3 + 1,
        title: `Create data hook for: ${gap.apiContext}`,
        description: `Build a custom hook wrapping ${gap.apiContext}`,
        type: 'create' as const,
        effort: 'small' as const,
        risk: 'low' as const,
        rollback: 'Delete hook file',
        dependencies: [],
      },
      {
        order: i * 3 + 2,
        title: `Build UI component for: ${gap.title}`,
        description: gap.description,
        type: 'create' as const,
        effort: 'medium' as const,
        risk: 'low' as const,
        rollback: 'Delete component file',
        dependencies: [i * 3 + 1],
      },
      {
        order: i * 3 + 3,
        title: `Wire component to routing`,
        description: 'Add the new component to the page routing structure',
        type: 'update' as const,
        effort: 'trivial' as const,
        risk: 'low' as const,
        rollback: 'Remove route entry',
        dependencies: [i * 3 + 2],
      },
    ]);

    return {
      id: `PLAN-${id}`,
      title: 'Implement Missing Frontend Features',
      description: `Implement ${gaps.length} frontend features that have API contracts but no UI`,
      priority: 'high',
      estimatedEffort: `${gaps.length * 4}-${gaps.length * 8} hours`,
      steps,
      breakingChanges: [],
      backwardCompatibilityNotes: ['New pages/components only — no existing code changed'],
      testingRequirements: ['E2E tests for each new user flow', 'API mock tests for hooks'],
    };
  }

  private planMissingEndpoints(gaps: AlignmentGap[], id: number): RefactorPlan {
    const steps: RefactorStep[] = gaps.map((gap, i) => ({
      order: i + 1,
      title: `Define API endpoint for: ${gap.title}`,
      description: gap.suggestion,
      type: 'create' as const,
      effort: 'small' as const,
      risk: 'low' as const,
      rollback: 'Remove endpoint from contract',
      dependencies: i > 0 ? [i] : [],
    }));

    return {
      id: `PLAN-${id}`,
      title: 'Define Missing API Endpoints',
      description: `Add ${gaps.length} missing API endpoints to contracts for business entities`,
      priority: 'critical',
      estimatedEffort: `${gaps.length * 2}-${gaps.length * 4} hours`,
      steps,
      breakingChanges: ['New endpoints may require backend team implementation'],
      backwardCompatibilityNotes: ['Adding endpoints is non-breaking for existing clients'],
      testingRequirements: ['Contract tests for each new endpoint', 'Validate against business requirements'],
    };
  }

  private toPascalCase(str: string): string {
    return str.split(/[-_/]/).map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('');
  }
}
