# Plain-Text API Parser

> **Source**: `src/core/pipeline/plain-text-api.parser.ts`

The `PlainTextApiParser` is the component that enables the system to accept API descriptions written as **natural language, chat logs, Word documents, plain notes, or any informal text** — not just structured OpenAPI files.

This makes the tool accessible from day one, even before your team has written formal API contracts.

---

## When It's Used

The parser is invoked automatically by `ApiAnalysisEngine` whenever it receives a file with one of these extensions:

| Extension | Typical source |
|-----------|---------------|
| `.txt` | Notes, agent output, copied chat |
| `.md` | Markdown docs, README API sections |
| `.doc` | Word documents |
| `.text` | Generic text output |
| `.rst` | reStructuredText documentation |

Files with unknown extensions are content-sniffed: if no YAML/JSON structure is detected, the plain-text parser is used as a fallback.

---

## How It Works

### Step 1 — Line-by-Line Scan

The parser reads the file line by line. For each line, it applies **7 regular expression patterns** against a **context window** of ±3 surrounding lines:

```typescript
// Pattern 1: Standard notation
/\b(GET|POST|PUT|PATCH|DELETE)\s+(\/[\w\-\/{}.:?=&%*]+)/gi
// Matches: GET /api/orders, POST /api/users

// Pattern 2: Bracket notation
/[\[(](GET|POST|PUT|PATCH|DELETE)[\])]\s+(\/[\w\-\/{}.:?=&%*]+)/gi
// Matches: [GET] /api/orders, (POST) /api/users

// Pattern 3: Colon separator
/\b(GET|POST|PUT|PATCH|DELETE)\s*:\s*(\/[\w\-\/{}.:?=&%*]+)/gi
// Matches: GET: /api/orders, POST:/api/users

// Pattern 4: "Endpoint:" prefix
/[Ee]ndpoint\s*:?\s*(GET|POST|...)\s+(\/...)/g
// Matches: Endpoint: GET /api/orders

// Pattern 5: "Route:" prefix with trailing method
/[Rr]oute\s*:?\s*(\/...)\s+\((GET|POST|...)\)/g
// Matches: Route: /api/orders (GET)

// Pattern 6: Markdown table row
/\|\s*(GET|POST|...)\s*\|\s*(\/...)/gi
// Matches: | GET | /api/orders | List orders |

// Pattern 7: Inline text — not explicitly a pattern, covered by fallback
```

### Step 2 — Method Inference Fallback

If no method is found in the pattern match, the parser infers it from context words in the surrounding 3 lines:

| Context keyword | Inferred method |
|----------------|----------------|
| `create`, `add`, `new`, `submit`, `register` | `POST` |
| `update`, `edit`, `modify`, `change` | `PATCH` |
| `delete`, `remove`, `cancel`, `destroy` | `DELETE` |
| `replace`, `put` | `PUT` |
| `{id}` in path, `/\d+$` pattern | `GET` (detail) |
| _(default)_ | `GET` |

### Step 3 — Deduplication

Endpoints are deduplicated by `METHOD:PATH` key. If the same endpoint appears multiple times in the document, only the first occurrence is kept.

### Step 4 — Property Extraction

For each discovered endpoint, the parser extracts additional properties from a ±3 line context window:

#### Auth Detection

Scans for any of: `auth`, `bearer`, `token`, `jwt`, `api-key`, `authorization`, `protected`, `secure`

```
POST /api/orders   ← if this line or nearby lines contain "bearer token"
                      → security: ['bearer']
```

#### Deprecation Detection

Scans for: `deprecated`, `legacy`, `do not use`, `old endpoint`, `replaced by`

#### Schema Extraction

Scans for field declarations in three formats:

```
- fieldName (type)       → properties.fieldName: { type }
- fieldName: type        → properties.fieldName: { type }
"fieldName": value       → properties.fieldName: { type: string }
fieldName?: Type         → properties.fieldName: { type }
```

These become the approximate `requestBody.schema.properties` for mutating endpoints.

#### Summary

