// ============================================================
// LLM REASONING LAYER
// Wraps prompt construction and optional LLM inference
// for higher-level semantic analysis tasks.
// ============================================================

import { BusinessModel } from '../models/business.model';
import { ApiModel } from '../models/api.model';
import { CodebaseModel } from '../models/codebase.model';

export interface ReasoningInput {
  businessModel?: BusinessModel;
  apiModel?: ApiModel;
  codebaseModel?: CodebaseModel;
  context?: string;
}

export interface ReasoningOutput {
  summary: string;
  insights: string[];
  recommendations: string[];
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Stub reasoning layer. Replace with real LLM API call (Gemini, Claude, etc.)
 * In production this would call an LLM with structured prompts.
 */
export class ReasoningLayer {
  async analyzeAlignment(input: ReasoningInput): Promise<ReasoningOutput> {
    const insights: string[] = [];
    const recommendations: string[] = [];

    if (input.businessModel && input.apiModel) {
      const businessEntityCount = input.businessModel.entities.length;
      const endpointCount = input.apiModel.allEndpoints.length;
      insights.push(`Found ${businessEntityCount} business entities and ${endpointCount} API endpoints`);
      if (endpointCount < businessEntityCount) {
        recommendations.push('API coverage may be insufficient — some business entities lack CRUD endpoints');
      }
    }

    if (input.apiModel && input.codebaseModel) {
      const apiCount = input.apiModel.allEndpoints.length;
      const calledApis = new Set(
        [...input.codebaseModel.components, ...input.codebaseModel.hooks]
          .flatMap((n) => n.apiCalls.map((c) => c.url))
      );
      const uncalledCount = apiCount - calledApis.size;
      if (uncalledCount > 0) {
        insights.push(`${uncalledCount} API endpoints are defined but not called in the frontend`);
        recommendations.push('Review unused API endpoints — they may indicate missing UI features');
      }
    }

    const riskLevel = recommendations.length >= 3 ? 'high' :
                      recommendations.length >= 1 ? 'medium' : 'low';

    return {
      summary: `Analysis complete. ${insights.length} insights, ${recommendations.length} recommendations.`,
      insights,
      recommendations,
      riskLevel,
    };
  }
}
