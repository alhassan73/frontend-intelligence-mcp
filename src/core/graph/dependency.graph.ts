// ============================================================
// DEPENDENCY GRAPH
// Directed graph of component → component → hook → API chains.
// ============================================================

export interface GraphNode {
  id: string;
  type: 'component' | 'hook' | 'api' | 'page' | 'util';
  label: string;
  filePath?: string;
  metadata: Record<string, unknown>;
}

export interface GraphEdge {
  from: string;
  to: string;
  type: 'renders' | 'uses-hook' | 'calls-api' | 'imports' | 'provides-context' | 'uses-context';
  weight: number;
}

export interface DependencyGraph {
  nodes: Map<string, GraphNode>;
  edges: GraphEdge[];
  adjacency: Map<string, string[]>;
}

export class DependencyGraphBuilder {
  private nodes = new Map<string, GraphNode>();
  private edges: GraphEdge[] = [];
  private adjacency = new Map<string, string[]>();

  addNode(node: GraphNode): void {
    if (!this.nodes.has(node.id)) {
      this.nodes.set(node.id, node);
      this.adjacency.set(node.id, []);
    }
  }

  addEdge(edge: GraphEdge): void {
    this.edges.push(edge);
    const adj = this.adjacency.get(edge.from) || [];
    adj.push(edge.to);
    this.adjacency.set(edge.from, adj);
  }

  build(): DependencyGraph {
    return { nodes: this.nodes, edges: this.edges, adjacency: this.adjacency };
  }

  detectCycles(): string[][] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const stack = new Set<string>();
    const dfs = (node: string, path: string[]): void => {
      visited.add(node);
      stack.add(node);
      path.push(node);
      for (const neighbor of (this.adjacency.get(node) || [])) {
        if (!visited.has(neighbor)) {
          dfs(neighbor, [...path]);
        } else if (stack.has(neighbor)) {
          const start = path.indexOf(neighbor);
          cycles.push(path.slice(start));
        }
      }
      stack.delete(node);
    };
    this.nodes.forEach((_, id) => { if (!visited.has(id)) dfs(id, []); });
    return cycles;
  }

  computeInDegrees(): Map<string, number> {
    const degrees = new Map<string, number>();
    this.nodes.forEach((_, id) => degrees.set(id, 0));
    this.edges.forEach((e) => degrees.set(e.to, (degrees.get(e.to) || 0) + 1));
    return degrees;
  }

  toMermaid(): string {
    const lines = ['flowchart TD'];
    this.nodes.forEach((node) => {
      const id = node.id.replace(/[^a-zA-Z0-9]/g, '_');
      const shape = node.type === 'api' ? `[["${node.label}"]]` :
                    node.type === 'hook' ? `(("${node.label}"))` : `["${node.label}"]`;
      lines.push(`  ${id}${shape}`);
    });
    this.edges.forEach((e) => {
      lines.push(`  ${e.from.replace(/[^a-zA-Z0-9]/g, '_')} -->|${e.type}| ${e.to.replace(/[^a-zA-Z0-9]/g, '_')}`);
    });
    return lines.join('\n');
  }

  toJSON(): object {
    return { nodes: Array.from(this.nodes.values()), edges: this.edges };
  }
}
