# Frontend Intelligence MCP — Documentation

> Engineering Governance System for Frontend Architecture Validation

---

## Documentation Index

| Guide | Description |
|-------|-------------|
| [Getting Started](./getting-started.md) | Install, build, register, and run your first end-to-end analysis |
| [Pipeline Overview](./pipeline-overview.md) | How the 5-phase analysis pipeline works |
| [MCP Tools Reference](./tools-reference.md) | All 8 tools — inputs, outputs, examples |
| [CLI Reference](./cli-reference.md) | All CLI commands with flags and real examples |
| [Rules Engine](./rules-engine.md) | Business, API, and Design rule catalogue |
| [Configuration](./configuration.md) | `mcp.config.json`, `rules.config.json`, performance settings |
| [Reports Guide](./reports-guide.md) | Understanding generated markdown reports |
| [Plain-Text API Parser](./plain-text-api-parser.md) | How `.txt`/`.md`/`.doc` API descriptions are parsed — patterns, inference, limitations |
| [Extending the System](./extending.md) | Adding custom rules, engines, and LLM integration |

---

## Quick Start (30 seconds)

```bash
# 1. Build the server
cd d:/MCPS/FE-Intelligant-MCP
npm install && npm run build

# 2. Run the full pipeline against your project
#    API contracts accept .yaml/.json (OpenAPI) OR .txt/.md/.doc (plain text)
node dist/cli.js run-all \
  --business ./your-docs/*.md \
  --api ./your-api/openapi.yaml \
  --codebase ./your-src

# 3. Open the reports
ls reports/                  # reports/business/  reports/apis/  reports/design/
```

---

## What This System Does

The Frontend Intelligence MCP is **not** a chatbot or simple code assistant.

It is a **lifecycle governance engine** that validates your frontend architecture at every stage:

```
Business Requirements
        ↓  ingest_business_docs
   Business Model
        ↓  (cross-validate)
   API Contracts
        ↓  ingest_api_contracts
     API Model
        ↓  (cross-validate)
  Next.js Codebase
        ↓  scan_codebase
  Codebase Model
        ↓  detect_gaps
   Gap Analysis
        ↓  suggest_refactors
  Migration Plans
        ↓  generate_reports
  Markdown Reports
```

Each phase builds on the previous one and stores its output in `.mcp/cache/` so you can re-run individual stages without re-processing everything.
