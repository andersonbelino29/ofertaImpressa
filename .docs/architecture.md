# Architecture

Platform packages, APIs, auth, docs and observability of **OfertaHub**. Business rules live
in bounded-context packages: see [contexts.md](contexts.md). Tests: [testing.md](testing.md).

## Repository layout

The whole project at a glance. Details of each part are in the sections below and in
[contexts.md](contexts.md) (business areas) and [area-contracts.md](area-contracts.md)
(what one area offers to another).

```
offer-hub/
├── .docs/                         standards: README · architecture · contexts · area-contracts · testing · standards
│                                  + mvp-domain-spec · mvp-screens-spec (the MVP this product was rebuilt from)
├── .agents/skills/                skills (source); .claude/skills points here
├── .cursor/rules/                 feature-layout.mdc · data-table.mdc
├── .husky/                        pre-commit (Biome) · pre-push (bun run verify)
├── .infra/                        OTel collector + Grafana dashboards/alerts
│   └── homolog/                   compose + envs de homologação (Dokploy) — ver README
├── tooling/                       coverage-gate.ts · require-tests.ts (+ tests)
├── docker-compose.yml             postgres · redis · otel (Grafana: Tempo, Loki, Prometheus) · apps
├── turbo.json · biome.json · bunfig.toml · package.json (scripts: dev, verify, test, infra:up, db:*)
│
├── apps/                          PROCESSES — only wiring, thin routes, screens. No business rules.
│   ├── api-auth/                  Better Auth + /v1/me, members, organization API keys + docs (:3002)
│   ├── api-platform/              business API (/v1/*) + Totem station API (/v1/station/*) (:3000)
│   │   └── src/
│   │       ├── create-platform-api.ts · platform-api-config.ts · services.ts (composition root) · index.ts
│   │       ├── modules/           one folder per area: store-network · geo · files · kiosks · promotions ·
│   │       │                      crm · communication · analytics · billing · integrations
│   │       └── testing/           platform-fixture.ts (whole app) · area-fixture.ts (one area)
│   ├── platform/                  Next.js panel (:3001) + simulação / preview do Totem (/totem, /kiosk)
│   │   ├── messages/              pt-BR · en · es (shared namespaces + one file per area)
│   │   └── src/
│   │       ├── app/[locale]/      (guest) login/register/… · (auth) panel · (station) /totem /kiosk (preview)
│   │       ├── config/navigation.ts   menu: single source (sidebar, breadcrumb, ⌘K)
│   │       ├── lib/api/           createApiClient · ApiError · useApiErrorToast (traceparent, x-request-id)
│   │       └── features/          dashboard · promotions · kiosks · customers (contacts, lists, campaigns) ·
│   │                              stores (stores, companies) · analytics · billing · settings · admin · auth · shell
│   ├── totem/                     Next.js (static export) + Capacitor Android — equipamento (:5173)
│   │   └── src/app/               /totem · /kiosk; UI em @offer-hub/ui + jornada em @offer-hub/kiosk-station
│   ├── worker/                    jobs (Sysmo sync, …) — sem HTTP
│   └── docs/                      documentation site (Fumadocs)
│
└── packages/
    │  PLATFORM (turbo tag `shared`) — no business rules
    ├── config/                    shared tsconfig
    ├── kernel/                    DomainError · parse · CNPJ/CEP/UF · phone (WhatsApp) · local dates (Brasília) · cursor · Clock · EventPublisher (+ /testing)
    ├── telemetry/                 OTel bootstrap · request span/wide event · trackOperation · auditEvents · evlog drains
    ├── db/                        createDb · keyset() · createTestDb (PGlite) · migrations · ALL tables, one folder per area:
    │   └── src/schema/            auth · store-network · kiosks · promotions · crm · communication · analytics · billing
    ├── redis/                     createRedis · secondary storage · pingRedis
    ├── http/                      createApi · envelopes · pagination · sort/filter · CSV · toProblem · health
    ├── auth/                      Better Auth · tenant (organization) · access/ (roles, permissions) · macro · account routes · createTestAuth
    ├── openapi/                   createApiDocs
    ├── geo/                       CEP (ViaCEP) · CNPJ (BrasilAPI) (+ /testing)
    ├── ai/                        TextModel port · Gemini adapter · "not configured" model · FakeTextModel
    ├── storage/                   FileStorage port · local disk · memory · assertImage (logos)
    ├── ui/                        shadcn components · DataTable · FacetedFilter · RowActions · ConfirmDialog · EmptyState · ErrorState · Chart
    ├── kiosk-station/             UI + cliente HTTP da estação (ativação, jornada, print stub) — usado por apps/totem e preview no platform
    │
    │  BUSINESS AREAS (turbo tag `context`) — one subject end to end
    ├── store-network/             companies (Empresas) · stores (Lojas, horários, identidade visual)
    ├── kiosks/                    kiosks (Totens, licença) · layouts · stations (pareamento) · journeys (impressões)
    ├── promotions/                promotions (+ itens, vigência, réplicas) · imports (planilha, PDF ERP) · normalization · receipt
    ├── crm/                       contacts · lists · imports
    ├── communication/             welcome · campaigns (MessageCampaign) · conversations · copywriting (IA)
    ├── analytics/                 store-flow (cupons fiscais) · dashboard (motor de indicadores) · performance
    └── billing/                   subscriptions (teste grátis, situação da conta)
```

