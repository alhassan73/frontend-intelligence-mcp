// ============================================================
// FEATURE GRAPH
// Maps business features → frontend components → API endpoints.
// Enables tracing coverage and gap detection.
// ============================================================

export interface FeatureNode {
  id: string;
  name: string;
  description: string;
  businessFlowIds: string[];
  components: string[];     // component ids
  hooks: string[];          // hook ids
  apiEndpoints: string[];   // endpoint ids
  coverage: number;         // 0-1: how much of this feature is implemented
}

export class FeatureGraph {
  private features = new Map<string, FeatureNode>();

  addFeature(feature: FeatureNode): void {
    this.features.set(feature.id, feature);
  }

  getFeature(id: string): FeatureNode | undefined {
    return this.features.get(id);
  }

  getAllFeatures(): FeatureNode[] {
    return Array.from(this.features.values());
  }

  /**
   * Find features with zero component implementations.
   */
  getUnimplementedFeatures(): FeatureNode[] {
    return this.getAllFeatures().filter((f) => f.components.length === 0);
  }

  /**
   * Find features with API endpoints but no frontend component.
   */
  getApiOrphanFeatures(): FeatureNode[] {
    return this.getAllFeatures().filter((f) => f.apiEndpoints.length > 0 && f.components.length === 0);
  }

  /**
   * Compute overall coverage across all features.
   */
  computeOverallCoverage(): number {
    const features = this.getAllFeatures();
    if (!features.length) return 0;
    return features.reduce((acc, f) => acc + f.coverage, 0) / features.length;
  }

  toJSON(): object {
    return { features: this.getAllFeatures() };
  }
}
