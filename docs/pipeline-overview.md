# Pipeline Overview

The system runs a **5-phase intelligence pipeline**. Each phase produces a model that feeds the next.

---

## Pipeline Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                   INPUT SOURCES                                  │
│  ┌──────────────┐  ┌──────────────────────┐  ┌──────────────────┐  │
│  │ Business Docs│  │    API Contracts      │  │  Next.js Src     │  │
│  │ (Markdown)   │  │ .yaml/.json OR        │  │  (TypeScript)    │  │
│  │              │  │ .txt/.md/.doc (prose) │  │                  │  │
│  └──────┬───────┘  └────────┬─────────────┘  └────────┬─────────┘  │
└─────────┼───────────────────┼─────────────────────┼────────────┘
          │                   │                     │
          ▼                   ▼                     ▼
   ┌─────────────┐    ┌─────────────┐    ┌──────────────────┐
   │  PHASE 1    │    │  PHASE 2    │    │    PHASE 3       │
   │  Business   │    │  API        │    │    Codebase      │
   │  Analysis   │    │  Analysis   │    │    Scan (AST)    │
   └──────┬──────┘    └──────┬──────┘    └────────┬─────────┘
          │                  │                     │
          ▼                  ▼                     ▼
   BusinessModel        ApiModel             CodebaseModel
          │                  │                     │
          └──────────────────┼─────────────────────┘
                             │
                             ▼
                      ┌─────────────┐
                      │  PHASE 4    │
                      │  Alignment  │
                      │  Detection  │
                      └──────┬──────┘
                             │
                             ▼
                       AlignmentResult
                      (gaps + score)
                             │
                             ▼
                      ┌─────────────┐
                      │  PHASE 5    │
                      │  Refactor   │
                      │  Planning   │
                      └──────┬──────┘
                             │
                             ▼
                       RefactorPlans[]
                             │
                             ▼
                      ┌─────────────┐
                      │  REPORTS    │
                      │  Generator  │
                      └──────┬──────┘
                             │
                    ┌────────┴────────┐
                    ▼                 ▼
             5 Markdown          .mcp/cache/
               Reports            JSON models
```

---

## Phase 1 — Business Analysis

**Engine**: `BusinessAnalysisEngine`  
**Tool**: `ingest_business_docs`  
**Input**: Markdown files (requirements, specs, user stories, README docs)  
**Output**: `BusinessModel` → `.mcp/cache/business-model.json`

### What it extracts

| Concept           | Extraction Pattern                   | Example                                           |
| ----------------- | ------------------------------------ | ------------------------------------------------- |
| **Entity**        | `**EntityName**: description`        | `**Order**: A customer purchase...`               |
| **Requirement**   | `- [ ] text` or `- [x] text`         | `- [ ] Customers can cancel orders`               |
| **Business Rule** | `Rule: text` or `Constraint: text`   | `Rule: Orders cannot be cancelled after shipping` |
| **Flow**          | Numbered lists under "flow" sections | `1. Customer adds to cart`                        |

### BusinessModel shape

```typescript
interface BusinessModel {
  entities: BusinessEntity[]; // extracted domain objects
  flows: BusinessFlow[]; // step-by-step business processes
  rules: BusinessRule[]; // constraints and policies
  requirements: BusinessRequirement[]; // must-have / should-have items
  summary: string;
}
```

---

## Phase 2 — API Analysis

**Engine**: `ApiAnalysisEngine` + `PlainTextApiParser`  
**Tool**: `ingest_api_contracts`  
**Input**: API contract files in **any** of these formats:  
**Output**: `ApiModel` → `.mcp/cache/api-model.json`

### Format Auto-Detection

The engine inspects the file extension and content to choose the right parser:

| Format             | Extensions                             | Parser Used                                         |
| ------------------ | -------------------------------------- | --------------------------------------------------- |
| OpenAPI 3.x        | `.yaml`, `.yml`                        | Structured YAML parser                              |
| Swagger 2.x / JSON | `.json`                                | Structured JSON parser                              |
| Plain text / prose | `.txt`, `.md`, `.doc`, `.text`, `.rst` | **PlainTextApiParser** (heuristic)                  |
| Unknown extension  | sniffs content                         | Detects YAML/JSON markers; falls back to plain-text |

### Structured OpenAPI Parser (`.yaml` / `.json`)

Extracts the full OpenAPI specification:

- Every `path` + `method` → `ApiEndpoint`
- Request body schemas (POST/PUT/PATCH)
- Response schemas (200, 201, 400, 500…)
- Security definitions
- Tags and `components/schemas`
- Deprecated flags

### Plain-Text API Parser (`.txt` / `.md` / `.doc` / prose)

When an AI agent, user, or document provides API descriptions as natural language or informal notation, the `PlainTextApiParser` extracts structured endpoints using **7 heuristic regex patterns**.

#### Recognized endpoint formats

```
# All of these are correctly extracted:

