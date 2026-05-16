# Getting Started — First End-to-End Analysis

This guide walks you from **zero to a full gap report** in under 10 minutes.

---

## Prerequisites

| Requirement | Version | Check |
|-------------|---------|-------|
| Node.js | ≥ 18.0 | `node --version` |
| npm | ≥ 9.0 | `npm --version` |
| TypeScript (optional for CLI dev) | ≥ 5.4 | `tsc --version` |

---

## Step 1 — Install & Build

```bash
# Clone / navigate to the project
cd d:/MCPS/FE-Intelligant-MCP

# Install all dependencies
npm install

# Compile TypeScript → JavaScript
npm run build
```

**Expected output:**
```
> frontend-intelligence-mcp@1.0.0 build
> tsc

(no errors)
```

The compiled output lands in `dist/` — this is what the MCP server and CLI both run.

---

## Step 2 — Register as an MCP Server

Add the server to your AI tool's MCP config file.

### Antigravity / Gemini CLI

File: `C:\Users\<you>\.gemini\antigravity\mcp_config.json`

```json
{
  "mcpServers": {
    "frontend-intelligence-mcp": {
      "command": "node",
      "args": ["d:/MCPS/FE-Intelligant-MCP/dist/index.js"]
    }
  }
}
```

### Claude Desktop

File: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "frontend-intelligence": {
      "command": "node",
      "args": ["d:/MCPS/FE-Intelligant-MCP/dist/index.js"]
    }
  }
}
```

### Cursor / VS Code (MCP extension)

```json
{
  "mcp.servers": {
    "frontend-intelligence": {
      "command": "node",
      "args": ["d:/MCPS/FE-Intelligant-MCP/dist/index.js"]
    }
  }
}
```

> **Restart** your AI tool after editing the config. The server communicates over stdin/stdout (stdio transport) — no port needed.

---

## Step 3 — Prepare Your Input Files

You need three types of input (use only what you have — each phase is optional):

### 3a. Business Documents (Markdown)

Write or collect your requirements as plain markdown files. The system extracts:
- **Entities** — from `**EntityName**: description` patterns
- **Requirements** — from `- [ ] checklist items`
- **Business Rules** — from `Rule: ...` or `Constraint: ...` lines
- **Flows** — numbered steps under sections containing "flow"

**Example** — `docs/requirements.md`:

```markdown
# Order Management Requirements

## Entities

**Order**: Represents a customer purchase with line items, status, and payment details.
**Customer**: A registered user who can place and track orders.
**Product**: An item available for purchase with price and inventory.

## Must-Have Requirements

- [ ] Customers can create a new order from their cart
- [ ] Orders must support status transitions: pending → confirmed → shipped → delivered
- [ ] Customers receive email notifications on status change

## Business Rules

Rule: An order cannot be cancelled after it has shipped
Rule: Payment must be verified before order status moves to confirmed
Constraint: Maximum 50 items per order

## Order Placement Flow

1. Customer reviews cart
2. Customer selects shipping address
3. System validates inventory availability
4. Customer confirms payment method
5. System creates order and sends confirmation email
```

### 3b. API Contracts

The system accepts **any** of these formats — just pass whatever you have:

| Format | Extensions | Notes |
|--------|-----------|-------|
| OpenAPI 3.x / Swagger | `.yaml`, `.yml`, `.json` | Full structured parse, most accurate |
| Plain text / prose | `.txt`, `.md`, `.doc`, `.text` | Heuristic extraction, good for quick onboarding |

**Option 1: OpenAPI YAML (recommended for accuracy)**

See [`docs/examples/sample-openapi.yaml`](./examples/sample-openapi.yaml) for a complete example.

Key snippet:
```yaml
openapi: 3.0.0
paths:
  /api/orders:
    get:
      summary: List all orders
      security:
        - bearerAuth: []
      responses:
        '200':
          description: Success
```

**Option 2: Plain text / prose (for AI agents or informal notes)**

If you're passing API descriptions from an AI conversation, a chat log, a Word doc, or any informal text — just write or paste endpoints like this:

```
GET /api/orders
POST /api/orders   — Create a new order (requires bearer token auth)
[DELETE] /api/orders/{id}   — Cancel order
(PATCH) /api/orders/{id}/status   — Update status, protected

Fields for POST /api/orders:
- lineItems (array) — list of products
- shippingAddressId (string)
- paymentMethodId (string)
```

Save this as a `.txt` or `.md` file and pass it exactly the same way:
```bash
node dist/cli.js ingest-api ./my-api-notes.txt -o ./
```

The parser will extract endpoints, detect path parameters, infer auth from keywords like `bearer`, `protected`, and flag deprecated endpoints from words like `legacy` or `do not use`.

> ⚠️ **Plain-text accuracy**: Schemas are approximated from field mentions near each endpoint. For production governance, migrate to OpenAPI after the initial analysis.

### 3c. Codebase (Next.js / React TypeScript)

Point at the **root** of your `src/` or `app/` directory. The scanner will discover all `.ts` and `.tsx` files automatically.

---

## Step 4 — Run the Full Pipeline

### Option A: Single Command (Recommended)

```bash
node dist/cli.js run-all \
  --business ./docs/requirements.md \
  --api ./api/openapi.yaml \
  --codebase ./src \
  --output ./
