// ============================================================
// API MODEL
// Represents structured API contracts extracted from
// OpenAPI / JSON schema definitions.
// ============================================================

export interface ApiEndpoint {
  id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';
  operationId?: string;
  summary?: string;
  description?: string;
  tags: string[];
  parameters: ApiParameter[];
  requestBody?: ApiRequestBody;
  responses: ApiResponse[];
  security?: string[];
  deprecated: boolean;
  source: string;
}

export interface ApiParameter {
  name: string;
  in: 'query' | 'path' | 'header' | 'cookie';
  required: boolean;
  schema: ApiSchema;
  description?: string;
}

export interface ApiRequestBody {
  required: boolean;
  contentType: string;
  schema: ApiSchema;
  description?: string;
}

export interface ApiResponse {
  statusCode: string;
  description: string;
  contentType?: string;
  schema?: ApiSchema;
}

export interface ApiSchema {
  type?: string;
  format?: string;
  properties?: Record<string, ApiSchema>;
  items?: ApiSchema;
  required?: string[];
  enum?: unknown[];
  $ref?: string;
  nullable?: boolean;
  description?: string;
}

export interface ApiTag {
  name: string;
  description?: string;
  endpoints: string[];  // endpoint ids
}

export interface ApiContract {
  id: string;
  title: string;
  version: string;
  baseUrl?: string;
  source: string;
  endpoints: ApiEndpoint[];
  tags: ApiTag[];
  schemas: Record<string, ApiSchema>;
  securitySchemes?: Record<string, unknown>;
}

export interface ApiModel {
  version: string;
  analyzedAt: string;
  sources: string[];
  contracts: ApiContract[];
  allEndpoints: ApiEndpoint[];
  allSchemas: Record<string, ApiSchema>;
}

export interface ApiViolation {
  id: string;
  endpointId: string;
  type: 'missing-response-schema' | 'missing-request-schema' | 'deprecated-endpoint' |
        'inconsistent-naming' | 'missing-auth' | 'undocumented-error' | 'breaking-change';
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  suggestion: string;
}

export interface ApiAnalysisResult {
  model: ApiModel;
  violations: ApiViolation[];
  stats: {
    totalEndpoints: number;
    deprecatedEndpoints: number;
    undocumentedEndpoints: number;
    totalSchemas: number;
    contractCount: number;
  };
}
