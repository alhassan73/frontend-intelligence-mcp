// ============================================================
// API ANALYSIS ENGINE
// Phase 2: Ingests API contract files in ANY format:
//   - OpenAPI 3.x / Swagger 2.x  (.yaml, .yml, .json)
//   - Plain text / prose          (.txt, .md, .doc, .docx, .text)
//   - Mixed format glob patterns
//
// Plain-text files are parsed with the PlainTextApiParser which
// extracts endpoint declarations using heuristic patterns.
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import { ApiModel, ApiAnalysisResult, ApiContract, ApiEndpoint, ApiTag } from '../models/api.model';
import { ApiRulesEngine } from '../rules-engine/api.rules';
import { parsePlainTextApiContract } from './plain-text-api.parser';

interface OpenApiDoc {
  openapi?: string;
  swagger?: string;
  info?: { title?: string; version?: string };
  servers?: Array<{ url: string }>;
  paths?: Record<string, Record<string, unknown>>;
  components?: { schemas?: Record<string, unknown> };
  tags?: Array<{ name: string; description?: string }>;
}

/** File extensions treated as structured OpenAPI/JSON formats */
const STRUCTURED_EXTENSIONS = new Set(['.yaml', '.yml', '.json']);

/** File extensions treated as plain-text prose */
const PLAIN_TEXT_EXTENSIONS = new Set(['.txt', '.md', '.markdown', '.text', '.doc', '.docx', '.rst']);

/**
 * Determine how to parse a given file based on its extension and content sniff.
 */
function detectFormat(filePath: string, rawContent: string): 'openapi-yaml' | 'openapi-json' | 'plain-text' {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.yaml' || ext === '.yml') return 'openapi-yaml';
  if (ext === '.json') {
    // Quick sanity-check: is it actually valid JSON with an "openapi"/"paths" key?
    try {
      const parsed = JSON.parse(rawContent);
      if (parsed && (parsed.openapi || parsed.swagger || parsed.paths)) return 'openapi-json';
    } catch { /* fall through */ }
  }

  // .txt / .md / .doc etc. → plain text
  if (PLAIN_TEXT_EXTENSIONS.has(ext)) return 'plain-text';

  // Unknown extension: sniff the content
  const snippet = rawContent.slice(0, 500).trim();
  if (snippet.startsWith('{') || snippet.startsWith('[')) {
    try { JSON.parse(rawContent); return 'openapi-json'; } catch { /* not JSON */ }
  }
  if (snippet.startsWith('openapi:') || snippet.startsWith('swagger:') || snippet.includes('paths:')) {
    return 'openapi-yaml';
  }

  // Default to plain-text for anything else
  return 'plain-text';
}

export class ApiAnalysisEngine {
  private rulesEngine = new ApiRulesEngine();

  async analyze(contractPaths: string[]): Promise<ApiAnalysisResult> {
    const contracts: ApiContract[] = [];
    const allEndpoints: ApiEndpoint[] = [];
    const allSchemas: Record<string, unknown> = {};
    const parseWarnings: string[] = [];

    for (const filePath of contractPaths) {
      try {
        const { contract, warnings } = await this.parseContract(filePath);
        contracts.push(contract);
        allEndpoints.push(...contract.endpoints);
        Object.assign(allSchemas, contract.schemas);
        parseWarnings.push(...warnings);
      } catch (e) {
        parseWarnings.push(`⚠ Failed to parse ${path.basename(filePath)}: ${(e as Error).message}`);
      }
    }

    const model: ApiModel = {
      version: '1.0.0',
      analyzedAt: new Date().toISOString(),
      sources: contractPaths,
      contracts,
      allEndpoints,
      allSchemas: allSchemas as Record<string, import('../models/api.model').ApiSchema>,
    };

    const ruleResult = this.rulesEngine.run(model);

    return {
      model,
      violations: ruleResult.violations,
      stats: {
        totalEndpoints: allEndpoints.length,
        deprecatedEndpoints: allEndpoints.filter((e) => e.deprecated).length,
        undocumentedEndpoints: allEndpoints.filter((e) => !e.summary && !e.description).length,
        totalSchemas: Object.keys(allSchemas).length,
        contractCount: contracts.length,
      },
    };
  }

