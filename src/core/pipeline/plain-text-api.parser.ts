// ============================================================
// PLAIN TEXT API PARSER
// Extracts API endpoint descriptions from unstructured text:
// .txt, .md, .doc, plain prose, AI-generated descriptions,
// chat logs, or any human-readable API documentation.
// ============================================================

import { ApiEndpoint, ApiContract, ApiSchema } from '../models/api.model';
import * as path from 'path';

type HttpMethod = ApiEndpoint['method'];

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

/**
 * Heuristic patterns to detect endpoint declarations in plain text.
 * Covers many formats agents and humans use when describing APIs.
 */
const ENDPOINT_PATTERNS: RegExp[] = [
  // `GET /api/users` or `POST /orders`
  /\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\/[\w\-\/{}.:?=&%*]+)/gi,
  // `[GET] /api/users` or `(POST) /api/orders`
  /[\[(](GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)[\])]\s+(\/[\w\-\/{}.:?=&%*]+)/gi,
  // `GET: /api/users` or `POST:/api/orders`
  /\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*:\s*(\/[\w\-\/{}.:?=&%*]+)/gi,
  // `Endpoint: GET /api/users`
  /[Ee]ndpoint\s*:?\s*(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\/[\w\-\/{}.:?=&%*]+)/g,
  // `Route: /api/users (GET)`
  /[Rr]oute\s*:?\s*(\/[\w\-\/{}.:?=&%*]+)\s+\((GET|POST|PUT|PATCH|DELETE)\)/g,
  // Markdown table row: `| GET | /api/users | ...`
  /\|\s*(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*\|\s*(\/[\w\-\/{}.:?=&%*]+)/gi,
];

/**
 * Patterns to extract field names (schema properties) from text near an endpoint.
 */
