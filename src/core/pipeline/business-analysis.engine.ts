// ============================================================
// BUSINESS ANALYSIS ENGINE
// Phase 1: Ingests and analyzes business documentation.
// ============================================================

import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import {
  BusinessModel, BusinessAnalysisResult, BusinessEntity,
  BusinessFlow, BusinessRule, BusinessRequirement,
} from '../models/business.model';

export class BusinessAnalysisEngine {
  async analyze(docPaths: string[]): Promise<BusinessAnalysisResult> {
    const warnings: string[] = [];
    const errors: string[] = [];
    const entities: BusinessEntity[] = [];
    const flows: BusinessFlow[] = [];
    const rules: BusinessRule[] = [];
    const requirements: BusinessRequirement[] = [];

    for (const docPath of docPaths) {
      try {
        const content = fs.readFileSync(docPath, 'utf-8');
        const { data: frontmatter, content: body } = matter(content);
        this.extractFromMarkdown(body, docPath, entities, flows, rules, requirements);
      } catch (e) {
        errors.push(`Failed to read ${docPath}: ${(e as Error).message}`);
      }
    }

    const model: BusinessModel = {
      version: '1.0.0',
      analyzedAt: new Date().toISOString(),
      sources: docPaths,
      entities,
      flows,
      rules,
      requirements,
      summary: `Analyzed ${docPaths.length} documents. Found ${entities.length} entities, ${flows.length} flows, ${rules.length} rules, ${requirements.length} requirements.`,
    };

    return {
      model,
      stats: {
        totalEntities: entities.length,
        totalFlows: flows.length,
        totalRules: rules.length,
        totalRequirements: requirements.length,
        sourceCount: docPaths.length,
      },
      warnings,
      errors,
    };
  }

  private extractFromMarkdown(
    content: string, source: string,
    entities: BusinessEntity[], flows: BusinessFlow[],
    rules: BusinessRule[], requirements: BusinessRequirement[]
  ): void {
    const lines = content.split('\n');
    let currentSection = '';
    let idCounter = { entity: 0, flow: 0, rule: 0, req: 0 };

    lines.forEach((line, idx) => {
      const trimmed = line.trim();

      // Detect section headers
      if (/^#{1,3}\s/.test(trimmed)) {
        currentSection = trimmed.toLowerCase();
      }

      // Extract entity-like patterns: "**EntityName**: description"
      const entityMatch = trimmed.match(/^\*\*([A-Z][a-zA-Z]+)\*\*:\s*(.+)/);
      if (entityMatch && !trimmed.startsWith('**Rule')) {
        entities.push({
          id: `entity-${++idCounter.entity}`,
          name: entityMatch[1],
          description: entityMatch[2],
          attributes: {},
          relationships: [],
          source,
        });
      }

      // Extract requirements (lines starting with "- [ ]" or "- [x]")
      const reqMatch = trimmed.match(/^-\s*\[[ x]\]\s*(.+)/);
      if (reqMatch) {
        requirements.push({
          id: `req-${++idCounter.req}`,
          title: reqMatch[1].substring(0, 80),
          description: reqMatch[1],
          priority: currentSection.includes('must') ? 'must-have' : 'should-have',
          acceptanceCriteria: [],
          relatedEntities: [],
          relatedFlows: [],
          source,
        });
      }

      // Extract business rules (lines matching "Rule:" or "Constraint:")
      const ruleMatch = trimmed.match(/^(?:Rule|Constraint|Policy):\s*(.+)/i);
      if (ruleMatch) {
        rules.push({
          id: `rule-${++idCounter.rule}`,
          name: ruleMatch[1].substring(0, 60),
          description: ruleMatch[1],
          category: 'constraint',
          severity: 'medium',
          condition: ruleMatch[1],
          consequence: 'Violation of business policy',
          entities: [],
          source,
        });
      }

      // Extract flows (lines starting with numbered steps "1." "2." etc.)
      if (/^\d+\.\s/.test(trimmed) && currentSection.includes('flow')) {
        const lastFlow = flows[flows.length - 1];
        if (lastFlow) {
          lastFlow.steps.push({
            order: lastFlow.steps.length + 1,
            action: trimmed.replace(/^\d+\.\s*/, ''),
            actor: 'User',
            outcome: 'Success',
          });
        }
      }
    });

    // Create a generic flow for documents with numbered steps
    const hasSteps = lines.some((l) => /^\d+\.\s/.test(l.trim()));
    if (hasSteps) {
      const docName = path.basename(source, path.extname(source));
      flows.push({
        id: `flow-${++idCounter.flow}`,
        name: `${docName} Flow`,
        description: `Flow extracted from ${path.basename(source)}`,
        steps: [],
        actors: ['User', 'System'],
        entities: [],
        source,
      });
    }
  }
}
