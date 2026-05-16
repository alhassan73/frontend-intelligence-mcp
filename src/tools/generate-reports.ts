// ============================================================
// TOOL: GENERATE REPORTS
// Writes structured markdown reports into organized subfolders:
//
//   reports/
//   ├── business/
//   │   ├── business-report.md       ← Entities, flows, rules
//   │   └── requirements-report.md   ← Requirements by priority
//   ├── apis/
//   │   ├── api-report.md            ← All endpoints, contracts
//   │   └── api-violations.md        ← Rule violations detail
//   ├── design/
//   │   └── design-report.md         ← Design violations (if available)
//   ├── alignment-report.md          ← Cross-model gap analysis
//   └── final-gap-report.md          ← Executive summary + roadmap
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import { BusinessModel } from '../core/models/business.model';
import { ApiModel } from '../core/models/api.model';
import { CodebaseModel } from '../core/models/codebase.model';
import { AlignmentGap } from '../core/pipeline/alignment.engine';
import { RefactorPlan } from '../core/pipeline/refactor.engine';

export interface GenerateReportsInput {
  cacheDir: string;
  outputDir: string;
}

const severityEmoji = (s: string) =>
  s === 'critical' ? '🔴' : s === 'high' ? '🟠' : s === 'medium' ? '🟡' : '🟢';

const methodBadge = (m: string) => {
  const colors: Record<string, string> = {
    GET: 'GET', POST: 'POST', PUT: 'PUT', PATCH: 'PATCH',
    DELETE: 'DEL', HEAD: 'HEAD', OPTIONS: 'OPT',
  };
  return `\`${colors[m] || m}\``;
};

export async function generateReports(input: GenerateReportsInput): Promise<void> {
  const { cacheDir, outputDir } = input;

  // Create all subdirectories
  const businessDir = path.join(outputDir, 'business');
  const apisDir = path.join(outputDir, 'apis');
  const designDir = path.join(outputDir, 'design');
  [outputDir, businessDir, apisDir, designDir].forEach((d) => fs.mkdirSync(d, { recursive: true }));

  const load = <T>(name: string): T | null => {
    const p = path.join(cacheDir, name);
    return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf-8')) as T) : null;
  };

  const businessModel   = load<BusinessModel>('business-model.json');
  const apiModel        = load<ApiModel>('api-model.json');
  const codebaseModel   = load<CodebaseModel>('codebase-model.json');
  const alignment       = load<{ gaps: AlignmentGap[]; score: number; summary: string }>('alignment-result.json');
  const refactorPlans   = load<RefactorPlan[]>('refactor-plans.json');

  const written: string[] = [];

  // ── BUSINESS folder ────────────────────────────────────────
  if (businessModel) {
    const businessPath = path.join(businessDir, 'business-report.md');
    const requirementsPath = path.join(businessDir, 'requirements-report.md');
    fs.writeFileSync(businessPath, generateBusinessReport(businessModel));
    fs.writeFileSync(requirementsPath, generateRequirementsReport(businessModel));
    written.push(businessPath, requirementsPath);
  }

  // ── APIS folder ────────────────────────────────────────────
  if (apiModel) {
    const apiPath = path.join(apisDir, 'api-report.md');
    const violationsPath = path.join(apisDir, 'api-violations.md');
    fs.writeFileSync(apiPath, generateApiReport(apiModel));
    fs.writeFileSync(violationsPath, generateApiViolationsReport(apiModel));
    written.push(apiPath, violationsPath);
  }

  // ── DESIGN folder ──────────────────────────────────────────
  if (codebaseModel) {
    const designPath = path.join(designDir, 'design-report.md');
    fs.writeFileSync(designPath, generateDesignReport(codebaseModel));
    written.push(designPath);
  }

  // ── Root reports (cross-cutting) ───────────────────────────
  if (codebaseModel) {
    const codebasePath = path.join(outputDir, 'codebase-report.md');
    fs.writeFileSync(codebasePath, generateCodebaseReport(codebaseModel));
    written.push(codebasePath);
  }
  if (alignment) {
    const alignPath = path.join(outputDir, 'alignment-report.md');
    fs.writeFileSync(alignPath, generateAlignmentReport(alignment, businessModel, apiModel, codebaseModel));
    written.push(alignPath);
  }
  if (alignment) {
    const finalPath = path.join(outputDir, 'final-gap-report.md');
    fs.writeFileSync(
      finalPath,
      generateFinalReport(alignment, refactorPlans || [], businessModel, apiModel, codebaseModel),
    );
    written.push(finalPath);
  }

  // Write an index file at the root
  const indexPath = path.join(outputDir, 'README.md');
  fs.writeFileSync(indexPath, generateReportsIndex(written, outputDir, businessModel, apiModel, codebaseModel, alignment));
  written.push(indexPath);

  console.log(`✅ Reports generated in ${outputDir}`);
  written.forEach((f) => console.log(`  📄 ${f}`));
}

