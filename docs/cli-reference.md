# CLI Reference

Full reference for the `fe-intel` CLI (runs via `node dist/cli.js`).

---

## Global Usage

```bash
node dist/cli.js [command] [options]
```

For development with live TypeScript:

```bash
npx ts-node src/cli.ts [command] [options]
```

---

## Commands

### `run-all` — Full Pipeline

Runs all 5 phases end-to-end in a single command.

```bash
node dist/cli.js run-all [options]
```

| Flag | Description | Example |
|------|-------------|---------|
| `--business <paths...>` | Business document paths | `--business ./docs/*.md` |
| `--api <paths...>` | API contract paths | `--api ./api/openapi.yaml` |
| `--codebase <path>` | Codebase root directory | `--codebase ./src` |
| `-o, --output <dir>` | Output directory (default: `./`) | `-o ./analysis` |

**Example:**

```bash
node dist/cli.js run-all \
  --business ./docs/requirements.md ./docs/flows.md \
  --api ./api/openapi.yaml ./api/admin.yaml \
  --codebase ./src \
  --output ./analysis
```

**What it does:**
1. Runs `ingest-business` on `--business` paths
2. Runs `ingest-api` on `--api` paths
3. Runs `scan` on `--codebase`
4. Runs `detect-gaps`
5. Runs `suggest-refactors`
6. Runs `reports` → writes to `<output>/reports/`

---

### `ingest-business` — Business Document Ingestion

```bash
node dist/cli.js ingest-business <paths...> [options]
```

| Argument/Flag | Description |
|---------------|-------------|
| `<paths...>` | One or more markdown file paths or glob patterns |
| `-o, --output <dir>` | Cache output directory (default: `./.mcp/cache`) |

**Examples:**

```bash
# Single file
node dist/cli.js ingest-business ./docs/requirements.md

# Multiple files
node dist/cli.js ingest-business ./docs/requirements.md ./docs/flows.md

# Glob pattern
node dist/cli.js ingest-business "./docs/**/*.md" -o ./output
```

**Sample output:**
```
✔ Business analysis complete

📊 Stats:
  entities: 5
  flows: 3
  rules: 8
  requirements: 12
  filesProcessed: 2
```

---

### `ingest-api` — API Contract Ingestion

```bash
node dist/cli.js ingest-api <paths...> [options]
```

| Argument/Flag | Description |
|---------------|-------------|
| `<paths...>` | OpenAPI YAML/JSON files or globs |
| `-o, --output <dir>` | Cache output directory |

**Examples:**

```bash
node dist/cli.js ingest-api ./api/openapi.yaml
node dist/cli.js ingest-api ./api/*.yaml ./api/*.json -o ./output
```

**Sample output:**
```
✔ API contract analysis complete

  Endpoints: 24
  Violations: 3
  [CRITICAL] missing-auth: DELETE /api/orders/{id} is a mutating endpoint with no security scheme
  [HIGH] missing-request-schema: POST /api/products has no request body schema
  [LOW] undocumented-error: GET /api/customers has no documented error responses
```

---

### `scan` — Codebase AST Scan

```bash
node dist/cli.js scan <rootPath> [options]
```

| Argument/Flag | Description |
|---------------|-------------|
| `<rootPath>` | Root directory of your Next.js/React project |
| `-t, --tsconfig <path>` | Path to `tsconfig.json` for better accuracy |
| `-o, --output <dir>` | Cache output directory |

**Examples:**

```bash
node dist/cli.js scan ./src
node dist/cli.js scan ./src --tsconfig ./tsconfig.json -o ./output
```

**Sample output:**
```
✔ Codebase scan complete

  Components: 47
  Hooks: 18
  API Calls: 31
  Violations: 6
  ℹ Framework detected: next.js
  ℹ 12 Server Components, 35 Client Components
  ℹ Average component complexity: 8.3
  ℹ 4 duplicate patterns detected — refactoring recommended
```

---

### `detect-gaps` — Alignment Gap Detection

```bash
node dist/cli.js detect-gaps [options]
```

| Flag | Description |
|------|-------------|
| `--business <path>` | Path to `business-model.json` (default: auto from cache) |
| `--api <path>` | Path to `api-model.json` (default: auto from cache) |
| `--codebase <path>` | Path to `codebase-model.json` (default: auto from cache) |
| `-o, --output <dir>` | Cache output directory |