GET /api/orders
POST /api/orders   — Create a new order
[DELETE] /api/orders/{id}
(PATCH) /api/orders/{id}
Endpoint: GET /api/users
Route: /api/products (GET)
| POST | /api/orders | Create order |      ← markdown table row
GET: /api/customers                          ← colon separator
```

#### What the plain-text parser infers

| Property           | How inferred                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| **HTTP Method**    | Regex match from the 7 patterns; falls back to context words (`create` → POST, `delete` → DELETE) |
| **URL Path**       | Matched verbatim; `{param}` segments extracted as path parameters                                 |
| **Summary**        | The nearest non-empty line above/below the endpoint declaration                                   |
| **Auth required**  | Keywords near the endpoint: `auth`, `bearer`, `token`, `jwt`, `protected`, `secure`               |
| **Deprecated**     | Keywords: `deprecated`, `legacy`, `do not use`, `replaced by`                                     |
| **Request schema** | Field lines in nearby context: `- field: type`, `"field":`, or `field?: Type`                     |
| **Tags**           | Second URL segment (e.g. `/api/orders/{id}` → tag `orders`)                                       |

#### Limitations of plain-text extraction

- Schemas are **approximated** — only fields explicitly mentioned near the endpoint are captured
- Duplicate endpoints (same `METHOD + PATH`) are de-duplicated automatically
- `parseWarnings[]` in the tool output describes what was extracted and notes accuracy caveats
- For production governance, use structured OpenAPI contracts; use plain-text as a fast onboarding step

### Violations detected immediately (both formats)

The API Rules Engine runs inline during ingestion:

| Violation                       | Example                                            |
| ------------------------------- | -------------------------------------------------- |
| Missing request schema          | POST `/api/orders` has no `requestBody`            |
| Missing success response schema | GET `/api/users` returns no schema                 |
| Mutating endpoint without auth  | DELETE `/api/orders/{id}` has no `security`        |
| Deprecated endpoint in use      | Endpoint marked `deprecated: true`                 |
| Path casing violation           | `/api/userProfile` (should be `/api/user-profile`) |

---

## Phase 3 — Codebase Scan (AST)

**Engine**: `CodebaseAnalysisEngine` → `AstParser` + `AstAnalyzer`  
**Tool**: `scan_codebase`  
**Input**: Root path of a Next.js / React TypeScript project  
**Output**: `CodebaseModel` → `.mcp/cache/codebase-model.json`

### How the AST scan works

```
1. Discover all .ts / .tsx files (excluding node_modules, dist, tests)
       ↓
2. Parse each file with ts-morph (full TypeScript AST)
       ↓
3. Extract from each file:
   - Function/arrow-function components (PascalCase + JSX return)
   - Custom hooks (useXxx naming pattern)
   - API calls (fetch, axios, useSWR, useQuery)
   - Imports and exports
   - Prop types / interfaces
       ↓
4. Cross-link relationships:
   - Component → Component (via import analysis)
   - Component → Hook (via hook name usage)
   - Hook → API endpoint (via call detection)
       ↓
5. Detect patterns:
   - Atomic Design (atoms/molecules/organisms)
   - Feature Folders (features/modules/domains)
   - Layered Architecture (api/hooks/components/utils)
       ↓
