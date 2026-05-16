// ============================================================
// PROMPT TEMPLATES
// Reusable LLM prompt templates for each analysis phase.
// ============================================================

export const PromptTemplates = {
  businessExtraction: (docContent: string) => `
You are a business analyst. Extract all business entities, flows, and rules from the following document.

Return JSON with shape:
{
  "entities": [{ "id": "string", "name": "string", "description": "string", "attributes": {}, "relationships": [] }],
  "flows": [{ "id": "string", "name": "string", "description": "string", "steps": [], "actors": [], "entities": [] }],
  "rules": [{ "id": "string", "name": "string", "description": "string", "category": "string", "severity": "string", "condition": "string", "consequence": "string", "entities": [] }],
  "requirements": [{ "id": "string", "title": "string", "description": "string", "priority": "string", "acceptanceCriteria": [], "relatedEntities": [], "relatedFlows": [] }]
}

Document:
${docContent}
`.trim(),

  alignmentAnalysis: (businessSummary: string, apiSummary: string) => `
You are a senior software architect. Analyze the alignment between the business requirements and API contracts.

Business Summary:
${businessSummary}

API Contract Summary:
${apiSummary}

Identify:
1. Business entities not covered by any API endpoint
2. API endpoints with no clear business justification
3. Data fields in business requirements missing from API schemas
4. Terminology mismatches between business and API

Return structured JSON with gaps, risks, and recommendations.
`.trim(),

  refactorPlanning: (violations: string, codeContext: string) => `
You are a senior TypeScript/React engineer. Create a safe, step-by-step refactoring plan.

Violations found:
${violations}

Code Context:
${codeContext}

For each violation, provide:
1. Root cause
2. Refactoring strategy
3. Migration steps (ordered)
4. Risk level
5. Estimated effort
6. Rollback plan

Return as structured JSON.
`.trim(),

  gapReport: (businessModel: string, apiModel: string, codebaseModel: string) => `
You are a frontend architecture governance system. Generate a comprehensive gap analysis report.

Business Model Summary: ${businessModel}
API Model Summary: ${apiModel}
Codebase Model Summary: ${codebaseModel}

Analyze and report:
1. Feature gaps (business requirements without frontend implementation)
2. API contract gaps (endpoints not used in frontend)
3. Design system gaps (components not following design tokens)
4. Architecture gaps (patterns violated or missing)

Score each gap by severity (critical/high/medium/low) and provide actionable fixes.
`.trim(),
};
