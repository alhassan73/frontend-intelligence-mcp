# Rules Engine Reference

The system ships with three rule engines that run automatically during their respective phases. This document lists every rule, what it checks, and how to fix violations.

---

## Business Rules Engine

Runs during **Phase 1** (`ingest_business_docs`).

Validates that the extracted business model is complete and unambiguous enough for downstream phases to rely on.

---

### BR-001 — Entity Descriptions Required

| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **When** | An entity has no description, or description is < 10 characters |

**Bad:**
```markdown
**Order**:
```

**Good:**
```markdown
**Order**: Represents a customer purchase containing line items, status, and payment details.
```

**Fix**: Add a meaningful description for every entity. The system needs descriptions to perform business ↔ API alignment.

---

### BR-002 — Flows Must Have Steps

| Property | Value |
|----------|-------|
| **Severity** | High |
| **When** | A business flow is extracted but has zero steps |

**Bad:**
```markdown
## Order Flow
```

**Good:**
```markdown
## Order Placement Flow

1. Customer reviews cart
2. Customer selects shipping address
3. System validates inventory
4. Customer confirms payment
5. System creates order
```

**Fix**: Under any section containing "flow", add numbered steps. The extractor looks for `^\d+\. ` patterns.

---

### BR-003 — Requirements Need Acceptance Criteria

| Property | Value |
|----------|-------|
| **Severity** | High |
| **When** | A must-have requirement has no acceptance criteria |

**Bad:**
```markdown
- [ ] Customers can create orders
```

**Good:**
```markdown
- [ ] Customers can create orders
  - Given: customer has items in cart
  - When: customer clicks "Place Order"
  - Then: order is created with status "pending" and confirmation email sent
```

**Fix**: Add sub-bullets with Given/When/Then or explicit conditions after each checklist item.

---

### BR-004 — Rules Must Link to Entities

| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **When** | A business rule references no known entity |

**Fix**: In your documents, mention entity names in rule descriptions so the extractor can link them:

```markdown
Rule: An **Order** cannot be cancelled after it has entered the "shipped" status
```

---

### BR-005 — At Least One Critical Rule Required

| Property | Value |
|----------|-------|
| **Severity** | Low |
| **When** | The entire model has zero rules marked as `critical` severity |

This usually means the business analysis is incomplete. Review your docs and explicitly mark critical constraints.

---

### BR-006 — Flow Entity References Must Be Valid

| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **When** | A flow references an entity ID that doesn't exist in the model |

**Fix**: Ensure entity names used in flow steps are consistent with entity definitions. Watch for typos or plural/singular mismatches.

---

## API Rules Engine

Runs during **Phase 2** (`ingest_api_contracts`).

---

### AR-001 — POST/PUT/PATCH Must Have Request Body Schema

| Property | Value |
|----------|-------|
| **Severity** | High |
| **When** | A mutating endpoint has no `requestBody` defined |

**Bad:**
```yaml
/api/orders:
  post:
    summary: Create order
    responses:
      '201':
        description: Created
```

**Good:**
```yaml
/api/orders:
  post:
    summary: Create order
    requestBody:
      required: true
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/CreateOrderDto'
    responses:
      '201':
        description: Created
```

**Why it matters**: Without a request schema, the frontend team doesn't know what fields to send. This is a contract gap.

---

### AR-002 — Success Responses Must Have Schemas

| Property | Value |
|----------|-------|
| **Severity** | Medium |
| **When** | A 2xx response has no content schema |

**Bad:**
```yaml
responses:
  '200':
    description: OK
```

**Good:**
```yaml
responses:
  '200':
    description: OK
    content:
      application/json:
        schema:
          $ref: '#/components/schemas/Order'
```

---

### AR-003 — Deprecated Endpoints Flagged

| Property | Value |
|----------|-------|
| **Severity** | High |
| **When** | An endpoint has `deprecated: true` |

**Action**: Find all frontend usages of this endpoint (check alignment report) and migrate to the replacement before the endpoint is removed.

---

### AR-004 — Path Segments Must Be Kebab-Case

| Property | Value |
|----------|-------|
| **Severity** | Low |
| **When** | A URL path segment contains uppercase letters |

**Bad**: `/api/userProfile/{id}`  
**Good**: `/api/user-profile/{id}`

---

### AR-005 — Mutating Endpoints Must Have Auth ⚠️ Critical

| Property | Value |
|----------|-------|
| **Severity** | **Critical** |
| **When** | A POST/PUT/PATCH/DELETE endpoint has no `security` definition |

**Bad:**
```yaml
/api/orders/{id}:
  delete:
    summary: Delete order
    responses:
      '204':
        description: No Content
```

**Good:**
```yaml
/api/orders/{id}:
  delete:
    summary: Delete order
    security:
      - bearerAuth: []
    responses:
      '204':
        description: No Content
      '401':
        description: Unauthorized
```

**Why Critical**: Unauthenticated mutating endpoints are a security vulnerability. This is flagged as critical and will prevent the alignment score from reaching 100.

---

### AR-006 — Error Responses Must Be Documented

| Property | Value |
|----------|-------|
| **Severity** | Low |
| **When** | An endpoint has no 4xx or 5xx response documented |

**Best practice**: At minimum document `400 Bad Request` and `500 Internal Server Error` for every endpoint.

---

## Design Rules Engine

Runs when design system tokens are provided (extensible — see [Extending the System](./extending.md)).

### DR-001 — No Hardcoded Colors

Detects hex values or rgb() not matching any design token.

**Bad**: `color: #2563eb`  
**Good**: `color: var(--color-primary-600)`

### DR-002 — No Hardcoded Spacing

Detects pixel values outside the spacing scale.

**Bad**: `margin: 13px`  
**Good**: `margin: var(--spacing-3)`

### DR-003 — No Inline Styles

Detects `style={{ }}` attributes in JSX.

---

## Codebase Violation Types

These are detected by the codebase scanner (Phase 3):

| Type | Description | Severity |
|------|-------------|---------|
| `god-component` | Component > 300 lines | High |
| `god-component` | Component uses > 10 hooks | Medium |
| `api-call-in-render` | Direct API call not via hook | Medium |
| `untyped-prop` | Prop typed as `any` or `unknown` | Medium |
| `missing-error-boundary` | Async component with no error boundary | High |
| `prop-drilling` | Prop passed through 3+ component levels | Medium |
| `missing-loading-state` | Data fetch with no loading indicator | Low |
| `duplicate-logic` | Same logic block in 3+ files | Medium |

---

## Disabling Specific Rules

Edit `config/rules.config.json`:

```json
{
  "business": {
    "requireAcceptanceCriteria": false
  },
  "api": {
    "requireAuthOnMutations": true,
    "requireErrorResponses": false
  },
  "codebase": {
    "maxComponentLines": 500
  }
}
```

| Config Key | Default | Effect |
|------------|---------|--------|
| `business.minEntityDescriptionLength` | `10` | Minimum chars for entity description |
| `business.requireAcceptanceCriteria` | `true` | Toggle BR-003 |
| `business.requireFlowSteps` | `true` | Toggle BR-002 |
| `api.requireRequestBodySchema` | `true` | Toggle AR-001 |
| `api.requireAuthOnMutations` | `true` | Toggle AR-005 |
| `api.requireErrorResponses` | `true` | Toggle AR-006 |
| `codebase.maxComponentLines` | `300` | God component threshold |
| `codebase.maxHooksPerComponent` | `10` | Max hooks before violation |