```

This runs all 5 phases sequentially and writes reports to `./reports/`.

**What you'll see:**

```
🚀 Frontend Intelligence — Full Pipeline

✔ Phase 1: Business Analysis ✅
✔ Phase 2: API Analysis ✅
✔ Phase 3: Codebase Scan ✅
✔ Phase 4: Gap Detection ✅
✔ Phase 5: Refactor Planning ✅
✔ Reports generated at ./reports ✅

✅ Full pipeline complete!
```

### Option B: Phase by Phase

Run each phase individually when you want to inspect intermediate results:

```bash
# Phase 1 — Business
node dist/cli.js ingest-business ./docs/requirements.md -o ./

# Phase 2 — API
node dist/cli.js ingest-api ./api/openapi.yaml -o ./

# Phase 3 — Codebase
node dist/cli.js scan ./src -o ./

# Phase 4 — Gaps
node dist/cli.js detect-gaps -o ./

# Phase 5 — Refactor plans
node dist/cli.js suggest-refactors -o ./

# Generate all reports
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

### Option C: Via MCP Tools (in AI chat)

Once registered, ask your AI assistant directly:

```
Run ingest_business_docs on ["./docs/requirements.md"] with outputDir "./"
```

```
Run scan_codebase on rootPath "./src" with outputDir "./"
```

```
Run detect_gaps with businessModelPath "./.mcp/cache/business-model.json",
apiModelPath "./.mcp/cache/api-model.json",
codebaseModelPath "./.mcp/cache/codebase-model.json"
```

---

## Step 5 — Read Your Reports

After the pipeline completes, reports are organized into domain subfolders under `./reports/`:

```
reports/
├── README.md                   ← Index with quick links (start here)
├── final-gap-report.md         ← Executive summary + refactoring roadmap
├── alignment-report.md         ← Business ≠ API ≠ Code gaps
├── codebase-report.md          ← Component metrics, hooks, patterns
├── business/
│   ├── business-report.md       ← Entities, flows, rules extracted
│   └── requirements-report.md   ← Requirements by priority
├── apis/
│   ├── api-report.md            ← All endpoints (annotates plain-text sources)
│   └── api-violations.md        ← Rule violations by severity
└── design/
    └── design-report.md         ← Component quality, god-components, patterns
```

**Start with `final-gap-report.md`** — it gives you:
- Overall alignment score (0–100)
- Critical gaps requiring immediate action
- A numbered refactoring roadmap with effort estimates

If you used plain-text API files, check `apis/api-report.md` — it annotates which contracts came from heuristic extraction so you know where to invest in proper OpenAPI specs.

---

## Step 6 — Apply a Refactor (Optional)

Once you have refactor plans, you can preview and apply individual steps:

```bash
# Preview step 1 of PLAN-1 (dry run — no files changed)
node dist/cli.js apply-refactor --plan PLAN-1 --step 1 --dry-run

# Apply it for real
node dist/cli.js apply-refactor --plan PLAN-1 --step 1
```

Or via MCP tool:

```
Run apply_refactor with planId "PLAN-1", stepOrder 1, dryRun true,
refactorPlansPath "./.mcp/cache/refactor-plans.json"
```

---

## Step 7 — Simulate a New Feature

Before writing a single line of code, estimate what a new feature needs:

```bash
node dist/cli.js simulate "Order Returns" \
  -d "Allow customers to request returns and track refund status"
```

**Output:**
```
✔ Simulation complete
  Components: OrderReturnsPage, OrderReturnsList, OrderReturnsForm, OrderReturnsCard
  Hooks: useOrderReturnsList, useOrderReturnsDetail, useOrderReturnsMutations
  API Endpoints: 5
  Effort: 7 files × ~3-5 hours = 28 hours estimated
```

---

## Cache & Re-runs

The system is **incremental**. Intermediate models are cached in `.mcp/cache/`:

```
.mcp/cache/
├── business-model.json
├── api-model.json
├── codebase-model.json
├── alignment-result.json
└── refactor-plans.json
```

If only your codebase changed, re-run only phase 3 onwards:

```bash
node dist/cli.js scan ./src -o ./
node dist/cli.js detect-gaps -o ./
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

---

## Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| `Cannot find module` | Missing build | Run `npm run build` |
| `No business documents found` | Wrong path | Check glob pattern; use absolute path |
| `Failed to parse API contract` | Invalid YAML/JSON | Validate with [swagger.io editor](https://editor.swagger.io) |
| `0 endpoints` from plain-text file | No recognizable patterns | Write endpoints as `GET /api/path` — see [pipeline-overview.md § Plain-Text Parser](./pipeline-overview.md) |
| Scan returns 0 components | Wrong rootPath | Point to `src/` not project root |
| Reports folder empty | Pipeline incomplete | Run all phases before `generate_reports` |
| MCP server not found | Config not saved | Restart AI tool after editing MCP config |

---

## Next Steps

- → [Pipeline Overview](./pipeline-overview.md) — understand what each engine does
- → [MCP Tools Reference](./tools-reference.md) — all tool inputs/outputs
- → [Rules Engine](./rules-engine.md) — full list of validation rules
- → [Extending the System](./extending.md) — add your own rules