Every business area has the same inside:

```
packages/<area>/
├── package.json        exports "." (core) · "./module" · "./infra" · "./testing"
├── turbo.json          { "tags": ["context"] }
├── bunfig.toml         coverage → tooling/coverage-gate.ts (core 100%, rest 90%)
├── AGENTS.md · CLAUDE.md
└── src/
    ├── core/                       RULES (no Drizzle, Redis, Elysia, Better Auth, telemetry)
    │   ├── <module>/               <entity>.ts · <entity>.schemas.ts · <entity>.service.ts (+ *.test.ts)
    │   ├── ports.ts · public-api.ts · index.ts
    ├── infra/                      repositories/ · mappers.ts · unit-of-work.ts · <adapters>/ · index.ts
    ├── module.ts                   create<Area>Module(deps)
    └── testing/                    in-memory.ts · fixtures.ts · *.contract.ts
```

Where a thing goes, in one line each:

| It is… | It goes in |
| --- | --- |
| a business rule, an entity, a state transition | `packages/<area>/src/core/<module>/` |
| a query, a table mapping, an external provider of an area | `packages/<area>/src/infra/` |
| a table | `packages/db/src/schema/<area>/` |
| something every area needs (errors, CNPJ, phone, dates, cursor, clock) | `packages/kernel` (pure) or another platform package |
| an HTTP route | `apps/api-platform/src/modules/<area>/<module>/` (thin: auth → validate → service → envelope) |
| a scheduled job | campaign due ticks in `apps/api-platform/src/index.ts`; Sysmo promotion sync in `apps/worker` (`jobs/sysmo-sync.ts`) |
| a screen | `apps/platform/src/features/<menu group>/<feature>/` |
| a component used by 2+ features | `features/shell/` (app-aware) or `packages/ui` (generic) |
| a standard or a decision | `.docs/` |

## Packages

### Platform (shared, no business rules) — turbo tag `shared`

