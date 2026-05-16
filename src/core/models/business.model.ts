// ============================================================
// BUSINESS MODEL
// Represents structured business domain knowledge extracted
// from ingested markdown / chat documents.
// ============================================================

export interface BusinessEntity {
  id: string;
  name: string;
  description: string;
  attributes: Record<string, string>;
  relationships: string[];  // ids of related entities
  source: string;           // file path that defined this entity
}

export interface BusinessFlow {
  id: string;
  name: string;
  description: string;
  steps: FlowStep[];
  actors: string[];
  entities: string[];       // BusinessEntity ids involved
  source: string;
}

export interface FlowStep {
  order: number;
  action: string;
  actor: string;
  entity?: string;
  condition?: string;
  outcome: string;
}

export interface BusinessRule {
  id: string;
  name: string;
  description: string;
  category: 'validation' | 'calculation' | 'permission' | 'workflow' | 'constraint';
  severity: 'critical' | 'high' | 'medium' | 'low';
  condition: string;
  consequence: string;
  entities: string[];
  source: string;
}

export interface BusinessRequirement {
  id: string;
  title: string;
  description: string;
  priority: 'must-have' | 'should-have' | 'nice-to-have';
  acceptanceCriteria: string[];
  relatedEntities: string[];
  relatedFlows: string[];
  source: string;
}

export interface BusinessModel {
  version: string;
  analyzedAt: string;
  sources: string[];
  entities: BusinessEntity[];
  flows: BusinessFlow[];
  rules: BusinessRule[];
  requirements: BusinessRequirement[];
  summary: string;
}

export interface BusinessAnalysisResult {
  model: BusinessModel;
  stats: {
    totalEntities: number;
    totalFlows: number;
    totalRules: number;
    totalRequirements: number;
    sourceCount: number;
  };
  warnings: string[];
  errors: string[];
}