Extracts the nearest non-empty line (above or below) that:
- Is between 5 and 200 characters
- Doesn't look like code (no leading `#` or `|`)

#### Tags

Inferred from the second URL segment:
- `/api/orders/{id}` → tag `orders`
- `/api/users` → tag `users`

#### Path Parameters

All `{paramName}` segments in the URL are extracted as `in: 'path', required: true` parameters.

### Step 5 — Output

Each extracted endpoint becomes a full `ApiEndpoint` object identical in shape to those from structured OpenAPI parsing. The description field is annotated with `"Extracted from plain-text source: filename.txt"` so reports can identify the source.

---

## Output Example

**Input** (in `api-notes.txt`):

```
GET /api/orders — List all orders (requires auth token)
POST /api/orders — Create order (bearer token required)

Fields for POST:
- customerId (string)
- lineItems (array)

DELETE /api/orders/{id}   legacy endpoint, deprecated
```

**Extracted model:**

```json
{
  "endpoints": [
    {
      "path": "/api/orders",
      "method": "GET",
      "summary": "List all orders (requires auth token)",
      "security": ["bearer"],
      "parameters": [],
      "responses": [{ "statusCode": "200", "description": "Success (inferred from text)" }]
    },
    {
      "path": "/api/orders",
      "method": "POST",
      "summary": "Create order (bearer token required)",
      "security": ["bearer"],
      "requestBody": {
        "schema": {
          "type": "object",
          "properties": {
            "customerId": { "type": "string" },
            "lineItems": { "type": "array" }
          }
        }
      },
      "responses": [{ "statusCode": "201", "description": "Success (inferred from text)" }]
    },
    {
      "path": "/api/orders/{id}",
      "method": "DELETE",
      "deprecated": true,
      "parameters": [{ "name": "id", "in": "path", "required": true }]
    }
  ]
}
```

---

## Limitations

| Limitation | Impact | Mitigation |
|------------|--------|------------|
| Schemas are approximate | Request/response types may be incomplete | Add field names near each endpoint in your text |
| No response schema extraction | All 2xx responses have no typed schema | Document responses as `{ statusCode: schema }` |
| Context window is ±3 lines | Fields far from endpoint declaration may be missed | Keep field declarations immediately after endpoints |
| No `$ref` resolution | References to shared types not followed | Use OpenAPI for shared schema types |

---

## Best Practices for Plain-Text API Docs

Follow this format for best extraction results:

```
# My API

GET /api/orders                         ← standard format
POST /api/orders   Create a new order   ← inline summary

Fields for POST /api/orders:
- customerId (string) - the customer placing the order
- lineItems (array) - list of products
- paymentMethodId (string)

GET /api/orders/{id}                    ← path param auto-detected
DELETE /api/orders/{id}   auth required ← auth inferred from "auth required"

[DEPRECATED] GET /api/v1/orders         ← deprecated keyword detected
```

---

## Upgrading to OpenAPI

Plain-text is designed as a **starting point**, not a permanent solution. Once the system has identified your API surface and the gaps with your business model, generate a proper OpenAPI spec:

1. Run `ingest_api_contracts` with your plain-text file to get the initial model
2. Read `reports/apis/api-report.md` to see all extracted endpoints
3. Read `reports/apis/api-violations.md` to see what information is missing
4. Use the extracted endpoint list as a scaffold to write your OpenAPI `.yaml`
5. Re-run with the OpenAPI file for full schema accuracy

---

## Source Reference

```
src/core/pipeline/plain-text-api.parser.ts
├── ENDPOINT_PATTERNS[]   7 regex patterns for endpoint detection
├── FIELD_PATTERNS[]      3 regex patterns for schema field extraction
├── detectAuth()          keyword scanner for security inference
├── detectDeprecated()    keyword scanner for deprecation inference
├── extractSummary()      nearest line extractor for descriptions
├── extractSchemaFromContext()  schema builder from field mentions
├── inferMethodFromContext()    fallback method inference
├── inferTags()           URL segment tagger
├── extractPathParams()   {param} extractor
├── extractTitle()        document title from H1 or prefix
└── parsePlainTextApiContract() main exported function
```