| Package | Responsibility | Depends on |
| --- | --- | --- |
| `@offer-hub/config` | shared `tsconfig` and tooling config | — |
| `@offer-hub/kernel` | pure domain building blocks: `DomainError`/`FieldError`, `parse`, CNPJ/CEP/UF, phone/WhatsApp, local dates in Brasília, cursor and keyset cursor, `Clock`, pagination and `EventPublisher` types; fakes in `/testing` | — |
| `@offer-hub/telemetry` | OTel SDK bootstrap, request span/metrics/wide event plugin, `span`/`traced`, `trackOperation`, trace propagation, evlog drains, `evlogAuditSink`, `createEvlogEventPublisher`, `auditEvents`, Next/client ingest | — |
| `@offer-hub/db` | Drizzle schema (every table, one folder per area), `createDb`, `Database` port, `pingDb`, `keyset()` (`/pagination`), `createTestDb` (PGlite), migrations + migrator | kernel |
| `@offer-hub/redis` | `createRedis`, `createRedisSecondaryStorage`, `pingRedis` | — |
| `@offer-hub/http` | `createApi` (errors → telemetry → CORS → docs → health), envelopes, pagination, sort/filter query schemas, CSV export, `toProblem` | telemetry, kernel |
| `@offer-hub/auth` | `createAuth` (Better Auth + plugins), permissions, `resolveAuthContext`, `authPlugin` macro, OpenAPI security requirements, auth audit, **account routes** (`/v1/me`, members, API keys — mounted by api-auth only), `createMemberDirectory`, `createTestAuth` | db, http, telemetry |
| `@offer-hub/geo` | CEP lookup (ViaCEP), CNPJ lookup (BrasilAPI), `GeoService`; fakes in `/testing` | kernel, telemetry |
| `@offer-hub/ai` | `TextModel` port (`generateText`, `generateJson` validated by Zod), Gemini adapter (auto-selects the newest flash model), "not configured" model, Portuguese errors; `FakeTextModel` in `/testing`. Knows no business | kernel |
| `@offer-hub/storage` | `FileStorage` port (local disk, memory), `assertImage` (type by content, size, safe SVG) | kernel |
| `@offer-hub/openapi` | `createApiDocs(options)`: Scalar, security schemes, shared components, optional Better Auth spec | http, auth (constants) |
| `@offer-hub/ui` | shared React components (shadcn) and app-agnostic building blocks: `DataTable`, `FacetedFilter`, `RowActions`, `ConfirmDialog`, `DescriptionList`, `EmptyState`, `ErrorState`, `Chart` | — |

### Business areas (rules, `core/` + `infra/`) — turbo tag `context`

One package per **business area** (one subject, end to end), one folder per module inside it.
Map, modules, rules and what changed from the MVP: [contexts.md](contexts.md).

| Package | Owns |
| --- | --- |
| `@offer-hub/store-network` | companies (Empresas), stores (Lojas): address, brand colors, logo, opening hours |
| `@offer-hub/kiosks` | Totens (license/activation), screen layouts, station pairing and credential, journeys (impressions, answers, print status) |
| `@offer-hub/promotions` | promotions and items per store, vigência and status, multi-store publish/replicate, spreadsheet and ERP PDF import, description normalization, receipt HTML |
| `@offer-hub/crm` | contacts, lists, contact import |
| `@offer-hub/communication` | welcome message, message campaigns, conversations (simulated channel), AI copy |
| `@offer-hub/analytics` | store daily flow (fiscal coupons), dashboard engine, store/kiosk performance |
| `@offer-hub/billing` | subscription: free trial, plan, account access |