**Examples:**

```bash
# Uses cached files automatically
node dist/cli.js detect-gaps -o ./output

# Specify paths manually
node dist/cli.js detect-gaps \
  --business ./custom/business-model.json \
  --api ./custom/api-model.json \
  --codebase ./custom/codebase-model.json
```

**Sample output:**
```
✔ Gap analysis complete

  Alignment Score: 67/100
  Total Gaps: 9
  🔴 Critical: 1
```

---

### `suggest-refactors` — Refactor Plan Generation

```bash
node dist/cli.js suggest-refactors [options]
```

| Flag | Description |
|------|-------------|
| `-o, --output <dir>` | Cache directory containing model files |

**Example:**

```bash
node dist/cli.js suggest-refactors -o ./output
```

**Sample output:**
```
✔ Refactor plans generated

  Plans: 3
  Total Steps: 14
  [CRITICAL] Define Missing API Endpoints (3 steps)
  [HIGH] God Component Decomposition (8 steps)
  [MEDIUM] Deduplicate API Calls via Shared Hooks (4 steps)
```

---

### `reports` — Generate Markdown Reports

```bash
node dist/cli.js reports [options]
```

| Flag | Description |
|------|-------------|
| `--cache <dir>` | Directory containing cached JSON models (default: `./.mcp/cache`) |
| `-o, --output <dir>` | Where to write reports (default: `./reports`) |

**Example:**

```bash
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

**Sample output:**
```
✔ Reports written to ./reports
  📄 ./reports/business-report.md
  📄 ./reports/api-report.md
  📄 ./reports/codebase-report.md
  📄 ./reports/alignment-report.md
  📄 ./reports/final-gap-report.md
```

---

### `simulate` — Feature Simulation

```bash
node dist/cli.js simulate <featureName> [options]
```

| Argument/Flag | Description |
|---------------|-------------|
| `<featureName>` | Name of the feature (wrap in quotes if multi-word) |
| `-d, --description <text>` | Feature description |

**Examples:**

```bash
node dist/cli.js simulate "Order Returns"
node dist/cli.js simulate "User Notifications" -d "Push and email notification preferences"
```

**Sample output:**
```
✔ Simulation complete
  Components: UserNotificationsPage, UserNotificationsList, UserNotificationsForm, UserNotificationsCard
  Hooks: useUserNotificationsList, useUserNotificationsDetail, useUserNotificationsMutations
  API Endpoints: 5
  Effort: 7 files × ~3-5 hours = 28 hours estimated
```

---

## Common Workflows

### Workflow 1: Analyze existing project

```bash
# Step 1: Ingest all available inputs
node dist/cli.js ingest-business "./docs/**/*.md" -o ./
node dist/cli.js ingest-api "./api/**/*.yaml" -o ./
node dist/cli.js scan ./src --tsconfig ./tsconfig.json -o ./

# Step 2: Cross-validate
node dist/cli.js detect-gaps -o ./
node dist/cli.js suggest-refactors -o ./

# Step 3: Generate reports
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

### Workflow 2: After adding new features

```bash
# Re-scan only the codebase (business and API haven't changed)
node dist/cli.js scan ./src -o ./
node dist/cli.js detect-gaps -o ./
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

### Workflow 3: Planning a sprint

```bash
# Simulate each feature before estimation
node dist/cli.js simulate "Feature A" -d "Description"
node dist/cli.js simulate "Feature B" -d "Description"
node dist/cli.js simulate "Feature C" -d "Description"
```

### Workflow 4: Safe incremental refactoring

```bash
# Get the plans
node dist/cli.js suggest-refactors -o ./

# Preview each step before applying
node dist/cli.js apply-refactor --plan PLAN-1 --step 1 --dry-run

# Apply when satisfied
node dist/cli.js apply-refactor --plan PLAN-1 --step 1

# Test, commit, then move to step 2
npm test && git add . && git commit -m "refactor: PLAN-1 step 1"
node dist/cli.js apply-refactor --plan PLAN-1 --step 2 --dry-run
```

---

## Exit Codes

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | Command failed (error details printed to stderr) |
