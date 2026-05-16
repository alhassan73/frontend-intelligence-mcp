# First End-to-End Demo

This walkthrough runs the **complete pipeline against the bundled sample files** so you can see real output without needing to provide your own project.

---

## What We'll Analyze

| Input | File |
|-------|------|
| Business requirements | `docs/examples/sample-business-requirements.md` |
| API contract | `docs/examples/sample-openapi.yaml` |
| Codebase | _(we'll skip this for the demo — no sample codebase included)_ |

---

## Run the Demo

### Windows PowerShell

```powershell
cd d:\MCPS\FE-Intelligant-MCP

# Phase 1: Ingest business requirements
node dist/cli.js ingest-business docs/examples/sample-business-requirements.md -o ./

# Phase 2: Ingest API contract
node dist/cli.js ingest-api docs/examples/sample-openapi.yaml -o ./

# Phase 4: Detect gaps (business ↔ API only, no codebase)
node dist/cli.js detect-gaps -o ./

# Phase 5: Suggest refactors
node dist/cli.js suggest-refactors -o ./

# Generate reports
node dist/cli.js reports --cache ./.mcp/cache --output ./reports
```

### One-liner (all phases)

```powershell
node dist/cli.js run-all `
  --business docs/examples/sample-business-requirements.md `
  --api docs/examples/sample-openapi.yaml `
  --output ./
```

---

## Expected Output

After running, you should see:

```
🚀 Frontend Intelligence — Full Pipeline

✔ Phase 1: Business Analysis ✅
✔ Phase 2: API Analysis ✅
✔ Phase 4: Gap Detection ✅
✔ Phase 5: Refactor Planning ✅
✔ Reports generated at ./reports ✅

✅ Full pipeline complete!
```

---

## Read the Results

```powershell
# Open the executive summary
code reports/final-gap-report.md

# Or open all reports
code reports/
```

---

## Point at Your Real Project

Once you've verified the demo works, swap in your own files:

```powershell
node dist/cli.js run-all `
  --business "C:/your-project/docs/**/*.md" `
  --api "C:/your-project/api/openapi.yaml" `
  --codebase "C:/your-project/src" `
  --output ./
```

---

## Verify Cache Files Were Created

```powershell
ls .mcp/cache/
```

You should see:
```
business-model.json
api-model.json
alignment-result.json
refactor-plans.json
```

(No `codebase-model.json` since we didn't scan a codebase in this demo.)
