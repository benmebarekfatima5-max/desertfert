# 03 — API Structure

Base: `/api/v1`. JSON in/out. The Next.js UI calls services directly for page
data, but every capability below is also exposed as a tested REST contract
(server deployment, future mobile clients, API documentation).

## 1. Conventions

- **Auth:** session cookie (httpOnly, SameSite=Lax); all routes except
  `POST /auth/register` and `POST /auth/login` require auth.
- **Authorization:** ownership checked on every resource
  (`resource.farm.ownerId === user.id`, or `ADMIN` for reference/fertilizer
  verification endpoints). Cross-user access returns `404` (no existence leak).
- **Errors:** `{ error: { code, messageKey, details? } }` with localized
  `messageKey` (doc 10); HTTP 400 validation, 401 unauthenticated,
  403 role, 404 not found, 409 conflict (e.g. editing a confirmed analysis),
  422 business-rule violation (e.g. generating a product dose without a
  verified fertilizer).
- **Validation:** zod schemas shared between forms and API; numeric ranges
  and unit allow-lists enforced server-side (docs 05, 08).
- **Pagination:** `?page&limit` (default 20, max 100) →
  `{ data, meta: { page, limit, total } }`.
- **Filtering/sorting:** whitelisted fields only (e.g. analyses by `plotId`,
  `?from&to`, sort `-sampledAt`).
- **Idempotency:** plan generation accepts an `Idempotency-Key` header so a
  double-click cannot create duplicate plans.

## 2. Endpoints

### Auth & user
```
POST   /auth/register            POST /auth/login
POST   /auth/logout              GET  /auth/me
PATCH  /users/me                 (name, phone, locale, farm profile)
```

### Farms, plots, palms
```
CRUD   /farms                    GET/POST /farms/:id/plots
CRUD   /plots/:id                GET  /plots/:id/palms, POST /plots/:id/palm-groups
CRUD   /palm-groups/:id          CRUD /palms/:id
GET    /cultivars                (read-only for farmers; admin writes)
```

### Laboratory analyses
```
POST   /plots/:id/soil-analyses          GET /plots/:id/soil-analyses
GET    /soil-analyses/:id                POST /soil-analyses/:id/correct (new row, supersedes)
POST   /plots/:id/water-analyses         GET /plots/:id/water-analyses
GET    /plots/:id/analyses/comparison?from=&to=   (history comparison, doc 04)
POST   /analyses/:id/attachments (multipart, validated)  DELETE .../:attachmentId
```

### Fertilizers & scientific data (admin-verified)
```
GET    /fertilizers?verificationStatus=   POST /fertilizers            (ADMIN)
PATCH  /fertilizers/:id                    POST /fertilizers/:id/verify (ADMIN)
POST   /fertilizers/:id/reject             (ADMIN)
CRUD   /admin/references                   (ADMIN write, all read)
CRUD   /admin/nutrient-requirements        (ADMIN)
CRUD   /admin/rules                        (ADMIN)
GET    /references, /nutrient-requirements, /rules  (read, verification-filtered)
```

### Planning & execution
```
POST   /plots/:id/plans            { soilAnalysisId?, waterAnalysisId?,
                                     growthStage?, expectedYield?, options }
                                 → creates snapshot plan via engine (doc 07)
GET    /plans/:id                  (recommendations + explanations + warnings)
GET    /plots/:id/plans            (history)
POST   /plans/:id/confirm          DRAFT → CONFIRMED (farmer confirms)
POST   /plans/:id/operations       record an executed application
GET    /plans/:id/operations
GET    /dashboard/summary          (farmer-scoped aggregates, doc 04)
GET    /reports/plan/:id.pdf?locale=ar|en   (downloadable PDF report)
```

## 3. OpenAPI

Generated/hand-maintained OpenAPI 3 spec at `/api/openapi.json`, published in
Phase 3 with the implementation. The spec in this document is the contract of
record for Phase 3; no route ships without a matching schema + tests.

## 4. AI assistant (Phase 5 — placeholder contract only)

```
POST /assistant/chat   { message, planId?, locale }
→ Assistant may quote/explain stored plan + reference data only.
→ Responses carry: cited plan/reference IDs, plus a disclaimer field.
→ No dose computation, no new numbers beyond stored plan values.
```
Not implemented in Phase 3. Contract fixed now so Phase 5 cannot drift into
diagnosis/dosing territory.