> **Naming.** "Organization" means only the **tenant**: the Better Auth organization
> (the retailer's account: members, invitations, API keys) in `@offer-hub/auth`, and
> `organizationId` / `organization_id` everywhere. The retailer's legal entities are
> **companies** (Empresas) in `store-network`. No package, module, type or span outside
> `auth` is named `organization`.

### Apps — turbo tag `app`

| App | Role | Uses |
| --- | --- | --- |
| `apps/api-auth` | Better Auth over HTTP, the caller (`/v1/me`), members and organization API keys, + docs | auth, http, openapi, redis, db |
| `apps/api-platform` | Business API for the panel (`/v1/stores`, `/v1/kiosks`, `/v1/promotions`, `/v1/contacts`, `/v1/analytics/*`…), the Totem station API (`/v1/station/*`, authenticated by the device credential) and the due-campaigns timer | auth, http, openapi, redis, db, geo, ai, storage, areas |
| `apps/platform` | Next.js panel + preview/simulação do Totem (`/totem`, `/kiosk`) | ui, kiosk-station, auth (client), telemetry (next), areas (schemas and labels only) |
| `apps/totem` | Next.js static export + Capacitor Android (pareamento + jornada); chama `/v1/station/*` | ui, kiosk-station |
| `apps/worker` | Jobs em segundo plano (ex.: sync Sysmo) | areas, db, telemetry |
| `apps/docs` | documentation site | — |

An app never re-implements what a package provides: if api-platform needs
something about the caller or the tenant, `@offer-hub/auth` exposes it.

### Dependency rules (enforced)

| Tag (`turbo.json` of the package) | May depend on |
| --- | --- |
| `shared` | `shared` |
| `context` | `shared`; other areas only through their **public** entry (`.` exports, never `/infra`) |
| `app` | everything |

The platform tag is `shared` because `turbo boundaries` refuses a tag with the
same name as a package (`apps/platform`).

- `turbo boundaries` fails on a forbidden dependency.
- Biome `noRestrictedImports` forbids, inside `packages/*/src/core/**` (except
  `openapi`): `drizzle-orm`, `@offer-hub/db`, `@offer-hub/redis`,
  `@offer-hub/auth`, `@offer-hub/http`, `@offer-hub/telemetry`,
  `elysia`, `pg`, `ioredis`, `better-auth`. `kernel` is allowed (it is pure).
- `redis` and `http` don't know about `auth`: the storage satisfies the auth
  `SecondaryStorage` port structurally, and `toProblem` maps errors by shape
  (`name` + `code` + optional `status`).

## Folder layout

Every package groups files by concern, with tests next to the code
(`*.test.ts`; integration tests `*.integration.test.ts`). Public entry points are
explicit `exports` in each `package.json`.

```
packages/kernel/src
  errors/        domain-error.ts
  validation/    parse.ts
  br/            cnpj.ts · cep.ts · uf.ts (UF → region)
  pagination/    cursor.ts · keyset-cursor.ts
  ports/         clock.ts · pagination.ts · events.ts
  testing/       FixedClock · RecordingEventPublisher          → @offer-hub/kernel/testing
packages/auth/src
  access/        statements.ts · roles.ts · permissions.ts (permissionsOf, can) · permissions.schema.ts
  api-keys/      api-key-config.ts · api-key-profiles.ts · api-keys.routes/schemas/service/tag
  me/            me.routes.ts · me.schemas.ts · me.repository.ts · me.tag.ts
  members/       members.routes/schemas/repository/tag (`?search=`) · member-directory.ts
  audit/         audit-hook.ts · audited-endpoints.ts (sink re-exported from telemetry)
  client/        auth-client.ts                       → @offer-hub/auth/client
  config/        auth-config.ts · base-path.ts · cookie-prefix.ts
  context/       auth-context.ts · resolve-auth-context.ts · membership.ts
  elysia/        auth-plugin.ts (macro) · auth-requirement.ts · owner-guard.ts · account-routes.ts
  openapi/       security.ts (ANY_CREDENTIAL, USER_SESSION; re-exported by @offer-hub/openapi)
  server/        create-auth.ts
  storage/       secondary-storage.ts (port) · memory-storage.ts
  testing/       create-test-auth.ts · account-fixture.ts
packages/geo/src
  address.ts (types + AddressLookup/Geocoder) · geo.service.ts · create-geo.ts
  adapters/      fetch-json · viacep-address-lookup · google-geocoder · noop-geocoder · geocode-metrics
  testing/       FakeGeocoder · FakeAddressLookup        → @offer-hub/geo/testing
packages/http/src
  app/ · schemas/ · responses/ (respond.ts, csv.ts) · pagination/ (page-query, sort-query, filter-query, cursor) · errors/ · health/
packages/db/src
  client/ · schema/auth/ · schema/store-network/ (networks · stores · store-targets · enums · relations) · pagination/keyset.ts · health/ · testing/
packages/store-network/src     (business area — layout in contexts.md)
  core/stores/ · core/networks/ · core/ports.ts · core/public-api.ts · infra/ · testing/ · module.ts
packages/<area>/src            (crm, catalog, sales, cashback, promotions, communication, audiences, …)
  core/<module>/ · core/engine/ (cashback, promotions) · core/ai/ · core/ports.ts · core/public-api.ts · infra/ · testing/ · module.ts

apps/api-platform/src
  create-platform-api.ts · platform-api-config.ts · services.ts (composition root) · index.ts
  modules/
    store-network/          store-network.module.ts (mounts the routes, exports its tags)
      stores/               stores.routes.ts · stores.schemas.ts · stores.tag.ts (+ tests)
      networks/             networks.routes.ts · networks.schemas.ts · networks.tag.ts (+ tests)
      store-network.module.test.ts · store-network.integration.test.ts
    geo/                    geo.module.ts · geo.routes.ts · geo.schemas.ts · geo.tag.ts
    <area>/                 one folder per area, one subfolder per module exposed to the panel:
                            crm/ (consumers, block-reasons, tags, custom-fields) · catalog/ · cashback/ (program,
                            cashback-campaigns, wallets, redemptions) · promotions/ · communication/ (campaigns,
                            automations, templates, channels) · audiences/ · analytics/ · ai/ (drafts, plans)
  testing/                  platform-fixture.ts
apps/api-pdv/src           (planned) same shape: modules/sales · promotions · wallets · cashback · consumers
apps/worker/src            jobs/ (sysmo-sync) · services.ts (promotions + store-network wiring) · index.ts
apps/api-auth/src
  create-auth-api.ts · auth-api-config.ts · services.ts · index.ts · session.integration.test.ts
  modules/auth/  auth.routes.ts (Better Auth handler)
```

Schemas reused across APIs live in packages, never in an app: response
envelopes and Problem responses in `@offer-hub/http`, `permissionsSchema`
in `@offer-hub/auth`, and an area's input schemas in its `core/<aggregate>/*.schemas.ts`.

### API modules

Everything a module needs lives in its folder; the app only mounts
`<name>.module.ts` (an Elysia plugin) and adds its tags to the docs.

| The module… | Shape |
| --- | --- |
| belongs to a **business area** | rules in `packages/<area>`; the module keeps `<aggregate>.routes.ts` · `<aggregate>.schemas.ts` (HTTP-only: query/sort/response/CSV) · `<aggregate>.tag.ts` per aggregate, plus `<area>.module.ts` |
| wraps a **platform package** (geo) | `<name>.routes.ts` · `<name>.schemas.ts` · `<name>.tag.ts` · `<name>.module.ts` calling the package's service |
| is about the caller or the tenant | not in api-platform: it is in `@offer-hub/auth`, served by api-auth |

Routes are thin: auth macro → validation (Zod) → `trackOperation` (writes) → service → envelope.

## Database

- **One database, one migration history.** Every table is declared in
  `packages/db/src/schema/<area>/`, one file per table, exported from `schema/index.ts`.
- **Every business table has `organization_id`**, and it is the first column of every
  composite index and unique constraint.
- **Relations (Drizzle v2) only inside a context.** Across contexts, store the id
  (`storeId`, `consumerId`) without `relations` or cross-context joins.
- Money is `bigint` in cents; timestamps are `timestamptz`; enums are `pgEnum`.
- Records referenced by history (stores, networks, products) are never deleted:
  they change `status`. `DELETE` is allowed only while nothing can reference the
  record yet (store `implementing`, network without stores) and answers 204;
  otherwise `409 conflict` with a `fix`.

Primary keys are Postgres `uuid` columns filled with UUID v7, declared inline in
each table file:

```ts
id: uuid("id")
	.primaryKey()
	.$defaultFn(() => randomUUIDv7()), // import { randomUUIDv7 } from "bun"
```

Foreign keys to them are `uuid` too. Better Auth inserts most auth rows itself,
so `createAuth` sets `advanced.database.generateId: () => randomUUIDv7()`.
Because the schema imports `"bun"`, drizzle-kit and the Better Auth CLI run with
`bun --bun` (already in the scripts).

The Drizzle auth tables are split per table. `bun run auth:generate` writes
Better Auth's full schema to `packages/db/.generated/auth-schema.ts` (ignored by
git); diff it and port changes into `schema/auth/*`.

