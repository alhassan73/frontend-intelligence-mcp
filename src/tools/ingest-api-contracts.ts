// ============================================================
// TOOL: INGEST API CONTRACTS
// MCP tool handler. Accepts ANY of:
//   - OpenAPI/Swagger  (.yaml, .yml, .json)
//   - Plain text/prose (.txt, .md, .doc, .text, .rst)
//   - Mixed glob patterns
// ============================================================

import * as path from 'path';
import * as fs from 'fs';
import fg from 'fast-glob';
import { ApiAnalysisEngine } from '../core/pipeline/api-analysis.engine';
import { ApiModel } from '../core/models/api.model';

/** All file extensions this tool will accept */
const SUPPORTED_EXTENSIONS = ['.yaml', '.yml', '.json', '.txt', '.md', '.markdown', '.text', '.doc', '.rst'];

export interface IngestApiContractsInput {
  paths: string[];     // file paths, directory paths, or glob patterns
  outputDir?: string;
}

export interface IngestApiContractsOutput {
  success: boolean;
  model: ApiModel;
  stats: Record<string, number>;
  violations: Array<{ id: string; severity: string; message: string }>;
  parseWarnings: string[];   // notes about plain-text extraction quality
  errors: string[];
}

export async function ingestApiContracts(input: IngestApiContractsInput): Promise<IngestApiContractsOutput> {
  const engine = new ApiAnalysisEngine();
  const resolvedPaths: string[] = [];

  for (const pattern of input.paths) {
    const normalized = pattern.replace(/\\/g, '/');

    if (normalized.includes('*')) {
      // Explicit glob — use as-is
      const matches = await fg(normalized);
      resolvedPaths.push(...matches.filter(isSupportedFile));

    } else if (fs.existsSync(pattern)) {
      const stat = fs.statSync(pattern);

      if (stat.isDirectory()) {
        // Directory → find all supported files recursively
        const glob = `${normalized}/**/*.{yaml,yml,json,txt,md,markdown,text,doc,rst}`;
        const matches = await fg(glob);
        resolvedPaths.push(...matches);

      } else if (isSupportedFile(pattern)) {
        resolvedPaths.push(pattern);

      } else {
        // Unknown extension but file exists → attempt plain-text parse
        resolvedPaths.push(pattern);
      }
    } else {
      // Path doesn't exist — could be content passed directly as a string path
      // If it's not a real path but looks like API description text, skip it
      console.warn(`⚠ Path not found: ${pattern}`);
    }
  }

  // Deduplicate
  const unique = [...new Set(resolvedPaths)];

  if (unique.length === 0) {
    return {
      success: false,
      model: {} as ApiModel,
      stats: {},
      violations: [],
      parseWarnings: [],
      errors: [
        `No API contract files found at the specified paths. ` +
        `Supported formats: OpenAPI (.yaml/.yml/.json), plain text (.txt/.md/.doc).`
      ],
    };
  }

  const result = await engine.analyze(unique);

  // Count plain-text vs structured sources
  const plainTextCount = unique.filter((f) => isPlainTextFile(f)).length;
  const structuredCount = unique.length - plainTextCount;

  const parseWarnings: string[] = [];
  if (plainTextCount > 0) {
    parseWarnings.push(
      `${plainTextCount} plain-text file(s) parsed with heuristic extraction. ` +
      `Schemas are approximated — review alignment-report.md for accuracy.`
    );
  }

  // Cache model
  if (input.outputDir) {
    const cacheDir = path.join(input.outputDir, '.mcp', 'cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(path.join(cacheDir, 'api-model.json'), JSON.stringify(result.model, null, 2));
  }

  return {
    success: true,
    model: result.model,
    stats: {
      ...result.stats,
      plainTextSources: plainTextCount,
      structuredSources: structuredCount,
    },
    violations: result.violations.map((v) => ({
      id: v.id,
      severity: v.severity,
      message: `${v.type}: ${v.message}`,
    })),
    parseWarnings,
    errors: [],
  };
}

// ── Helpers ────────────────────────────────────────────────────

function isSupportedFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return SUPPORTED_EXTENSIONS.includes(ext);
}

function isPlainTextFile(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return ['.txt', '.md', '.markdown', '.text', '.doc', '.rst'].includes(ext);
}
