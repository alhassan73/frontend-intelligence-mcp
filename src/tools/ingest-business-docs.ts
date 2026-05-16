// ============================================================
// TOOL: INGEST BUSINESS DOCS
// MCP tool handler that ingests business markdown documents.
// ============================================================

import * as path from 'path';
import * as fs from 'fs';
import fg from 'fast-glob';
import { BusinessAnalysisEngine } from '../core/pipeline/business-analysis.engine';
import { BusinessModel } from '../core/models/business.model';

export interface IngestBusinessDocsInput {
  paths: string[];     // file paths or glob patterns
  outputDir?: string;
}

export interface IngestBusinessDocsOutput {
  success: boolean;
  model: BusinessModel;
  stats: Record<string, number>;
  warnings: string[];
  errors: string[];
}

export async function ingestBusinessDocs(input: IngestBusinessDocsInput): Promise<IngestBusinessDocsOutput> {
  const engine = new BusinessAnalysisEngine();

  // Resolve all file paths from patterns
  const resolvedPaths: string[] = [];
  for (const pattern of input.paths) {
    if (pattern.includes('*')) {
      const matches = await fg(pattern.replace(/\\/g, '/'));
      resolvedPaths.push(...matches);
    } else if (fs.existsSync(pattern)) {
      if (fs.statSync(pattern).isDirectory()) {
        const files = await fg(`${pattern.replace(/\\/g, '/')}/**/*.md`);
        resolvedPaths.push(...files);
      } else {
        resolvedPaths.push(pattern);
      }
    }
  }

  if (resolvedPaths.length === 0) {
    return {
      success: false,
      model: {} as BusinessModel,
      stats: {},
      warnings: [],
      errors: ['No business documents found at the specified paths'],
    };
  }

  const result = await engine.analyze(resolvedPaths);

  // Persist model to cache
  if (input.outputDir) {
    const cacheDir = path.join(input.outputDir, '.mcp', 'cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(
      path.join(cacheDir, 'business-model.json'),
      JSON.stringify(result.model, null, 2)
    );
  }

  return {
    success: result.errors.length === 0,
    model: result.model,
    stats: {
      entities: result.stats.totalEntities,
      flows: result.stats.totalFlows,
      rules: result.stats.totalRules,
      requirements: result.stats.totalRequirements,
      filesProcessed: result.stats.sourceCount,
    },
    warnings: result.warnings,
    errors: result.errors,
  };
}