## OpenAPI

`@offer-hub/openapi` has one builder for every API; there is no per-API
code in the package. Each app passes its own data:

```ts
// api-platform
docs: await createApiDocs({
	title: "OfertaHub Platform API", version, environment, publicUrl, description,
	tags: [...storeNetworkTags, ...geoTags], // security defaults to cookie + Bearer + x-api-key
}),

// api-auth: same builder + the Better Auth spec
docs: await createApiDocs({
	title: "OfertaHub Auth API", version, environment, publicUrl, description,
	tags: ACCOUNT_TAGS, // /v1/me; members and API keys join Better Auth's sections
	betterAuth: auth, // adds /api/auth/* grouped by area
}),
```

`createApi` treats `docs` as an opaque Elysia plugin, so `http` never depends on
the docs package (no cycle: `openapi` → `http` for the `Problem`/`PageMeta` schemas).

| Option | Effect |
| --- | --- |
| `title`, `version`, `description` | Document info |
| `publicUrl`, `environment` | Server entry |
| `tags` | The API's sections, after the kit's Health |
| `security` | Schemes offered (default: all three) |
| `betterAuth` | Includes Better Auth's endpoints, re-based on `AUTH_BASE_PATH`, tagged Authentication, Sessions, Password, Account, Organizations, Members, Invitations, API Keys, Status |