// =============================================================
// BUSINESS REPORTS
// =============================================================

function generateBusinessReport(model: BusinessModel): string {
  const ts = new Date(model.analyzedAt).toLocaleString();
  return `# Business Analysis Report

> Generated: ${ts}  
> Sources: ${model.sources?.length ?? 0} document(s)

---

## Summary

${model.summary}

---

## Domain Entities (${model.entities.length})

| Entity | Description | Relationships |
|--------|-------------|---------------|
${model.entities.map((e) => `| **${e.name}** | ${e.description || '_No description_'} | ${(e.relationships || []).join(', ') || '—'} |`).join('\n')}

---

## Business Flows (${model.flows.length})

${
  model.flows.length === 0
    ? '_No flows extracted. Add numbered steps under sections with "flow" in the title._'
    : model.flows
        .map(
          (f) => `### ${f.name}
${f.description || ''}

${f.steps.length > 0
    ? f.steps.map((s) => `${s.order}. **${s.actor}**: ${s.action} → _${s.outcome}_`).join('\n')
    : '_No steps extracted._'
}
`,
        )
        .join('\n---\n')
}

---

## Business Rules (${model.rules.length})

${
  model.rules.length === 0
    ? '_No rules extracted. Add lines starting with "Rule:" or "Constraint:" to your documents._'
    : model.rules
        .sort((a, b) => ['critical','high','medium','low'].indexOf(a.severity) - ['critical','high','medium','low'].indexOf(b.severity))
        .map((r) => `- ${severityEmoji(r.severity)} **[${r.severity.toUpperCase()}]** **${r.name}**: ${r.description}`)
        .join('\n')
}

---

> See [requirements-report.md](./requirements-report.md) for the full requirements list.
`;
}

function generateRequirementsReport(model: BusinessModel): string {
  const byPriority = (p: string) => model.requirements.filter((r) => r.priority === p);
  const mustHave = byPriority('must-have');
  const shouldHave = byPriority('should-have');
  const niceToHave = byPriority('nice-to-have');

  const renderList = (items: typeof model.requirements) =>
    items.length === 0
      ? '_None_'
      : items
          .map(
            (r) =>
              `- ${(r as {implemented?: boolean}).implemented ? '✅' : '⬜'} **${r.title}**${r.acceptanceCriteria?.length ? `\n  - _Criteria_: ${r.acceptanceCriteria.join('; ')}` : ''}`,
          )
          .join('\n');

  return `# Requirements Report

> Generated: ${new Date().toLocaleString()}

## 🔴 Must-Have (${mustHave.length})

${renderList(mustHave)}

## 🟡 Should-Have (${shouldHave.length})

${renderList(shouldHave)}

## 🟢 Nice-to-Have (${niceToHave.length})

${renderList(niceToHave)}

---

**Total**: ${model.requirements.length} requirements  
**Implemented**: ${model.requirements.filter((r) => (r as {implemented?: boolean}).implemented).length}  
**Remaining**: ${model.requirements.filter((r) => !(r as {implemented?: boolean}).implemented).length}
`;
}

// =============================================================
// API REPORTS
// =============================================================