  // ── File parsing router ────────────────────────────────────────

  private async parseContract(
    filePath: string
  ): Promise<{ contract: ApiContract; warnings: string[] }> {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const format = detectFormat(filePath, raw);

    if (format === 'plain-text') {
      // Use the heuristic plain-text extractor
      const contract = parsePlainTextApiContract(raw, filePath);
      const warnings: string[] = [];
      if (contract.endpoints.length === 0) {
        warnings.push(
          `No endpoints detected in plain-text file: ${path.basename(filePath)}. ` +
          `Ensure endpoints are written as "GET /api/path" or "POST /api/resource".`
        );
      } else {
        warnings.push(
          `Extracted ${contract.endpoints.length} endpoint(s) from plain-text file: ` +
          `${path.basename(filePath)} — schemas are approximated.`
        );
      }
      return { contract, warnings };
    }

    if (format === 'openapi-yaml') {
      const yaml = await import('yaml');
      const doc = yaml.parse(raw) as OpenApiDoc;
      return { contract: this.parseOpenApi(doc, filePath), warnings: [] };
    }

    // openapi-json
    const doc = JSON.parse(raw) as OpenApiDoc;
    return { contract: this.parseOpenApi(doc, filePath), warnings: [] };
  }

  // ── Structured OpenAPI parser ──────────────────────────────────

  private parseOpenApi(doc: OpenApiDoc, filePath: string): ApiContract {
    const contractId = path.basename(filePath, path.extname(filePath));
    const endpoints: ApiEndpoint[] = [];
    let endpointCounter = 0;

    if (doc.paths) {
      Object.entries(doc.paths).forEach(([apiPath, pathItem]) => {
        const methods = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
        methods.forEach((method) => {
          const operation = (pathItem as Record<string, unknown>)[method] as Record<string, unknown> | undefined;
          if (!operation) return;

          const responses = Object.entries((operation.responses || {}) as Record<string, unknown>)
            .map(([code, resp]) => ({
              statusCode: code,
              description: (resp as Record<string, string>).description || '',
              contentType: 'application/json',
              schema: ((resp as Record<string, unknown>).content as Record<string, unknown>)
                ?.['application/json'] as import('../models/api.model').ApiSchema | undefined,
            }));

          // Extract path parameters from the path string
          const pathParams: import('../models/api.model').ApiParameter[] = [];
          const pathParamRegex = /\{(\w+)\}/g;
          let paramMatch;
          while ((paramMatch = pathParamRegex.exec(apiPath)) !== null) {
            pathParams.push({
              name: paramMatch[1],
              in: 'path',
              required: true,
              schema: { type: 'string' },
            });
          }

          const operationParams = (operation.parameters as import('../models/api.model').ApiParameter[]) || [];

          endpoints.push({
            id: `${contractId}-ep-${++endpointCounter}`,
            path: apiPath,
            method: method.toUpperCase() as ApiEndpoint['method'],
            operationId: operation.operationId as string | undefined,
            summary: operation.summary as string | undefined,
            description: operation.description as string | undefined,
            tags: (operation.tags as string[]) || [],
            parameters: [...pathParams, ...operationParams],
            requestBody: operation.requestBody
              ? { required: true, contentType: 'application/json', schema: {} }
              : undefined,
            responses,
            security: operation.security ? ['defined'] : [],
            deprecated: (operation.deprecated as boolean) || false,
            source: filePath,
          });
        });
      });
    }

    const tags: ApiTag[] = (doc.tags || []).map((t) => ({
      name: t.name,
      description: t.description,
      endpoints: endpoints.filter((e) => e.tags.includes(t.name)).map((e) => e.id),
    }));

    return {
      id: contractId,
      title: doc.info?.title || contractId,
      version: doc.info?.version || 'unknown',
      baseUrl: doc.servers?.[0]?.url,
      source: filePath,
      endpoints,
      tags,
      schemas: (doc.components?.schemas || {}) as Record<string, import('../models/api.model').ApiSchema>,
    };
  }
}
