// ============================================================
// ALIGNMENT ENGINE
// Cross-validates business model ↔ API ↔ codebase and
// produces a structured gap/alignment report.
// ============================================================

import { BusinessModel } from '../models/business.model';
import { ApiModel } from '../models/api.model';
import { CodebaseModel } from '../models/codebase.model';

export interface AlignmentGap {
  id: string;
  type: 'business-to-api' | 'api-to-codebase' | 'business-to-codebase' | 'design-to-codebase';
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  businessContext?: string;
  apiContext?: string;
  codeContext?: string;
  suggestion: string;
}

export interface AlignmentResult {
  gaps: AlignmentGap[];
  score: number;            // 0-100, overall alignment score
  businessApiScore: number;
  apiCodebaseScore: number;
  businessCodebaseScore: number;
  summary: string;
}

export class AlignmentEngine {
  analyze(
    businessModel: BusinessModel,
    apiModel: ApiModel,
    codebaseModel: CodebaseModel
  ): AlignmentResult {
    const gaps: AlignmentGap[] = [];
    let counter = 0;
    const id = () => `ALN-${++counter}`;

    // ── Business ↔ API Alignment ────────────────────────────
    const entityNames = businessModel.entities.map((e) => e.name.toLowerCase());
    const apiPaths = apiModel.allEndpoints.map((ep) => ep.path.toLowerCase());

    entityNames.forEach((entityName) => {
      const hasCrudEndpoints = apiPaths.some((p) => p.includes(entityName) || p.includes(entityName.replace(/s$/, '')));
      if (!hasCrudEndpoints) {
        gaps.push({
          id: id(),
          type: 'business-to-api',
          severity: 'high',
          title: `No API endpoints for business entity "${entityName}"`,
          description: `The business entity "${entityName}" has no corresponding API endpoints in any contract`,
          businessContext: `Entity: ${entityName}`,
          suggestion: `Create CRUD endpoints for ${entityName}: GET /api/${entityName}s, POST /api/${entityName}s, etc.`,
        });
      }
    });

    businessModel.requirements.forEach((req) => {
      if (req.priority === 'must-have') {
        const hasApiCoverage = apiModel.allEndpoints.some((ep) =>
          req.title.toLowerCase().split(' ').some((word) => ep.path.includes(word) || (ep.summary || '').toLowerCase().includes(word))
        );
        if (!hasApiCoverage) {
          gaps.push({
            id: id(),
            type: 'business-to-api',
            severity: 'high',
            title: `Must-have requirement "${req.title}" lacks API coverage`,
            description: req.description,
            businessContext: req.source,
            suggestion: 'Define API endpoints that implement this requirement',
          });
        }
      }
    });

    // ── API ↔ Codebase Alignment ────────────────────────────
    const calledUrls = new Set<string>();
    [...codebaseModel.components, ...codebaseModel.hooks].forEach((n) => {
      n.apiCalls.forEach((c) => calledUrls.add(c.url.replace(/^\/api\//, '').toLowerCase()));
    });

    apiModel.allEndpoints.forEach((ep) => {
      const normalizedPath = ep.path.replace(/^\/api\//, '').replace(/\{[^}]+\}/g, ':param').toLowerCase();
      const isCalled = Array.from(calledUrls).some((url) => url.includes(normalizedPath.split('/')[0]));
      if (!isCalled) {
        gaps.push({
          id: id(),
          type: 'api-to-codebase',
          severity: 'medium',
          title: `API endpoint ${ep.method} ${ep.path} is not called in the frontend`,
          description: `The endpoint exists in the API contract but no frontend component or hook calls it`,
          apiContext: `${ep.method} ${ep.path}`,
          suggestion: 'Implement a custom hook or page that uses this endpoint, or remove it if obsolete',
        });
      }
    });

    // Detect API calls in frontend with no matching contract
    calledUrls.forEach((url) => {
      const hasContract = apiModel.allEndpoints.some((ep) =>
        ep.path.replace(/^\/api\//, '').toLowerCase().includes(url.split('/')[0])
      );
      if (!hasContract && url !== 'dynamic' && !url.startsWith('http')) {
        gaps.push({
          id: id(),
          type: 'api-to-codebase',
          severity: 'high',
          title: `Frontend calls /${url} but no API contract defines this endpoint`,
          description: 'The frontend makes an API call to an undocumented endpoint',
          codeContext: `API call to: /${url}`,
          suggestion: 'Add this endpoint to the OpenAPI contract or verify the URL is correct',
        });
      }
    });

    // ── Compute Scores ───────────────────────────────────────
    const b2aGaps = gaps.filter((g) => g.type === 'business-to-api');
    const a2cGaps = gaps.filter((g) => g.type === 'api-to-codebase');
    const b2cGaps = gaps.filter((g) => g.type === 'business-to-codebase');

    const businessApiScore = Math.max(0, 100 - b2aGaps.length * 15);
    const apiCodebaseScore = Math.max(0, 100 - a2cGaps.length * 10);
    const businessCodebaseScore = Math.max(0, 100 - b2cGaps.length * 12);
    const score = Math.round((businessApiScore + apiCodebaseScore + businessCodebaseScore) / 3);

    const criticalGaps = gaps.filter((g) => g.severity === 'critical').length;
    const highGaps = gaps.filter((g) => g.severity === 'high').length;

    return {
      gaps,
      score,
      businessApiScore,
      apiCodebaseScore,
      businessCodebaseScore,
      summary: `Alignment score: ${score}/100. Found ${gaps.length} gaps (${criticalGaps} critical, ${highGaps} high).`,
    };
  }
}