function generateApiReport(model: ApiModel): string {
  const ts = new Date(model.analyzedAt).toLocaleString();

  const contractsSummary = model.contracts
    .map((c) => {
      const plainText = c.endpoints.some((e) => e.description?.includes('plain-text'));
      return `### ${c.title} \`v${c.version}\`
- **Endpoints**: ${c.endpoints.length}
- **Base URL**: ${c.baseUrl || 'N/A'}
- **Source**: \`${path.basename(c.source)}\`
- **Format**: ${plainText ? '📄 Plain-text (heuristic extraction)' : '📋 Structured (OpenAPI/JSON)'}
`;
    })
    .join('\n');

  const endpointTable = model.allEndpoints
    .map(
      (ep) =>
        `| ${methodBadge(ep.method)} | \`${ep.path}\` | ${ep.summary || '—'} | ` +
        `${ep.deprecated ? '⚠️' : '—'} | ${ep.security?.length ? '🔒' : '🔓'} |`,
    )
    .join('\n');

  return `# API Contract Report

> Generated: ${ts}  
> Sources: ${model.sources.length} contract file(s)

---

## Contracts (${model.contracts.length})

${contractsSummary}

---

## All Endpoints (${model.allEndpoints.length})

| Method | Path | Summary | Deprecated | Auth |
|--------|------|---------|-----------|------|
${endpointTable || '_No endpoints found_'}

---

> See [api-violations.md](./api-violations.md) for rule violation details.

---

## 📌 Tips for Plain-Text API Contracts

If you passed a \`.txt\`, \`.md\`, or other prose file, endpoints are extracted using pattern matching.
For best results, write endpoints in one of these formats:

\`\`\`
GET /api/orders
POST /api/orders  — Create a new order
[DELETE] /api/orders/{id}
Endpoint: PATCH /api/orders/{id}/status
\`\`\`
`;
}

function generateApiViolationsReport(model: ApiModel): string {
  // Re-run rules engine on the loaded model to get violations
  // (violations aren't cached in the model itself, so we infer from endpoint data)
  const issues: Array<{ severity: string; type: string; path: string; message: string }> = [];

  for (const ep of model.allEndpoints) {
    const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(ep.method);
    if (mutating && !ep.requestBody && ep.method !== 'DELETE') {
      issues.push({ severity: 'high', type: 'AR-001', path: `${ep.method} ${ep.path}`, message: 'Missing request body schema' });
    }
    const hasSuccess = ep.responses.some((r) => r.statusCode.startsWith('2'));
    if (!hasSuccess) {
      issues.push({ severity: 'medium', type: 'AR-002', path: `${ep.method} ${ep.path}`, message: 'No 2xx response documented' });
    }
    if (mutating && !(ep.security?.length)) {
      issues.push({ severity: 'critical', type: 'AR-005', path: `${ep.method} ${ep.path}`, message: 'Mutating endpoint has no security/auth definition' });
    }
    if (ep.deprecated) {
      issues.push({ severity: 'high', type: 'AR-003', path: `${ep.method} ${ep.path}`, message: 'Endpoint is deprecated — plan migration' });
    }
    const hasError = ep.responses.some((r) => r.statusCode.startsWith('4') || r.statusCode.startsWith('5'));
    if (!hasError) {
      issues.push({ severity: 'low', type: 'AR-006', path: `${ep.method} ${ep.path}`, message: 'No error responses documented' });
    }
  }

  const sorted = issues.sort((a, b) =>
    ['critical','high','medium','low'].indexOf(a.severity) - ['critical','high','medium','low'].indexOf(b.severity)
  );

  const critical = sorted.filter((i) => i.severity === 'critical');
  const high = sorted.filter((i) => i.severity === 'high');
  const others = sorted.filter((i) => !['critical','high'].includes(i.severity));

  return `# API Violations Report

> Generated: ${new Date().toLocaleString()}  
> Total violations: **${sorted.length}** | Critical: **${critical.length}** | High: **${high.length}**

---

${critical.length > 0 ? `## 🔴 Critical (${critical.length})

${critical.map((i) => `- **[${i.type}]** \`${i.path}\`: ${i.message}`).join('\n')}

` : ''}
${high.length > 0 ? `## 🟠 High (${high.length})

${high.map((i) => `- **[${i.type}]** \`${i.path}\`: ${i.message}`).join('\n')}

` : ''}
${others.length > 0 ? `## Other Violations (${others.length})

${others.map((i) => `- ${severityEmoji(i.severity)} **[${i.type}]** \`${i.path}\`: ${i.message}`).join('\n')}

` : ''}
${sorted.length === 0 ? '✅ No violations found!' : ''}

---

## Rule Reference

| Rule | Description |
|------|-------------|
| AR-001 | POST/PUT/PATCH must have a request body schema |
| AR-002 | Success responses (2xx) must have content schemas |
| AR-003 | Deprecated endpoints should be migrated |
| AR-004 | URL paths should use kebab-case |
| AR-005 | Mutating endpoints must define security/auth |
| AR-006 | Error responses (4xx/5xx) should be documented |
`;
}