Routes describe themselves (`detail: { tags: [storesTag.name], summary, security: ANY_CREDENTIAL }`, with `ANY_CREDENTIAL` from `@offer-hub/auth`,
Zod `response` per status, including the Problems they can return). Zod schemas use
`.meta({ id })` to become components. A new API is just another `createApiDocs` call.

## Composition root

Each app has one `src/services.ts` that picks the drivers and wires the areas:

```ts
export const db = createDb(ENV);
export const redis = createRedis(ENV.REDIS_URL);
export const auth = createAuth(ENV, { db, secondaryStorage: createRedisSecondaryStorage(redis) });
export const events = auditEvents(createEvlogEventPublisher(), { audit: evlogAuditSink }); // evlog now, Redis Streams later
const geoAdapters = createGeo(ENV);                                   // ViaCEP + Google (or no-op)
export const geo = new GeoService(geoAdapters);
export const storeNetwork = createStoreNetworkModule({
	...createStoreNetworkInfra({ db, auth }),
	geocoder: geoAdapters.geocoder,
	events,
});
export const checks = [{ name: "db", check: () => pingDb(db) }, { name: "redis", check: () => pingRedis(redis) }];
```

`create-platform-api.ts` builds the Elysia app from those dependencies, so tests
pass PGlite + in-memory storage + fakes instead. Swapping Redis, the Postgres
driver, the geocoder or the event transport changes only `services.ts`.

## Response formats

