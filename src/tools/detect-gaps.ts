// ============================================================
// TOOL: DETECT GAPS
// Cross-analyzes available models. Runs partial analysis when
// not all models are present.
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import { AlignmentEngine, AlignmentGap } from '../core/pipeline/alignment.engine';
import { BusinessModel } from '../core/models/business.model';
import { ApiModel } from '../core/models/api.model';
import { CodebaseModel } from '../core/models/codebase.model';

export interface DetectGapsInput {
  businessModelPath?: string;
  apiModelPath?: string;
  codebaseModelPath?: string;
  outputDir?: string;
}

export async function detectGaps(input: DetectGapsInput) {
  const loadJson = <T>(p?: string): T | undefined => {
    if (!p || !fs.existsSync(p)) return undefined;
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
  };

  // Resolve defaults from outputDir cache
  const cacheDir = input.outputDir ? path.join(input.outputDir, '.mcp', 'cache') : '.mcp/cache';

  const businessModelPath = input.businessModelPath || path.join(cacheDir, 'business-model.json');
  const apiModelPath = input.apiModelPath || path.join(cacheDir, 'api-model.json');
  const codebaseModelPath = input.codebaseModelPath || path.join(cacheDir, 'codebase-model.json');

  const businessModel = loadJson<BusinessModel>(businessModelPath);
  const apiModel = loadJson<ApiModel>(apiModelPath);
  const codebaseModel = loadJson<CodebaseModel>(codebaseModelPath);

  const available = [
    businessModel && 'business',
    apiModel && 'api',
    codebaseModel && 'codebase',
  ].filter(Boolean);

  if (available.length === 0) {
    return {
      success: false, gaps: [], score: 0,
      errors: ['No model files found — run ingest-business, ingest-api, or scan-codebase first'],
    };
  }

  // Build stub models for missing inputs so alignment engine can run partially
  const effectiveBusiness = businessModel || {
    version: '0', analyzedAt: '', sources: [], entities: [], flows: [],
    rules: [], requirements: [], summary: 'Not available',
  } as BusinessModel;

  const effectiveApi = apiModel || {
    version: '0', analyzedAt: '', sources: [], contracts: [], allEndpoints: [], allSchemas: {},
  } as ApiModel;

  const effectiveCodebase = codebaseModel || {
    version: '0', analyzedAt: '', rootPath: '', framework: 'unknown' as const,
    components: [], hooks: [], duplicates: [], architecturePatterns: [],
    stats: { totalFiles: 0, totalComponents: 0, totalHooks: 0, totalApiCalls: 0,
             serverComponents: 0, clientComponents: 0, avgComponentComplexity: 0,
             avgHooksPerComponent: 0, duplicateRatio: 0 },
  } as CodebaseModel;

  const engine = new AlignmentEngine();
  const result = engine.analyze(effectiveBusiness, effectiveApi, effectiveCodebase);

  const outCacheDir = path.join(input.outputDir || '.', '.mcp', 'cache');
  fs.mkdirSync(outCacheDir, { recursive: true });
  fs.writeFileSync(path.join(outCacheDir, 'alignment-result.json'), JSON.stringify(result, null, 2));

  return {
    success: true,
    ...result,
    availableModels: available,
    errors: [],
  };
}