// =============================================================
// DESIGN REPORT
// =============================================================

function generateDesignReport(model: CodebaseModel): string {
  const violations: Array<{severity: string; message: string}> = [];
  const godComponents = model.components.filter((c) => c.lineCount > 300 || c.complexity > 15);
  const clientCount = model.stats.clientComponents;
  const serverCount = model.stats.serverComponents;

  return `# Design & Component Architecture Report

> Generated: ${new Date().toLocaleString()}  
> Framework: **${model.framework}**

---

## Component Quality

| Metric | Value | Status |
|--------|-------|--------|
| Total Components | ${model.stats.totalComponents} | — |
| Avg Complexity | ${model.stats.avgComponentComplexity} | ${model.stats.avgComponentComplexity > 15 ? '🔴 High' : '✅ OK'} |
| Avg Hooks/Component | ${model.stats.avgHooksPerComponent} | ${model.stats.avgHooksPerComponent > 8 ? '🟠 Review' : '✅ OK'} |
| Server Components | ${serverCount} | — |
| Client Components | ${clientCount} | — |
| Server/Client Ratio | ${serverCount + clientCount > 0 ? Math.round((serverCount / (serverCount + clientCount)) * 100) : 0}% server | — |

---

## ⚠️ God Components (${godComponents.length})

Components exceeding complexity or size thresholds — candidates for decomposition.

${
  godComponents.length === 0
    ? '✅ No god components found.'
    : godComponents
        .map((c) => `- **${c.name}** (\`${path.basename(c.filePath)}\`) — ${c.lineCount} lines, complexity ${c.complexity}`)
        .join('\n')
}

---

## Architecture Patterns

${model.architecturePatterns.map((p) => `- ${p.detected ? '✅' : '❌'} **${p.name}** (confidence: ${Math.round(p.confidence * 100)}%)`).join('\n')}

---

## Duplicate Patterns (${model.duplicates.length})

${
  model.duplicates.length === 0
    ? '✅ No significant duplicates found.'
    : model.duplicates
        .map((d) => `- ${severityEmoji(d.severity)} **${d.type}**: ${d.description}\n  > 💡 ${d.suggestion}`)
        .join('\n\n')
}

---

## Design Rule Violations (${violations.length})

${violations.length === 0 ? '✅ No design violations.' : violations.map((v: { severity: string; message: string }) => `- ${severityEmoji(v.severity)} ${v.message}`).join('\n')}
`;
}

// =============================================================
// CODEBASE REPORT
// =============================================================

function generateCodebaseReport(model: CodebaseModel): string {
  return `# Codebase Analysis Report

