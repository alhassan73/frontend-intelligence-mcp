# Frontend Intelligence MCP System

> **Engineering Governance System for Frontend Architecture Validation**

A TypeScript-based Model Context Protocol (MCP) server that performs lifecycle intelligence analysis across business requirements, API contracts, and frontend codebases.

---

## 📖 Documentation

**Full documentation is in the [`docs/`](./docs/index.md) folder:**

| Guide | Description |
|-------|-------------|
| **[Getting Started](./docs/getting-started.md)** | Install, register, and run your first end-to-end analysis |
| [Pipeline Overview](./docs/pipeline-overview.md) | How the 5-phase analysis pipeline works |
| [MCP Tools Reference](./docs/tools-reference.md) | All 8 tools — inputs, outputs, examples |
| [CLI Reference](./docs/cli-reference.md) | All CLI commands with flags and real examples |
| [Rules Engine](./docs/rules-engine.md) | Business, API, and Design rule catalogue |
| [Configuration](./docs/configuration.md) | Config files and all available settings |
| [Reports Guide](./docs/reports-guide.md) | Understanding the generated reports |
| [Extending the System](./docs/extending.md) | Add custom rules, tools, and LLM integration |

> **First time?** → Start with **[docs/getting-started.md](./docs/getting-started.md)**

---

## Quick Start

```bash
npm install && npm run build

# Run the full pipeline against the bundled demo files
node dist/cli.js run-all \
  --business docs/examples/sample-business-requirements.md \
  --api docs/examples/sample-openapi.yaml \
  --output ./
```

See [docs/examples/first-run-demo.md](./docs/examples/first-run-demo.md) for the full walkthrough.

---

## Architecture Overview

```
frontend-intelligence-mcp/
├── src/
│   ├── core/
│   │   ├── pipeline/          # 5 analysis engines
│   │   ├── models/            # 4 domain models (Business, API, Codebase, Design)
│   │   ├── graph/             # Dependency & Feature graphs
│   │   ├── ast/               # ts-morph AST parser & analyzer
│   │   ├── rules-engine/      # Business, API, Design rule validators
│   │   └── llm/               # Reasoning layer & prompt templates
│   ├── tools/                 # 8 MCP tool handlers
│   ├── cli.ts                 # Commander CLI
│   └── index.ts               # MCP server entry point
├── docs/                      # 📖 Full documentation
│   ├── getting-started.md
│   ├── pipeline-overview.md
│   ├── tools-reference.md
│   ├── cli-reference.md
│   ├── rules-engine.md
│   ├── configuration.md
│   ├── reports-guide.md
│   ├── extending.md
│   └── examples/              # Sample input files for demo
│       ├── sample-business-requirements.md
│       ├── sample-openapi.yaml
│       └── first-run-demo.md
├── config/                    # mcp.config, rules.config, performance.constraints
└── reports/                   # Generated markdown output (organized by domain)
    ├── business/              # business-report.md, requirements-report.md
    ├── apis/                  # api-report.md, api-violations.md
    ├── design/                # design-report.md
    ├── alignment-report.md
    └── final-gap-report.md
```

---

## Pipeline Phases

| # | Phase | Engine | Output |
|---|-------|--------|--------|
| 1 | Business Analysis | `business-analysis.engine.ts` | Entity/Flow/Rule/Requirement model |
| 2 | API Analysis | `api-analysis.engine.ts` | Endpoint/Schema model + violations |
| 3 | Codebase Scan | `codebase-analysis.engine.ts` | Component/Hook/Duplicate graph |
| 4 | Alignment | `alignment.engine.ts` | Cross-model gap analysis |
| 5 | Refactor Planning | `refactor.engine.ts` | Prioritized migration plans |

---

## MCP Tools

| Tool | Description |
|------|-------------|
| `ingest_business_docs` | Extract entities, flows, rules from markdown |
| `ingest_api_contracts` | Parse OpenAPI/JSON **or plain-text (.txt/.md/.doc)** contracts |
| `scan_codebase` | AST scan of Next.js/React codebase |
| `detect_gaps` | Cross-validate all 3 models |
| `suggest_refactors` | Generate step-by-step plans |
| `apply_refactor` | Execute a plan step (with dry-run) |
| `generate_reports` | Write reports into `business/`, `apis/`, `design/` subfolders |
| `simulate_feature` | Estimate cost of a new feature |

> **Supported API contract formats:** `.yaml` / `.yml` / `.json` (OpenAPI) and `.txt` / `.md` / `.doc` / `.text` (plain-text prose)

---

## Setup

```bash
npm install
npm run build
```

### Run as MCP Server (stdio)
```bash
node dist/index.js
```

### Register in AI Tool

```json
{
  "mcpServers": {
    "frontend-intelligence": {
      "command": "node",
      "args": ["D:/MCPS/FE-Intelligant-MCP/dist/index.js"]
    }
  }
}
```

> Config file locations: Antigravity `%USERPROFILE%\.gemini\antigravity\mcp_config.json` · Claude Desktop `%APPDATA%\Claude\claude_desktop_config.json`

---

## Output Reports

Reports are organized into subfolders under `./reports/`:

```
reports/
├── README.md                       ← Index with quick links
├── final-gap-report.md             ← Executive summary (start here)
├── alignment-report.md             ← Business↔API↔Codebase gaps
├── codebase-report.md              ← Full component/hook statistics
│
├── business/
│   ├── business-report.md          ← Entities, flows, rules
│   └── requirements-report.md      ← Requirements by priority
│
├── apis/
│   ├── api-report.md               ← Endpoints, schemas, contracts
│   └── api-violations.md           ← Rule violations with severity
│
└── design/
    └── design-report.md            ← Component quality, god-components, patterns
```

---

## Technologies

- **TypeScript 5.4** — Strict mode throughout
- **ts-morph** — AST parsing for React/Next.js codebases
- **@modelcontextprotocol/sdk** — MCP server implementation
- **Commander** — CLI framework
- **fast-glob** — File discovery
- **gray-matter** — Markdown frontmatter parsing
- **yaml** — OpenAPI YAML parsing
- **chalk + ora** — Beautiful CLI output

---

> 📖 **[Open Full Documentation →](./docs/index.md)**