- Item: `{ "data": {…}, "meta": { "requestId", "traceId" } }` (`ok()`, `created()` → 201, `noContent()` → 204)
- List: `{ "data": […], "meta": { …, "page": { "limit", "nextCursor", "hasMore" } } }` — cursor = base64url(JSON(sort key + id)); query `limit` (1–100, default 20), `cursor` and `sort` (`field:asc|desc`, allow-listed per route); a bad cursor or sort is a 400.
- Filters in query strings: repeated values as CSV (`status=active,inactive`).
- Totals for cards come from a dedicated `/summary` route, never from counting the list.
- Exports: `GET …/export.csv` with the same filters as the list, streamed, `;` separator and UTF-8 BOM (opens in Excel).
- Error: RFC 9457 `application/problem+json` with `type`, `code`, `title`, `status`, `fix?`, `details?`, `errors?` (per field: `path`, `message`, `code?` — a stable reason such as `taken` or `invalid` for the UI to translate), `requestId`, `traceId`.

| code | HTTP |
| --- | --- |
| `invalid_input` | 400 |
| `unauthenticated`, `invalid_api_key` | 401 |
| `forbidden`, `no_active_organization`, `not_a_member` | 403 |
| `not_found`, `route_not_found` | 404 |
| `conflict`, `invalid_transition` | 409 |
| `rate_limited` (+ `Retry-After`) | 429 |
| `internal` (no details) | 500 |

Area errors are `DomainError`s from `kernel` (`name` + `code` + `status`); validation errors inside an
area are converted to `invalid_input` with `errors[]` — **never a 500**. Elysia validates the
request before the auth macro runs: an unauthenticated request with an invalid body gets 400.

## Authentication

Credentials accepted by every API, resolved by one function,
`resolveAuthContext(auth, headers)` → `{ kind, userId?, apiKeyId?, organizationId, role?, permissions }`:

1. **Session cookie** (browser) or **`Authorization: Bearer <token>`** (`bearer` plugin; token from `set-auth-token` on sign-in/up).
2. **`x-api-key`**: `org_…` keys belong to an organization and carry their own permissions (profiles in `api-keys.ts`); `usr_…` keys act as their owner inside `metadata.organizationId`, capped by the owner's current role.

Session read path, cheapest first: signed cookie cache (5 min) → Redis (secondary
storage) → Postgres (a copy kept with `storeSessionInDatabase` for audit/listing).
Membership lookups are cached in Redis for 60 s and invalidated by organization
hooks on add/remove/role change. Rate-limit counters and API keys also live in
Redis (keys fall back to Postgres). Routes declare what they need:

```ts
.get("/v1/me", handler, { auth: true })                      // api-auth
.post("/v1/organization/api-keys", handler, { auth: { permission: "apiKey:create", allow: ["user"] } })
.post("/v1/stores", handler, { auth: { permission: "store:create" } })
```

**Who checks what**: the route checks the permission (macro); the context
service receives `organizationId` and guarantees the tenant in every query.
Services never read headers or credentials.

Roles (`owner`, `admin`, `member`) and resources live in `packages/auth/src/access/`.
A new bounded context adds its resources to `statements.ts` and grants them in
`roles.ts` (owner/admin: all; member: `read`). The UI hides what a role can't do;
the API still enforces it.

