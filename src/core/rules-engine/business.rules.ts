// ============================================================
// BUSINESS RULES ENGINE
// Validates business model completeness and detects
// missing or ambiguous business rules.
// ============================================================

import { BusinessModel, BusinessRule, BusinessEntity, BusinessFlow } from '../models/business.model';

export interface RuleViolation {
  ruleId: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  suggestion: string;
  context?: string;
}

export interface RuleResult {
  passed: boolean;
  violations: RuleViolation[];
  score: number;  // 0-100
}

type BusinessRuleFn = (model: BusinessModel) => RuleViolation[];

const businessRules: Record<string, BusinessRuleFn> = {
  'BR-001': (model) => {
    const violations: RuleViolation[] = [];
    model.entities.forEach((entity) => {
      if (!entity.description || entity.description.length < 10) {
        violations.push({
          ruleId: 'BR-001',
          severity: 'medium',
          message: `Entity "${entity.name}" lacks a meaningful description`,
          suggestion: 'Add a clear description explaining the business purpose of this entity',
          context: entity.source,
        });
      }
    });
    return violations;
  },

  'BR-002': (model) => {
    const violations: RuleViolation[] = [];
    model.flows.forEach((flow) => {
      if (flow.steps.length === 0) {
        violations.push({
          ruleId: 'BR-002',
          severity: 'high',
          message: `Business flow "${flow.name}" has no defined steps`,
          suggestion: 'Break down the flow into concrete, ordered steps with actors and outcomes',
          context: flow.source,
        });
      }
    });
    return violations;
  },

  'BR-003': (model) => {
    const violations: RuleViolation[] = [];
    model.requirements.forEach((req) => {
      if (!req.acceptanceCriteria || req.acceptanceCriteria.length === 0) {
        violations.push({
          ruleId: 'BR-003',
          severity: 'high',
          message: `Requirement "${req.title}" has no acceptance criteria`,
          suggestion: 'Define measurable acceptance criteria for each requirement',
          context: req.source,
        });
      }
    });
    return violations;
  },

  'BR-004': (model) => {
    const violations: RuleViolation[] = [];
    model.rules.forEach((rule) => {
      if (rule.entities.length === 0) {
        violations.push({
          ruleId: 'BR-004',
          severity: 'medium',
          message: `Business rule "${rule.name}" is not linked to any entity`,
          suggestion: 'Associate each business rule with at least one business entity',
          context: rule.source,
        });
      }
    });
    return violations;
  },

  'BR-005': (model) => {
    const violations: RuleViolation[] = [];
    const criticalRules = model.rules.filter((r) => r.severity === 'critical');
    if (criticalRules.length === 0) {
      violations.push({
        ruleId: 'BR-005',
        severity: 'low',
        message: 'No critical business rules identified — likely incomplete business analysis',
        suggestion: 'Review the business documents and explicitly mark critical validation / permission rules',
      });
    }
    return violations;
  },

  'BR-006': (model) => {
    const violations: RuleViolation[] = [];
    const entityIds = new Set(model.entities.map((e) => e.id));
    model.flows.forEach((flow) => {
      flow.entities.forEach((entityId) => {
        if (!entityIds.has(entityId)) {
          violations.push({
            ruleId: 'BR-006',
            severity: 'medium',
            message: `Flow "${flow.name}" references unknown entity "${entityId}"`,
            suggestion: 'Define the entity in the business model or fix the reference',
            context: flow.source,
          });
        }
      });
    });
    return violations;
  },
};

export class BusinessRulesEngine {
  run(model: BusinessModel): RuleResult {
    const allViolations: RuleViolation[] = [];
    Object.values(businessRules).forEach((rule) => {
      allViolations.push(...rule(model));
    });
    const score = Math.max(0, 100 - allViolations.length * 5);
    return { passed: allViolations.length === 0, violations: allViolations, score };
  }
}