6. Detect duplicates:
   - Same API URL called from 3+ places
   - Component variants that could be merged
       ↓
7. Compute metrics:
   - Component complexity (cyclomatic estimate)
   - Hooks per component ratio
   - Server vs Client component split
```

### What CodebaseModel contains

```typescript
interface CodebaseModel {
  components: ComponentNode[]; // all React components found
  hooks: HookNode[]; // all custom hooks found
  duplicates: DuplicatePattern[]; // repeated patterns
  architecturePatterns: ArchitecturePattern[];
  stats: {
    totalComponents;
    totalHooks;
    totalApiCalls;
    serverComponents;
    clientComponents;
    avgComponentComplexity;
    avgHooksPerComponent;
  };
}
```

### Violations detected

| Type                 | Condition                           | Severity |
| -------------------- | ----------------------------------- | -------- |
| `god-component`      | Component > 300 lines               | High     |
| `god-component`      | Component uses > 10 hooks           | Medium   |
| `api-call-in-render` | API call directly in component body | Medium   |
| `untyped-prop`       | Prop typed as `any` or `unknown`    | Medium   |

---

## Phase 4 — Alignment Detection

**Engine**: `AlignmentEngine`  
**Tool**: `detect_gaps`  
**Input**: All three cached models  
**Output**: `AlignmentResult` → `.mcp/cache/alignment-result.json`

### Three axes of alignment

#### Business → API

- Does every business entity have CRUD API endpoints?
- Do must-have requirements have API coverage?
- Are business terms and API paths consistent?

#### API → Codebase

- Is every API endpoint called somewhere in the frontend?
- Does the frontend call endpoints that don't exist in any contract?
- Are API responses fully handled (loading + error states)?

#### Business → Codebase

- Are must-have requirements implemented as components or pages?
- Do business flows map to user journeys in the UI?

### Scoring

```
businessApiScore     = max(0, 100 - (business→api gaps × 15))
apiCodebaseScore     = max(0, 100 - (api→codebase gaps × 10))
businessCodebaseScore = max(0, 100 - (business→code gaps × 12))

overallScore = (businessApiScore + apiCodebaseScore + businessCodebaseScore) / 3
```

A score of **80+** indicates good alignment. Below **60** needs urgent attention.

---

## Phase 5 — Refactor Planning

**Engine**: `RefactorEngine`  
**Tool**: `suggest_refactors`  
**Input**: `CodebaseModel` + `AlignmentResult`  
**Output**: `RefactorPlan[]` → `.mcp/cache/refactor-plans.json`

### Plan types generated

| Plan                             | Trigger                                  | Priority |
| -------------------------------- | ---------------------------------------- | -------- |
| **God Component Decomposition**  | Components > 300 lines                   | High     |
| **Deduplicate API Calls**        | Same endpoint called from 3+ places      | Medium   |
| **Implement Missing Features**   | API endpoints with no frontend component | High     |
| **Define Missing API Endpoints** | Business entities with no API coverage   | Critical |

### Each plan contains

```typescript
interface RefactorPlan {
  id: string; // e.g. "PLAN-1"
  title: string;
  priority: "critical" | "high" | "medium" | "low";
  estimatedEffort: string; // e.g. "8-16 hours"
  steps: RefactorStep[]; // ordered, dependency-aware
  breakingChanges: string[];
  backwardCompatibilityNotes: string[];
  testingRequirements: string[];
}
```

Each step has: `type`, `targetFile`, `newFile`, `codeExample`, `effort`, `risk`, `rollback`, `dependencies`.

---

## Data Flow Between Phases

```
Phase 1 → business-model.json ──────────────────────────────┐
Phase 2 → api-model.json ────────────────────────────────── │ ──→ Phase 4
Phase 3 → codebase-model.json ──────────────────────────────┘
                                                              ↓
                                                   alignment-result.json
                                                              ↓
                                                        Phase 5
                                                              ↓
                                                   refactor-plans.json
                                                              ↓
                                                   generate_reports
                                                        (all 5 files)
```

Each JSON file in `.mcp/cache/` is both **the output of one phase** and **the input of the next** — making phases independently re-runnable.