const FIELD_PATTERNS: RegExp[] = [
  // `field: type` or `- field (type)`
  /[-•*]\s*`?(\w+)`?\s*[:(]\s*(string|number|integer|boolean|array|object)/gi,
  // JSON-like `"field": value`
  /"(\w+)"\s*:/g,
  // TypeScript interface lines `field: Type`
  /^\s{2,}(\w+)\s*[?:]?\s*:\s*(string|number|boolean|Date|string\[\]|number\[\])/gm,
];

/**
 * Tries to detect if an endpoint requires authentication from surrounding text.
 */
function detectAuth(context: string): boolean {
  return /auth|bearer|token|jwt|api[_-]?key|authorization|protected|secure/i.test(context);
}

/**
 * Tries to detect if an endpoint is deprecated from surrounding text.
 */
function detectDeprecated(context: string): boolean {
  return /deprecated|legacy|do\s+not\s+use|old\s+endpoint|replaced\s+by/i.test(context);
}

/**
 * Extracts a short summary from the lines surrounding an endpoint declaration.
 */
function extractSummary(lines: string[], lineIndex: number): string {
  // Check the line above and below for a description
  const candidates = [
    lines[lineIndex - 1] || '',
    lines[lineIndex]?.replace(/\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b.*/, '') || '',
    lines[lineIndex + 1] || '',
  ];
  for (const candidate of candidates) {
    const cleaned = candidate
      .replace(/^[#*\-|>\s]+/, '')
      .replace(/`[^`]*`/g, '')
      .trim();
    if (cleaned.length > 5 && cleaned.length < 200) return cleaned;
  }
  return '';
}

/**
 * Extracts schema fields from text surrounding an endpoint.
 */
function extractSchemaFromContext(context: string): ApiSchema {
  const properties: Record<string, ApiSchema> = {};
  for (const pattern of FIELD_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(context)) !== null) {
      const fieldName = match[1];
      const fieldType = (match[2] || 'string').toLowerCase();
      if (fieldName && !properties[fieldName]) {
        properties[fieldName] = { type: fieldType.includes('[]') ? 'array' : fieldType };
      }
    }
  }
  return Object.keys(properties).length > 0 ? { type: 'object', properties } : {};
}

/**
 * Infers HTTP method from context when not explicitly stated.
 * E.g. "create order" → POST, "list users" → GET
 */
function inferMethodFromContext(context: string, urlPath: string): HttpMethod {
  const text = context.toLowerCase();
  if (/\bcreate\b|\bpost\b|\bsubmit\b|\badd\b|\bnew\b|\bregister\b/.test(text)) return 'POST';
  if (/\bupdate\b|\bedit\b|\bmodify\b|\bchange\b|\bpatch\b/.test(text)) return 'PATCH';
  if (/\bdelete\b|\bremove\b|\bcancel\b|\bdestroy\b/.test(text)) return 'DELETE';
  if (/\breplace\b|\bput\b/.test(text)) return 'PUT';
  // Infer from URL pattern
  if (urlPath.includes('{') || urlPath.match(/\/\d+$/)) return 'GET'; // Detail endpoint
  return 'GET';
}

/**
 * Parse a plain-text API description file and extract structured endpoints.
 */
export function parsePlainTextApiContract(
  content: string,
  filePath: string,
): ApiContract {
  const contractId = path.basename(filePath, path.extname(filePath));
  const lines = content.split('\n');
  const endpoints: ApiEndpoint[] = [];
  const seen = new Set<string>(); // deduplicate
  let counter = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Context window: 3 lines before + 3 lines after this line
    const context = lines.slice(Math.max(0, i - 3), Math.min(lines.length, i + 4)).join('\n');

    for (const pattern of ENDPOINT_PATTERNS) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(line)) !== null) {
        // Determine which capture group is method vs path (varies by pattern)
        let method: HttpMethod;
        let urlPath: string;

        const g1 = (match[1] || '').toUpperCase();
        const g2 = (match[2] || '');

        if (HTTP_METHODS.includes(g1 as HttpMethod)) {
          method = g1 as HttpMethod;
          urlPath = g2.startsWith('/') ? g2 : `/${g2}`;
        } else if (g2 && HTTP_METHODS.includes(g2.toUpperCase() as HttpMethod)) {
          // Route: /path (METHOD) pattern
          method = g2.toUpperCase() as HttpMethod;
          urlPath = g1.startsWith('/') ? g1 : `/${g1}`;
        } else {
          method = inferMethodFromContext(context, g2);
          urlPath = g2.startsWith('/') ? g2 : `/${g2}`;
        }

        // Normalise the path
        urlPath = urlPath.replace(/[?#].*$/, '').replace(/\/$/, '') || '/';

        const key = `${method}:${urlPath}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const summary = extractSummary(lines, i);
        const schema = extractSchemaFromContext(context);
        const isAuth = detectAuth(context);
        const isDeprecated = detectDeprecated(context);
        const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

        const endpoint: ApiEndpoint = {
          id: `${contractId}-txt-${++counter}`,
          path: urlPath,
          method,
          summary: summary || `${method} ${urlPath}`,
          description: `Extracted from plain-text source: ${path.basename(filePath)}`,
          tags: inferTags(urlPath),
          parameters: extractPathParams(urlPath),
          requestBody: isMutating && Object.keys(schema.properties || {}).length > 0
            ? { required: true, contentType: 'application/json', schema }
            : undefined,
          responses: [
            {
              statusCode: isMutating && method === 'POST' ? '201' : '200',
              description: 'Success (inferred from text)',
              contentType: 'application/json',
              schema: isMutating ? undefined : schema,
            },
            { statusCode: '400', description: 'Bad Request' },
            { statusCode: '500', description: 'Internal Server Error' },
          ],
          security: isAuth ? ['bearer'] : [],
          deprecated: isDeprecated,
          source: filePath,
        };

        endpoints.push(endpoint);
      }
    }
  }

  // Build tag groupings
  const tagMap = new Map<string, string[]>();
  endpoints.forEach((ep) => {
    ep.tags.forEach((tag) => {
      if (!tagMap.has(tag)) tagMap.set(tag, []);
      tagMap.get(tag)!.push(ep.id);
    });
  });

  return {
    id: contractId,
    title: extractTitle(content) || contractId,
    version: extractVersion(content) || 'text-extracted',
    source: filePath,
    endpoints,
    tags: Array.from(tagMap.entries()).map(([name, epIds]) => ({ name, endpoints: epIds })),
    schemas: {},
  };
}

// ── Helpers ────────────────────────────────────────────────────

function inferTags(urlPath: string): string[] {
  const parts = urlPath.replace(/\{[^}]+\}/g, '').split('/').filter(Boolean);
  return parts.length > 0 ? [parts[parts.length > 1 ? 1 : 0]] : ['general'];
}

function extractPathParams(urlPath: string): import('../models/api.model').ApiParameter[] {
  const params: import('../models/api.model').ApiParameter[] = [];
  const regex = /\{(\w+)\}/g;
  let match;
  while ((match = regex.exec(urlPath)) !== null) {
    params.push({
      name: match[1],
      in: 'path',
      required: true,
      schema: { type: 'string' },
      description: `Path parameter: ${match[1]}`,
    });
  }
  return params;
}

function extractTitle(content: string): string | null {
  // Try markdown H1
  const h1 = content.match(/^#\s+(.+)/m);
  if (h1) return h1[1].trim();
  // Try "API:" or "Title:" prefix
  const titled = content.match(/^(?:API|Title|Service)\s*:?\s*(.+)/im);
  if (titled) return titled[1].trim();
  return null;
}

function extractVersion(content: string): string | null {
  const v = content.match(/[Vv]ersion\s*:?\s*([\d.]+)/);
  return v ? v[1] : null;
}
