# MCP Tools Reference

Complete reference for all 8 MCP tools — inputs, outputs, and usage examples.

> All tools are available both via the MCP protocol (in AI chat) and via the CLI.  
> Cache files are stored in `.mcp/cache/` relative to your `outputDir`.

---

## Tool 1 — `ingest_business_docs`

Ingests business markdown documents and extracts a structured domain model.

### Input

```typescript
{
  paths: string[];      // File paths or glob patterns to markdown files
  outputDir?: string;   // Where to write business-model.json (optional)
}
```

### Output

```typescript
{
  success: boolean;
  model: BusinessModel;
  stats: {
    entities: number;
    flows: number;
    rules: number;
    requirements: number;
    filesProcessed: number;
  };
  warnings: string[];
  errors: string[];
}
```

### MCP Usage

```
ingest_business_docs(
  paths: ["./docs/requirements.md", "./docs/flows/*.md"],
  outputDir: "./"
)
```

### CLI Usage

```bash
node dist/cli.js ingest-business ./docs/requirements.md ./docs/flows/*.md -o ./
```

### Tips

- Pass a **directory** path and it will recursively find all `.md` files
- Glob patterns work: `"./docs/**/*.md"`
- The system is **additive** — multiple files merge into one model
- Business rules are extracted from lines starting with `Rule:` or `Constraint:`
- Checklist items (`- [ ] ...`) become requirements

---

## Tool 2 — `ingest_api_contracts`

Parses API contract files into a structured model. **Accepts any of:**

| Format | Extensions | How processed |
|--------|-----------|---------------|
| OpenAPI 3.x / Swagger 2.x | `.yaml`, `.yml` | Full structured parse |
| JSON contract | `.json` | Full structured parse |
| Plain text / prose | `.txt`, `.md`, `.doc`, `.text`, `.rst` | Heuristic pattern extraction |
| Directory | any | Recursively finds all supported files |

### Plain-text endpoint formats recognized

For `.txt`, `.md`, or other prose files, endpoints are extracted if written in these patterns:

```
GET /api/orders
POST /api/orders   Create a new order
[DELETE] /api/orders/{id}
(PATCH) /api/orders/{id}
Endpoint: GET /api/users
Route: /api/products (GET)
| POST | /api/orders | Create order |  ← Markdown table row
```

Auth is inferred from words like `auth`, `bearer`, `token`, `protected` near the endpoint.
Deprecation is inferred from words like `deprecated`, `legacy`, `do not use`.

### Input

```typescript
{
  paths: string[];      // Paths or globs to OpenAPI/JSON files
  outputDir?: string;
}
```

### Output

```typescript
{
  success: boolean;
  model: ApiModel;
  stats: {
    totalEndpoints: number;
    deprecatedEndpoints: number;
    undocumentedEndpoints: number;
    totalSchemas: number;
    contractCount: number;
  };
  violations: Array<{
    id: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
    message: string;
  }>;
  errors: string[];
}
```

### MCP Usage

```
ingest_api_contracts(
  paths: ["./api/openapi.yaml", "./api/admin-api.json"],
  outputDir: "./"
)
```

### CLI Usage

```bash
node dist/cli.js ingest-api ./api/openapi.yaml ./api/admin-api.json -o ./
```

### Tips

- Supports **multiple contracts** — all endpoints are merged into one `ApiModel`
- Violations are detected immediately (no need to run `detect_gaps` for API-level issues)
- Both YAML and JSON formats are supported
- Swagger 2.x is partially supported (paths/methods extracted)

---

## Tool 3 — `scan_codebase`

Scans a Next.js / React TypeScript codebase using AST analysis via `ts-morph`.

### Input

```typescript
{
  rootPath: string;       // Root directory of the project
  tsConfigPath?: string;  // Path to tsconfig.json for better type resolution
  outputDir?: string;
}
```

### Output

```typescript
{
  success: boolean;
  model: CodebaseModel;
  violations: Array<{
    id: string;
    type: string;
    severity: string;
    message: string;
    filePath: string;
  }>;
  insights: string[];  // Human-readable observations
  errors: string[];
}
```

### MCP Usage

```
scan_codebase(
  rootPath: "./src",
  tsConfigPath: "./tsconfig.json",
  outputDir: "./"
)
```

### CLI Usage

