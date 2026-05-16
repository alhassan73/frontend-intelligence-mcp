# Extending the System

This guide covers how to add custom rules, extend analysis engines, and wire up a real LLM.

---

## Adding a Custom Business Rule

Business rules live in `src/core/rules-engine/business.rules.ts` as entries in the `businessRules` object.

### Step 1 — Write the rule function

Each rule is a function `(model: BusinessModel) => RuleViolation[]`.

```typescript
// src/core/rules-engine/business.rules.ts

const businessRules: Record<string, BusinessRuleFn> = {
  // ... existing rules ...

  'BR-007': (model) => {
    const violations: RuleViolation[] = [];

    // Example: Every entity must have at least one requirement
    model.entities.forEach((entity) => {
      const hasRequirement = model.requirements.some((req) =>
        req.relatedEntities.includes(entity.id) ||
        req.description.toLowerCase().includes(entity.name.toLowerCase())
      );

      if (!hasRequirement) {
        violations.push({
          ruleId: 'BR-007',
          severity: 'low',
          message: `Entity "${entity.name}" is not referenced by any requirement`,
          suggestion: `Add a requirement that explicitly mentions or relates to "${entity.name}"`,
          context: entity.source,
        });
      }
    });

    return violations;
  },
};
```

### Step 2 — Rebuild

```bash
npm run build
```

The rule runs automatically on every `ingest_business_docs` call.

---

## Adding a Custom API Rule

API rules live in `src/core/rules-engine/api.rules.ts`.

```typescript
'AR-007': (model) => {
  const violations: ApiViolation[] = [];

  // Example: All GET endpoints must be paginated (have page/limit params)
  model.allEndpoints
    .filter((ep) => ep.method === 'GET' && !ep.path.includes('{'))
    .forEach((ep) => {
      const hasPageParam = ep.parameters.some((p) => p.name === 'page' || p.name === 'limit');
      if (!hasPageParam) {
        violations.push({
          id: nextId('AR-007'),
          endpointId: ep.id,
          type: 'missing-request-schema',
          severity: 'medium',
          message: `GET ${ep.path} is a list endpoint with no pagination parameters`,
          suggestion: 'Add query parameters: page (number), limit (number, max 100)',
        });
      }
    });

  return violations;
},
```

---

## Adding a Custom Codebase Check

Codebase violations are detected in `src/core/pipeline/codebase-analysis.engine.ts` inside `detectViolations()`.

```typescript
private detectViolations(components: ComponentNode[], hooks: HookNode[]): CodebaseViolation[] {
  const violations: CodebaseViolation[] = [];
  let counter = 0;

  // ... existing checks ...

  // Custom check: warn if a hook name doesn't follow naming convention
  hooks.forEach((hook) => {
    if (!hook.name.endsWith('Hook') && !hook.name.startsWith('use')) {
      violations.push({
        id: `CV-${++counter}`,
        type: 'unsafe-any',
        severity: 'low',
        filePath: hook.filePath,
        message: `Hook "${hook.name}" doesn't follow the useXxx naming convention`,
        suggestion: 'Rename to useXxx to comply with React rules of hooks',
      });
    }
  });

  return violations;
}
```

---

## Adding a Custom Alignment Gap Check

Alignment gap detection is in `src/core/pipeline/alignment.engine.ts` inside `analyze()`.

```typescript
analyze(business, api, codebase): AlignmentResult {
  // ... existing checks ...

  // Custom: flag if any business entity name appears in API error messages
  // (example of a semantic consistency check)
  business.entities.forEach((entity) => {
    const usedInApiDescription = api.allEndpoints.some((ep) =>
      (ep.description || '').toLowerCase().includes(entity.name.toLowerCase())
    );
    // ... your logic ...
  });
}
```

---

## Wiring Up a Real LLM

The `ReasoningLayer` in `src/core/llm/reasoning.layer.ts` is currently a stub. Replace it with a real LLM API call:

### With Google Gemini

```typescript
// src/core/llm/reasoning.layer.ts
import { GoogleGenerativeAI } from '@google/generative-ai';

export class ReasoningLayer {
  private client: GoogleGenerativeAI;

  constructor() {
    this.client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
  }

  async analyzeAlignment(input: ReasoningInput): Promise<ReasoningOutput> {
    const model = this.client.getGenerativeModel({ model: 'gemini-1.5-pro' });

    const prompt = PromptTemplates.alignmentAnalysis(
      JSON.stringify(input.businessModel?.summary),
      JSON.stringify(input.apiModel?.allEndpoints.map((e) => `${e.method} ${e.path}`))
    );

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    // Parse the LLM response into ReasoningOutput
    return JSON.parse(text) as ReasoningOutput;
  }
}
```

**Install the SDK:**
```bash
npm install @google/generative-ai
```

**Set the environment variable:**
```bash
set GEMINI_API_KEY=your-key-here
```

### With Anthropic Claude

```typescript
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const message = await anthropic.messages.create({
  model: 'claude-opus-4-5',
  max_tokens: 2048,
  messages: [{ role: 'user', content: prompt }],
});
```

---

## Adding a New MCP Tool

### Step 1 — Create the tool handler

```typescript
// src/tools/my-custom-tool.ts

export interface MyToolInput {
  someParam: string;
}

export async function myCustomTool(input: MyToolInput) {
  // ... implementation ...
  return { success: true, result: '...' };
}
```

### Step 2 — Register in `src/index.ts`

Add to the `TOOLS` array:

```typescript
{
  name: 'my_custom_tool',
  description: 'What this tool does',
  inputSchema: {
    type: 'object',
    properties: {
      someParam: { type: 'string', description: 'A parameter' },
    },
    required: ['someParam'],
  },
},
```

Add to the `switch` statement in `CallToolRequestSchema` handler:

```typescript
case 'my_custom_tool':
  result = await myCustomTool({ someParam: a.someParam as string });
  break;
```

### Step 3 — Register in `src/cli.ts` (optional)

```typescript
program
  .command('my-tool <someParam>')
  .description('What this tool does')
  .action(async (someParam: string) => {
    const spinner = ora('Running...').start();
    const result = await myCustomTool({ someParam });
    spinner.succeed('Done');
    console.log(result);
  });
```

### Step 4 — Rebuild and test

```bash
npm run build
node dist/cli.js my-tool "test-value"
```

---

## Adding a New Report

Report generators are in `src/tools/generate-reports.ts`.

```typescript
// Add a new generator function
function generateCustomReport(model: SomeModel): string {
  return `# Custom Report\n\n## Summary\n\n${model.summary}\n`;
}

// Call it inside generateReports()
export async function generateReports(input: GenerateReportsInput): Promise<void> {
  // ... existing code ...

  const customData = load<SomeModel>('custom-model.json');
  if (customData) {
    fs.writeFileSync(path.join(outputDir, 'custom-report.md'), generateCustomReport(customData));
  }
}
```

---

## Project Structure Summary for Extension

```
src/
├── core/
│   ├── rules-engine/
│   │   ├── business.rules.ts   ← Add new business rules here
│   │   ├── api.rules.ts        ← Add new API rules here
│   │   └── design.rules.ts     ← Add new design rules here
│   │
│   ├── pipeline/
│   │   ├── alignment.engine.ts ← Add new gap checks here
│   │   └── refactor.engine.ts  ← Add new plan types here
│   │
│   └── llm/
│       ├── reasoning.layer.ts  ← Replace stub with real LLM
│       └── prompt.templates.ts ← Add new prompt templates here
│
├── tools/
│   └── (add new tool files here)
│
├── index.ts  ← Register new MCP tools here
└── cli.ts    ← Register new CLI commands here
```