Sign-up/in/out, organization changes and API key create/delete produce evlog audit
records (never passwords, tokens or key values). Business changes produce audit
records too ([Observability](#observability)).

## Events

Contexts announce facts through the `EventPublisher` port
(`publish(type, organizationId, payload)`):

- Names are `<entity>.<past_tense>`: `store.created`, `store.status_changed`, `sale.registered`.
  The full list per area (who publishes, who consumes) is in [contexts.md › Events per area](contexts.md#events-per-area).
- Consumers are **idempotent**: a redelivered event changes nothing (unique key per event and consumer).
- Published **after** the transaction commits — a failed write never emits.
- Payload carries ids and what changed, never personal data.
- Today `createEvlogEventPublisher()` logs each event through evlog; Redis Streams (and an
  outbox when delivery must be guaranteed) replace it in `services.ts` without touching areas.
- `auditEvents(events, { audit })` (telemetry) wraps the publisher: every committed event
  becomes an **audit** record (`store.status_changed` → action `store.change_status`, actor from
  the request, before/after of the changed fields).
- Producers attach the trace (`injectTraceContext()`); consumers continue it
  (`withTraceContext(carrier, fn)`).

## Observability

End to end: **one user action = one trace** — browser → Next → API → context →
Postgres/Redis → events → workers — with logs and metrics carrying the same
`traceId`/`requestId`.

**Front**
- The API client sends `traceparent` and `x-request-id` on every call; CORS allows
  them and exposes `x-request-id` and `x-trace-id`.
- Error toasts show a **support code** (`requestId` · `traceId`) with a copy button.
- Unhandled errors and Web Vitals go through the client ingest of `@offer-hub/telemetry`.

**API**
- `telemetryPlugin` opens a **SERVER span per request** (via `Elysia.wrap`, so it is the
  active context for every hook, handler and DB/Redis call), continues incoming
  `traceparent`, names it `METHOD /route/:template`, and records
  `http.server.request.duration` (ms buckets) + `http.server.requests` keyed by the
  route template — never the raw URL.
- `x-request-id` is accepted only if it matches `^[A-Za-z0-9._-]{1,64}$`; `x-request-id`
  and `x-trace-id` are returned on every response, errors included.
- One evlog **wide event** per request with requestId, traceId, spanId, route, status,
  duration, organizationId, userId/apiKeyId, the business `operation` (e.g. `store.create`),
  entity ids, `outcome` and the Problem `code` on errors; sensitive keys are redacted;
  drained to OTLP (Loki) and to `.evlog/` files in dev.
- `/health` and `/ready` create no span and no wide event (metrics only); a degraded
  `/ready` logs a warning.

**Contexts**
- `core/` has **no telemetry imports**. Instrument at the edges:
  `infra` adds a span around the unit of work (`<area>.uow`, e.g. `store_network.uow`); `geo` traces
  each external call (`viacep.lookup`, `geocoder.geocode`) with the result as an attribute;
  Postgres and Redis spans come from auto-instrumentation.
- Write routes wrap the service call in `trackOperation("store.create", fields, fn, describe)`:
  `operation`, entity ids, `outcome` and masked documents on the wide event, `app.operation` on
  the span, `app.operation.*` metrics.
- Metrics: HTTP (`http.server.*`), operations (`app.operation.*` from `trackOperation`) and external
  calls (`geo.geocode.result{result}`, `geo.address_lookup.duration{result}`). No business counters
  for now (stores created, status changes): add them only when someone will read them.
  **Attributes are low-cardinality only** (format, status, outcome) — never ids,
  names, documents or free text.
- Business changes (create, update, status change) produce **audit** records
  (`build-audit-logs` skill): who, what, before/after of the changed fields only.
- Personal and fiscal data is masked in logs and audit (CNPJ `12.345.***/****-90`,
  CPF never logged, e-mail masked).

**Workers**
- Continue API traces with `injectTraceContext()` (producer) and
  `withTraceContext(carrier, fn)` (consumer); one wide event per message.
- A sale traced end to end: PDV request → `sales` → `sale.registered` → worker → `cashback.uow` →
  `wallet` → notification → provider call, all with the same `traceId`.

**AI**
- Each draft is a span (`ai.draft` with `kind`, `model`, `outcome`, tokens) and an audit record
  (prompt, generated JSON, assumptions, cost, who confirmed). Prompts and drafts never carry customer data.

## Next business areas

How to build one, the area map and the rules: [contexts.md](contexts.md).

## No diagnostics endpoints

The APIs don't expose `/diagnostics/*`. Traces, logs and metrics are checked in Grafana
(Tempo, Loki, Prometheus) from real requests; see `apps/api-platform/README.md`.