```bash
node dist/cli.js scan ./src --tsconfig ./tsconfig.json -o ./
```

### Tips

- Providing `tsConfigPath` gives much better type resolution and accuracy
- The scanner **skips** `node_modules`, `.next`, `dist`, test files, and `.d.ts` files automatically
- For large codebases (500+ files), the first scan may take 30–60 seconds — subsequent scans are faster via cache
- `insights[]` in the output contains quick human-readable summaries — read these first

---

## Tool 4 — `detect_gaps`

Cross-validates the three cached models and produces a gap analysis with alignment scoring.

### Input

```typescript
{
  businessModelPath?: string;   // Default: .mcp/cache/business-model.json
  apiModelPath?: string;        // Default: .mcp/cache/api-model.json
  codebaseModelPath?: string;   // Default: .mcp/cache/codebase-model.json
  outputDir?: string;
}
```

### Output

```typescript
{
  success: boolean;
  gaps: AlignmentGap[];
  score: number;               // 0-100 overall alignment score
  businessApiScore: number;    // 0-100
  apiCodebaseScore: number;    // 0-100
  businessCodebaseScore: number;
  summary: string;
  errors: string[];
}

interface AlignmentGap {
  id: string;
  type: 'business-to-api' | 'api-to-codebase' | 'business-to-codebase';
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  suggestion: string;
}
```

### MCP Usage

```
detect_gaps(
  businessModelPath: "./.mcp/cache/business-model.json",
  apiModelPath: "./.mcp/cache/api-model.json",
  codebaseModelPath: "./.mcp/cache/codebase-model.json",
  outputDir: "./"
)
```

### CLI Usage

```bash
# Uses cached files automatically
node dist/cli.js detect-gaps -o ./

# Or specify paths explicitly
node dist/cli.js detect-gaps \
  --business ./.mcp/cache/business-model.json \
  --api ./.mcp/cache/api-model.json \
  --codebase ./.mcp/cache/codebase-model.json
```

### Interpreting the Score

| Score | Meaning | Action |
|-------|---------|--------|
| 90–100 | Excellent alignment | Minor cleanup only |
| 75–89 | Good | Address high-severity gaps |
| 60–74 | Moderate | Systematic gap closure needed |
| 40–59 | Poor | Major misalignment — prioritize critical gaps |
| 0–39 | Critical | Architecture review required |

---

## Tool 5 — `suggest_refactors`

Generates prioritized, step-by-step refactoring plans from cached analysis results.

### Input

```typescript
{
  codebaseModelPath?: string;     // Default: .mcp/cache/codebase-model.json
  alignmentResultPath?: string;   // Default: .mcp/cache/alignment-result.json
  outputDir?: string;
}
```

### Output

```typescript
{
  success: boolean;
  plans: RefactorPlan[];
  totalSteps: number;
  errors: string[];
}

interface RefactorPlan {
  id: string;           // e.g. "PLAN-1"
  title: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  estimatedEffort: string;
  steps: RefactorStep[];
  breakingChanges: string[];
  backwardCompatibilityNotes: string[];
  testingRequirements: string[];
}
```

### MCP Usage

```
suggest_refactors(
  codebaseModelPath: "./.mcp/cache/codebase-model.json",
  alignmentResultPath: "./.mcp/cache/alignment-result.json",
  outputDir: "./"
)
```

### CLI Usage

```bash
node dist/cli.js suggest-refactors -o ./
```

---

## Tool 6 — `apply_refactor`

Executes a single step from a refactor plan. Supports dry-run mode (default) for safe preview.

### Input

```typescript
{
  planId: string;              // e.g. "PLAN-1"
  stepOrder: number;           // e.g. 1, 2, 3...
  dryRun?: boolean;            // Default: true (safe preview)
  refactorPlansPath?: string;  // Default: .mcp/cache/refactor-plans.json
}
```

### Output

```typescript
{
  success: boolean;
  applied: boolean;
  dryRun: boolean;
  step: RefactorStep;
  changes: string[];    // What was/would be done
  errors: string[];
}
```

### MCP Usage

```
# Safe preview (default)
apply_refactor(
  planId: "PLAN-1",
  stepOrder: 1,
  dryRun: true,
  refactorPlansPath: "./.mcp/cache/refactor-plans.json"
)

# Apply for real
apply_refactor(
  planId: "PLAN-1",
  stepOrder: 1,
  dryRun: false,
  refactorPlansPath: "./.mcp/cache/refactor-plans.json"
)
```