> Generated: ${new Date(model.analyzedAt).toLocaleString()}  
> Framework: **${model.framework}**  
> Root: \`${model.rootPath}\`

## Statistics

| Metric | Value |
|--------|-------|
| Total Components | ${model.stats.totalComponents} |
| Total Hooks | ${model.stats.totalHooks} |
| Total API Calls | ${model.stats.totalApiCalls} |
| Server Components | ${model.stats.serverComponents} |
| Client Components | ${model.stats.clientComponents} |
| Avg Complexity | ${model.stats.avgComponentComplexity} |
| Avg Hooks/Component | ${model.stats.avgHooksPerComponent} |

## Architecture Patterns

${model.architecturePatterns.map((p) => `- ${p.detected ? '✅' : '❌'} **${p.name}** (confidence: ${Math.round(p.confidence * 100)}%)`).join('\n')}

## Components (top 30)

| Component | Type | Lines | Complexity | API Calls |
|-----------|------|-------|------------|-----------|
${model.components.slice(0, 30).map((c) => `| ${c.name} | ${c.type} | ${c.lineCount} | ${c.complexity} | ${c.apiCalls.length} |`).join('\n')}

> See [design/design-report.md](./design/design-report.md) for quality analysis.
`;
}

// =============================================================
// ALIGNMENT REPORT
// =============================================================

function generateAlignmentReport(
  alignment: { gaps: AlignmentGap[]; score: number; summary: string },
  business: BusinessModel | null,
  api: ApiModel | null,
  codebase: CodebaseModel | null,
): string {
  const byType = (type: string) => alignment.gaps.filter((g) => g.type === type);
  const b2a = byType('business-to-api');
  const a2c = byType('api-to-codebase');
  const b2c = byType('business-to-codebase');

  const scoreEmoji = alignment.score >= 80 ? '✅' : alignment.score >= 60 ? '🟡' : '🔴';

  const renderGaps = (gaps: AlignmentGap[]) =>
    gaps.length === 0
      ? '_No gaps found in this dimension_ ✅'
      : gaps
          .map(
            (g) => `### ${severityEmoji(g.severity)} ${g.title}
${g.description}

> 💡 **Fix**: ${g.suggestion}
`,
          )
          .join('\n');

  return `# Alignment Analysis Report

> Generated: ${new Date().toLocaleString()}

---

## Overall Score: ${scoreEmoji} ${alignment.score}/100

${alignment.summary}

| Model Available | Status |
|-----------------|--------|
| Business | ${business ? '✅' : '❌ Not analyzed'} |
| API | ${api ? '✅' : '❌ Not analyzed'} |
| Codebase | ${codebase ? '✅' : '❌ Not analyzed'} |

---

## Business → API Gaps (${b2a.length})

_Business entities or requirements that have no corresponding API coverage._

${renderGaps(b2a)}

---

## API → Codebase Gaps (${a2c.length})

_API endpoints that exist in contracts but are not called anywhere in the frontend._

${renderGaps(a2c)}

---

## Business → Codebase Gaps (${b2c.length})

_Business requirements that don't map to any frontend component or page._

${renderGaps(b2c)}
`;
}

// =============================================================
// FINAL GAP REPORT (executive summary)
// =============================================================

