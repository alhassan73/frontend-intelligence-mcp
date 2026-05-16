# Configuration Reference

All configuration files live in the `config/` directory.

---

## `config/mcp.config.json`

Defines how the MCP server is registered and how it communicates.

```json
{
  "mcpServers": {
    "frontend-intelligence": {
      "command": "node",
      "args": ["./dist/index.js"],
      "description": "Frontend Intelligence MCP"
    }
  }
}
```

This file is used when registering the server in your AI tool's config. Copy the relevant entry to:

- **Antigravity**: `%USERPROFILE%\.gemini\antigravity\mcp_config.json`
- **Claude Desktop**: `%APPDATA%\Claude\claude_desktop_config.json`
- **Cursor**: Project-level `.cursor/mcp.json`

---

## `config/rules.config.json`

Controls which rules are active and their thresholds.

```json
{
  "business": {
    "minEntityDescriptionLength": 10,
    "requireAcceptanceCriteria": true,
    "requireFlowSteps": true,
    "requireCriticalRules": true
  },
  "api": {
    "requireRequestBodySchema": true,
    "requireResponseSchema": true,
    "requireAuthOnMutations": true,
    "requireErrorResponses": true,
    "pathCasingStyle": "kebab-case"
  },
  "design": {
    "allowHardcodedColors": false,
    "allowHardcodedSpacing": false,
    "maxInlineStyles": 0
  },
  "codebase": {
    "maxComponentLines": 300,
    "maxHooksPerComponent": 10,
    "requireTypedProps": true,
    "requireDataFetchingHooks": true
  }
}
```

### Business Rules Config

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `minEntityDescriptionLength` | `number` | `10` | Minimum character length for entity descriptions |
| `requireAcceptanceCriteria` | `boolean` | `true` | Enforce BR-003 (acceptance criteria) |
| `requireFlowSteps` | `boolean` | `true` | Enforce BR-002 (flow steps) |
| `requireCriticalRules` | `boolean` | `true` | Enforce BR-005 (critical rules exist) |

### API Rules Config

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `requireRequestBodySchema` | `boolean` | `true` | Enforce AR-001 |
| `requireResponseSchema` | `boolean` | `true` | Enforce AR-002 |
| `requireAuthOnMutations` | `boolean` | `true` | Enforce AR-005 (critical) |
| `requireErrorResponses` | `boolean` | `true` | Enforce AR-006 |
| `pathCasingStyle` | `"kebab-case" \| "camelCase"` | `"kebab-case"` | Enforce AR-004 |

### Design Rules Config

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `allowHardcodedColors` | `boolean` | `false` | Allow hex/rgb values not in design tokens |
| `allowHardcodedSpacing` | `boolean` | `false` | Allow pixel values outside spacing scale |
| `maxInlineStyles` | `number` | `0` | Max `style={{ }}` attributes per component |

### Codebase Rules Config

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `maxComponentLines` | `number` | `300` | God component threshold |
| `maxHooksPerComponent` | `number` | `10` | Max hooks before violation |
| `requireTypedProps` | `boolean` | `true` | Flag `any`/`unknown` props |
| `requireDataFetchingHooks` | `boolean` | `true` | Flag direct API calls in components |

---

## `config/performance.constraints.json`

Controls scanning performance for large codebases.

```json
{
  "scanning": {
    "maxFilesPerBatch": 50,
    "maxConcurrentParsers": 4,
    "timeoutMs": 30000,
    "skipPatterns": [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "**/*.test.*",
      "**/*.spec.*",
      "**/*.d.ts"
    ]
  },
  "cache": {
    "enabled": true,
    "ttlMinutes": 60,
    "location": "./.mcp/cache"
  },
  "reporting": {
    "maxGapsPerReport": 100,
    "includeCodeExamples": true,
    "severityThreshold": "low"
  }
}
```

### Scanning Config

| Key | Default | Description |
|-----|---------|-------------|
| `maxFilesPerBatch` | `50` | Files processed per AST batch |
| `maxConcurrentParsers` | `4` | Parallel ts-morph parsers |
| `timeoutMs` | `30000` | Per-file parse timeout |
| `skipPatterns` | (see above) | Glob patterns to exclude from scan |

**For large codebases (500+ files)**, tune:

```json
{
  "scanning": {
    "maxFilesPerBatch": 100,
    "maxConcurrentParsers": 8,
    "timeoutMs": 60000
  }
}
```

### Cache Config

| Key | Default | Description |
|-----|---------|-------------|
| `enabled` | `true` | Enable/disable model caching |
| `ttlMinutes` | `60` | Minutes before cached files are considered stale |
| `location` | `./.mcp/cache` | Cache directory relative to project root |

### Reporting Config

| Key | Default | Description |
|-----|---------|-------------|
| `maxGapsPerReport` | `100` | Truncate gap list in reports beyond this count |
| `includeCodeExamples` | `true` | Include code snippets in refactor plans |
| `severityThreshold` | `"low"` | Minimum severity to include in reports (`low`/`medium`/`high`/`critical`) |

Setting `severityThreshold` to `"high"` will hide low and medium violations from reports — useful for executive summaries.