### Workflow

```bash
# 1. Always preview first
apply_refactor PLAN-1 step 1 --dry-run

# 2. Review the changes listed
# 3. If satisfied, apply
apply_refactor PLAN-1 step 1

# 4. Run tests
npm test

# 5. Move to next step
apply_refactor PLAN-1 step 2 --dry-run
```

> ⚠️ **Always commit your code to git before applying steps** so you can `git revert` if needed. Each step includes a `rollback` instruction.

---

## Tool 7 — `generate_reports`

Reads all cached model files and generates structured markdown reports.

### Input

```typescript
{
  cacheDir: string;   // Directory with cached JSON files (e.g. "./.mcp/cache")
  outputDir: string;  // Where to write markdown reports (e.g. "./reports")
}
```

### Output

Writes files organized into domain subfolders:

| Subfolder/File | Contents |
|----------------|----------|
| `business/business-report.md` | Entities table, flows with steps, rules by severity |
| `business/requirements-report.md` | Requirements by priority with acceptance criteria |
| `apis/api-report.md` | All endpoints, contracts, plain-text source info |
| `apis/api-violations.md` | Rule violations grouped by severity |
| `design/design-report.md` | Component quality, god-components, architecture patterns |
| `codebase-report.md` | Full component metrics, hooks, duplicate stats |
| `alignment-report.md` | All gaps grouped by dimension with fixes |
| `final-gap-report.md` | Executive summary, alignment score, refactoring roadmap |
| `README.md` | Index with quick links and pipeline status |

### MCP Usage

```
generate_reports(
  cacheDir: "./.mcp/cache",
  outputDir: "./reports"
)
```

### CLI Usage

```bash
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

---

## Tool 8 — `simulate_feature`

Estimates what a new feature would need **before writing any code**.

### Input

```typescript
{
  featureName: string;          // e.g. "Order Returns"
  featureDescription: string;   // What it does
  affectedEntities?: string[];  // Business entities involved
}
```

### Output

```typescript
{
  featureName: string;
  estimatedComponents: SimulatedComponent[];
  estimatedHooks: SimulatedHook[];
  requiredApiEndpoints: SimulatedEndpoint[];
  estimatedEffort: string;
  dependencies: string[];
  risks: string[];
}
```

### MCP Usage

```
simulate_feature(
  featureName: "Order Returns",
  featureDescription: "Allow customers to request returns and track refund status",
  affectedEntities: ["Order", "Customer", "Refund"]
)
```

### CLI Usage

```bash
node dist/cli.js simulate "Order Returns" \
  -d "Allow customers to request returns and track refund status"
```

### Example Output

```json
{
  "featureName": "Order Returns",
  "estimatedComponents": [
    { "name": "OrderReturnsPage", "type": "page", "purpose": "Main page" },
    { "name": "OrderReturnsList", "type": "component", "purpose": "List all items" },
    { "name": "OrderReturnsForm", "type": "component", "purpose": "Create/Edit form" },
    { "name": "OrderReturnsCard", "type": "component", "purpose": "Item display" }
  ],
  "estimatedHooks": [
    { "name": "useOrderReturnsList", "purpose": "Fetch paginated list" },
    { "name": "useOrderReturnsDetail", "purpose": "Fetch single item" },
    { "name": "useOrderReturnsMutations", "purpose": "CRUD operations" }
  ],
  "requiredApiEndpoints": [
    { "method": "GET",    "path": "/api/order-returns",     "exists": false },
    { "method": "POST",   "path": "/api/order-returns",     "exists": false },
    { "method": "GET",    "path": "/api/order-returns/{id}","exists": false },
    { "method": "PUT",    "path": "/api/order-returns/{id}","exists": false },
    { "method": "DELETE", "path": "/api/order-returns/{id}","exists": false }
  ],
  "estimatedEffort": "7 files × ~3-5 hours = 28 hours estimated"
}
```

Use this output to:
1. **Plan sprints** — know the effort before committing
2. **Brief the backend team** — share `requiredApiEndpoints`
3. **Check if endpoints exist** — `exists: false` means backend work needed
4. **Create tickets** — one ticket per component/hook
