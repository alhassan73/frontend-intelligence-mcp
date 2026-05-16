// ============================================================
// MCP SERVER — MAIN ENTRY POINT
// Registers all tools with the MCP SDK and starts the server.
// ============================================================

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

import { ingestBusinessDocs } from './tools/ingest-business-docs';
import { ingestApiContracts } from './tools/ingest-api-contracts';
import { scanCodebase } from './tools/scan-codebase';
import { detectGaps } from './tools/detect-gaps';
import { suggestRefactors } from './tools/suggest-refactors';
import { applyRefactor } from './tools/apply-refactor';
import { generateReports } from './tools/generate-reports';
import { simulateFeature } from './tools/simulate-feature';

// ── Tool Definitions ─────────────────────────────────────────

const TOOLS = [
  {
    name: 'ingest_business_docs',
    description: 'Ingest business documentation (markdown files) and extract entities, flows, rules, and requirements into a structured business model.',
    inputSchema: {
      type: 'object',
      properties: {
        paths: { type: 'array', items: { type: 'string' }, description: 'File paths or glob patterns to business docs' },
        outputDir: { type: 'string', description: 'Directory to cache the extracted model (optional)' },
      },
      required: ['paths'],
    },
  },
  {
    name: 'ingest_api_contracts',
    description:
      'Ingest API contract files and build a structured API model with violation detection. ' +
      'Accepts OpenAPI 3.x / Swagger 2.x (.yaml, .yml, .json) AND plain-text descriptions ' +
      '(.txt, .md, .doc, .text) where endpoints are written as "GET /api/path" or similar prose. ' +
      'Plain-text files are parsed with heuristic extraction — schemas are approximated.',
    inputSchema: {
      type: 'object',
      properties: {
        paths: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Paths or glob patterns to API contract files. Supported: .yaml, .yml, .json (OpenAPI), ' +
            '.txt, .md, .doc, .text, .rst (plain-text/prose API descriptions).',
        },
        outputDir: { type: 'string', description: 'Directory to cache results (optional)' },
      },
      required: ['paths'],
    },
  },
  {
    name: 'scan_codebase',
    description: 'Scan a Next.js / React TypeScript codebase using AST analysis. Detects components, hooks, API calls, duplicates, and architecture patterns.',
    inputSchema: {
      type: 'object',
      properties: {
        rootPath: { type: 'string', description: 'Root directory of the codebase to scan' },
        tsConfigPath: { type: 'string', description: 'Path to tsconfig.json (optional)' },
        outputDir: { type: 'string', description: 'Directory to cache results (optional)' },
      },
      required: ['rootPath'],
    },
  },
  {
    name: 'detect_gaps',
    description: 'Cross-analyze business model, API contracts, and codebase to detect misalignments and coverage gaps.',
    inputSchema: {
      type: 'object',
      properties: {
        businessModelPath: { type: 'string', description: 'Path to cached business-model.json' },
        apiModelPath: { type: 'string', description: 'Path to cached api-model.json' },
        codebaseModelPath: { type: 'string', description: 'Path to cached codebase-model.json' },
        outputDir: { type: 'string' },
      },
      required: [],
    },
  },
  {
    name: 'suggest_refactors',
    description: 'Generate prioritized refactoring plans with safe, step-by-step migration strategies.',
    inputSchema: {
      type: 'object',
      properties: {
        codebaseModelPath: { type: 'string' },
        alignmentResultPath: { type: 'string' },
        outputDir: { type: 'string' },
      },
      required: [],
    },
  },
  {
    name: 'apply_refactor',
    description: 'Apply a specific refactor step from a plan. Supports dry-run mode for safe preview.',
    inputSchema: {
      type: 'object',
      properties: {
        planId: { type: 'string', description: 'Plan ID (e.g. PLAN-1)' },
        stepOrder: { type: 'number', description: 'Step number to execute' },
        dryRun: { type: 'boolean', description: 'Preview changes without writing files (default: true)' },
        refactorPlansPath: { type: 'string', description: 'Path to cached refactor-plans.json' },
      },
      required: ['planId', 'stepOrder'],
    },
  },
  {
    name: 'generate_reports',
    description:
      'Generate comprehensive markdown reports from all cached analysis results. ' +
      'Reports are organized into subfolders: business/ (entities, requirements), ' +
      'apis/ (endpoints, violations), design/ (component quality), ' +
      'plus root-level alignment-report.md and final-gap-report.md.',
    inputSchema: {
      type: 'object',
      properties: {
        cacheDir: { type: 'string', description: 'Directory containing cached model JSON files' },
        outputDir: { type: 'string', description: 'Directory to write markdown reports (subfolders created automatically)' },
      },
      required: ['cacheDir', 'outputDir'],
    },
  },
  {
    name: 'simulate_feature',
    description: 'Simulate adding a new feature: estimates required components, hooks, and API endpoints.',
    inputSchema: {
      type: 'object',
      properties: {
        featureName: { type: 'string', description: 'Name of the feature to simulate' },
        featureDescription: { type: 'string', description: 'Description of what the feature does' },
        affectedEntities: { type: 'array', items: { type: 'string' }, description: 'Business entities involved (optional)' },
      },
      required: ['featureName', 'featureDescription'],
    },
  },
];

// ── Server Bootstrap ─────────────────────────────────────────

async function main() {
  const server = new Server(
    { name: 'frontend-intelligence-mcp', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const a = args as Record<string, unknown>;

    try {
      let result: unknown;

      switch (name) {
        case 'ingest_business_docs':
          result = await ingestBusinessDocs({ paths: a.paths as string[], outputDir: a.outputDir as string | undefined });
          break;
        case 'ingest_api_contracts':
          result = await ingestApiContracts({ paths: a.paths as string[], outputDir: a.outputDir as string | undefined });
          break;
        case 'scan_codebase':
          result = await scanCodebase({ rootPath: a.rootPath as string, tsConfigPath: a.tsConfigPath as string | undefined, outputDir: a.outputDir as string | undefined });
          break;
        case 'detect_gaps':
          result = await detectGaps({ businessModelPath: a.businessModelPath as string, apiModelPath: a.apiModelPath as string, codebaseModelPath: a.codebaseModelPath as string, outputDir: a.outputDir as string | undefined });
          break;
        case 'suggest_refactors':
          result = await suggestRefactors({ codebaseModelPath: a.codebaseModelPath as string, alignmentResultPath: a.alignmentResultPath as string, outputDir: a.outputDir as string | undefined });
          break;
        case 'apply_refactor':
          result = await applyRefactor({ planId: a.planId as string, stepOrder: a.stepOrder as number, dryRun: a.dryRun as boolean ?? true, refactorPlansPath: a.refactorPlansPath as string });
          break;
        case 'generate_reports': {
          const outDir = a.outputDir as string;
          await generateReports({ cacheDir: a.cacheDir as string, outputDir: outDir });
          result = {
            success: true,
            message: `Reports written to ${outDir}`,
            structure: {
              index: `${outDir}/README.md`,
              finalReport: `${outDir}/final-gap-report.md`,
              alignment: `${outDir}/alignment-report.md`,
              business: `${outDir}/business/`,
              apis: `${outDir}/apis/`,
              design: `${outDir}/design/`,
            },
          };
          break;
        }
        case 'simulate_feature':
          result = await simulateFeature({ featureName: a.featureName as string, featureDescription: a.featureDescription as string, affectedEntities: a.affectedEntities as string[] | undefined });
          break;
        default:
          throw new Error(`Unknown tool: ${name}`);
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: `Error: ${(error as Error).message}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('✅ Frontend Intelligence MCP Server started');
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
