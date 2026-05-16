// ============================================================
// TOOL: SCAN CODEBASE
// ============================================================

import * as path from 'path';
import * as fs from 'fs';
import { CodebaseAnalysisEngine } from '../core/pipeline/codebase-analysis.engine';
import { CodebaseModel } from '../core/models/codebase.model';

export interface ScanCodebaseInput {
  rootPath: string;
  tsConfigPath?: string;
  outputDir?: string;
}

export interface ScanCodebaseOutput {
  success: boolean;
  model: CodebaseModel;
  violations: Array<{ id: string; type: string; severity: string; message: string; filePath: string }>;
  insights: string[];
  errors: string[];
}

export async function scanCodebase(input: ScanCodebaseInput): Promise<ScanCodebaseOutput> {
  const engine = new CodebaseAnalysisEngine();

  try {
    const result = await engine.analyze(input.rootPath, input.tsConfigPath);

    if (input.outputDir) {
      const cacheDir = path.join(input.outputDir, '.mcp', 'cache');
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(path.join(cacheDir, 'codebase-model.json'), JSON.stringify(result.model, null, 2));
    }

    return {
      success: true,
      model: result.model,
      violations: result.violations.map((v) => ({
        id: v.id,
        type: v.type,
        severity: v.severity,
        message: v.message,
        filePath: v.filePath,
      })),
      insights: result.insights,
      errors: [],
    };
  } catch (e) {
    return {
      success: false,
      model: {} as CodebaseModel,
      violations: [],
      insights: [],
      errors: [`Codebase scan failed: ${(e as Error).message}`],
    };
  }
}