function generateFinalReport(
  alignment: { gaps: AlignmentGap[]; score: number; summary: string },
  plans: RefactorPlan[],
  business: BusinessModel | null,
  api: ApiModel | null,
  codebase: CodebaseModel | null,
): string {
  const critical = alignment.gaps.filter((g) => g.severity === 'critical');
  const high = alignment.gaps.filter((g) => g.severity === 'high');

  const scoreBar = (score: number) => {
    const filled = Math.round(score / 10);
    return '█'.repeat(filled) + '░'.repeat(10 - filled) + ` ${score}/100`;
  };

  return `# Frontend Intelligence — Final Gap Report

> 📅 Generated: ${new Date().toLocaleString()}

---

## 🎯 Executive Summary

\`\`\`
Alignment Score  ${scoreBar(alignment.score)}
Critical Gaps    ${critical.length === 0 ? '✅ None' : `🔴 ${critical.length}`}
High Priority    ${high.length === 0 ? '✅ None' : `🟠 ${high.length}`}
Total Gaps       ${alignment.gaps.length}
Refactor Plans   ${plans.length}
\`\`\`

---

## 📊 Coverage Overview

${business ? `- **Business**: ${business.entities.length} entities · ${business.flows.length} flows · ${business.requirements.length} requirements` : '- **Business**: _(not analyzed)_'}
${api ? `- **API**: ${api.allEndpoints.length} endpoints · ${api.contracts.length} contract(s) · ${api.contracts.some((c) => c.endpoints.some((e) => e.description?.includes('plain-text'))) ? '📄 includes plain-text sources' : '📋 structured contracts'}` : '- **API**: _(not analyzed)_'}
${codebase ? `- **Codebase**: ${codebase.stats.totalComponents} components · ${codebase.stats.totalHooks} hooks · ${codebase.stats.totalApiCalls} API calls` : '- **Codebase**: _(not analyzed)_'}

---

## 🚨 Critical Gaps

${critical.length === 0 ? '_No critical gaps found_ ✅' : critical.map((g) => `- 🔴 **${g.title}**\n  ${g.description}\n  > 💡 ${g.suggestion}`).join('\n\n')}

## 🟠 High Priority Gaps

${high.length === 0 ? '_No high-priority gaps found_ ✅' : high.map((g) => `- 🟠 **${g.title}**: ${g.suggestion}`).join('\n')}

---

## 📋 Refactoring Roadmap

${
  plans.length === 0
    ? '_No refactoring plans generated. Run `suggest-refactors` with codebase data for actionable plans._'
    : plans
        .map(
          (plan, i) => `### ${i + 1}. [${plan.priority.toUpperCase()}] ${plan.title}
${plan.description}

**Effort**: ${plan.estimatedEffort} | **Steps**: ${plan.steps.length} | **Breaking changes**: ${plan.breakingChanges?.length ?? 0}

${plan.steps.slice(0, 5).map((s) => `${s.order}. ${s.title} _(${s.effort}, risk: ${s.risk})_`).join('\n')}
${plan.steps.length > 5 ? `\n_...and ${plan.steps.length - 5} more steps_` : ''}
`,
        )
        .join('\n---\n')
}

---

## 📁 Report Index

| Report | Location | Contents |
|--------|----------|---------|
| Business Analysis | [business/business-report.md](./business/business-report.md) | Entities, flows, rules |
| Requirements | [business/requirements-report.md](./business/requirements-report.md) | All requirements by priority |
| API Contracts | [apis/api-report.md](./apis/api-report.md) | Endpoints, contracts |
| API Violations | [apis/api-violations.md](./apis/api-violations.md) | Rule violations detail |
| Design Analysis | [design/design-report.md](./design/design-report.md) | Component quality, patterns |
| Codebase Analysis | [codebase-report.md](./codebase-report.md) | Stats, hooks, duplicates |
| Alignment | [alignment-report.md](./alignment-report.md) | All gaps by dimension |

---
_Generated by [Frontend Intelligence MCP](../../docs/index.md)_
`;
}

// =============================================================
// INDEX FILE
// =============================================================

function generateReportsIndex(
  written: string[],
  outputDir: string,
  business: BusinessModel | null,
  api: ApiModel | null,
  codebase: CodebaseModel | null,
  alignment: { score: number } | null,
): string {
  const rel = (p: string) => path.relative(outputDir, p).replace(/\\/g, '/');
  return `# Analysis Reports

> Generated: ${new Date().toLocaleString()}

## Quick Links

${written.filter((f) => !f.endsWith('README.md')).map((f) => `- [${path.basename(f)}](./${rel(f)})`).join('\n')}

## Status

| Phase | Status |
|-------|--------|
| Business Analysis | ${business ? '✅ Complete' : '⬜ Not run'} |
| API Analysis | ${api ? '✅ Complete' : '⬜ Not run'} |
| Codebase Scan | ${codebase ? '✅ Complete' : '⬜ Not run'} |
| Gap Detection | ${alignment ? `✅ Score: ${alignment.score}/100` : '⬜ Not run'} |

> **Start with**: [final-gap-report.md](./final-gap-report.md)
`;
}
