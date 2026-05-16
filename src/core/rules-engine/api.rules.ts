// ============================================================
// API RULES ENGINE
// Validates API contracts for completeness, consistency,
// and REST best practices.
// ============================================================

import { ApiModel, ApiViolation, ApiEndpoint } from '../models/api.model';

export interface ApiRuleResult {
  passed: boolean;
  violations: ApiViolation[];
  score: number;
}

type ApiRuleFn = (model: ApiModel) => ApiViolation[];

let violationCounter = 0;
const nextId = (type: string) => `${type}-${++violationCounter}`;

const apiRules: Record<string, ApiRuleFn> = {
  'AR-001': (model) => {
    const violations: ApiViolation[] = [];
    model.allEndpoints.forEach((ep) => {
      if (!ep.requestBody && ['POST', 'PUT', 'PATCH'].includes(ep.method)) {
        violations.push({
          id: nextId('AR-001'),
          endpointId: ep.id,
          type: 'missing-request-schema',
          severity: 'high',
          message: `${ep.method} ${ep.path} has no request body schema`,
          suggestion: 'Define a request body schema with required fields',
        });
      }
    });
    return violations;
  },

  'AR-002': (model) => {
    const violations: ApiViolation[] = [];
    model.allEndpoints.forEach((ep) => {
      const successResponse = ep.responses.find((r) => r.statusCode.startsWith('2'));
      if (!successResponse?.schema) {
        violations.push({
          id: nextId('AR-002'),
          endpointId: ep.id,
          type: 'missing-response-schema',
          severity: 'medium',
          message: `${ep.method} ${ep.path} has no documented success response schema`,
          suggestion: 'Add a 200/201 response schema so the frontend knows the contract',
        });
      }
    });
    return violations;
  },

  'AR-003': (model) => {
    const violations: ApiViolation[] = [];
    model.allEndpoints.filter((ep) => ep.deprecated).forEach((ep) => {
      violations.push({
        id: nextId('AR-003'),
        endpointId: ep.id,
        type: 'deprecated-endpoint',
        severity: 'high',
        message: `${ep.method} ${ep.path} is deprecated`,
        suggestion: 'Migrate to the replacement endpoint and remove deprecated usage',
      });
    });
    return violations;
  },

  'AR-004': (model) => {
    const violations: ApiViolation[] = [];
    model.allEndpoints.forEach((ep) => {
      // Check camelCase / kebab-case inconsistency in paths
      const segments = ep.path.split('/').filter(Boolean);
      segments.forEach((seg) => {
        if (!seg.startsWith('{') && /[A-Z]/.test(seg)) {
          violations.push({
            id: nextId('AR-004'),
            endpointId: ep.id,
            type: 'inconsistent-naming',
            severity: 'low',
            message: `Path segment "${seg}" in ${ep.path} contains uppercase letters`,
            suggestion: 'Use kebab-case for URL path segments (e.g. /user-profiles)',
          });
        }
      });
    });
    return violations;
  },

  'AR-005': (model) => {
    const violations: ApiViolation[] = [];
    const mutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
    model.allEndpoints
      .filter((ep) => mutatingMethods.includes(ep.method) && (!ep.security || ep.security.length === 0))
      .forEach((ep) => {
        violations.push({
          id: nextId('AR-005'),
          endpointId: ep.id,
          type: 'missing-auth',
          severity: 'critical',
          message: `${ep.method} ${ep.path} is a mutating endpoint with no security scheme`,
          suggestion: 'Add authentication (bearer token / API key) to all mutating endpoints',
        });
      });
    return violations;
  },

  'AR-006': (model) => {
    const violations: ApiViolation[] = [];
    model.allEndpoints.forEach((ep) => {
      const hasErrorResponse = ep.responses.some((r) =>
        r.statusCode.startsWith('4') || r.statusCode.startsWith('5')
      );
      if (!hasErrorResponse) {
        violations.push({
          id: nextId('AR-006'),
          endpointId: ep.id,
          type: 'undocumented-error',
          severity: 'low',
          message: `${ep.method} ${ep.path} has no documented error responses`,
          suggestion: 'Document at least 400 (Bad Request) and 500 (Server Error) responses',
        });
      }
    });
    return violations;
  },
};

export class ApiRulesEngine {
  run(model: ApiModel): ApiRuleResult {
    violationCounter = 0;
    const allViolations: ApiViolation[] = [];
    Object.values(apiRules).forEach((rule) => allViolations.push(...rule(model)));
    const criticalCount = allViolations.filter((v) => v.severity === 'critical').length;
    const score = Math.max(0, 100 - criticalCount * 20 - allViolations.length * 3);
    return { passed: criticalCount === 0, violations: allViolations, score };
  }
}
