# Testing

**No task is done without tests.** Code and its tests are written together, in
the same change. `bun run verify` must be green before calling anything finished.

## Rules

1. Every file with logic has a test next to it (`*.test.ts`). Contract suites live in `testing/`.
   Integration tests (real Postgres/Redis) also sit next to the code, as `*.integration.test.ts`;
   they are skipped unless `RUN_INTEGRATION=1` (`bun run test:integration`, needs `bun run infra:up`).
2. A bug fix starts with a test that fails reproducing the bug, then the fix.
3. Test the unhappy paths: each error code a function can produce has a test.
4. Tests are deterministic: time from a `Clock`, ids from fixtures or returned values,
   no real network, no dependence on execution order.
5. Never mock the thing under test (no mocking the repository in the repository test).
6. Forbidden: `.skip`, `.todo`, deleting a test, lowering a coverage threshold or
   disabling a lint rule to make it pass.
7. The final report of a task lists the tests created and the `verify` output.

## What to test per layer

| Layer | Cover | Infra |
| --- | --- | --- |
| `core/domain` (pure rules) | every branch, including invalid input | none |
| `core/services` | success; each error (`conflict`, `not_found`, `invalid_input`, transition); event published **only** after success; nothing written when a step fails | fakes from `testing/in-memory.ts` |
| pure engines (analytics dashboard, spreadsheet parsing, normalization, receipt, promotion status) | **table-driven**: one row per case (facts × filters → expected numbers; sheet rows → items; date × vigência → status), including edge cases (no prints, incomplete flow, rate > 100%, previous period zero, accents/case in headers, `R$ 1.234,56`, 1 cent) | none (pure) |
| idempotent writes (kiosk journeys, pairing, campaign sending) | same journey id twice = one record and one answer; print status never goes back from `submitted`; a due campaign is sent once | fakes + one PGlite run of the same suite |
| AI adapters (normalization, ERP report, copy) | prompt carries no customer data; output validated; fields the AI must not change come from the original; fallback when not configured | `FakeTextModel` from `@offer-hub/ai/testing` (never the real model) |
| `infra/repositories` | **contract suite**: create/read, filters, every allowed sort, pagination (two pages, no repeats), tenant isolation, counts | the same suite runs on the fake **and** on PGlite (`createTestDb`) |
| `infra/adapters` | success, timeout, invalid response → `null` | mocked `fetch` |
| `infra/drizzle-unit-of-work` | rollback: error inside `run` leaves no rows | PGlite |
| API routes | 401 without credential, 403 per role, success status (200/201/204), 400 with `errors[]`, 404 (including another organization's id), 409, list envelope with `page`, bad cursor/sort → 400 | `platform-fixture.ts` (fake auth context + context fakes) |
| critical flow | real auth → create → list (one per area) | `createTestAuth` + `createTestDb` (`<area>.module.test.ts`) |
| cross-area flow | Totem journey `yes` → contact registered in crm → impression counted in the dashboard; promotion published → printable on the station (through public APIs, whole app) | `platform-fixture.ts` (PGlite + fakes for external providers) |
| trace (integration) | one area flow: incoming `traceparent` → SERVER span → `<area>.uow` → `pg.query`, same `traceId` | `InMemorySpanExporter` + `instrumentPostgresForTests()` + real Postgres (`*.integration.test.ts`) |
| front `model/` | formatters (CNPJ, CEP, money, dates), Problem → field errors, filters ↔ URL | Vitest |
| front `api/` | request shape, headers (`traceparent`, `x-request-id`), error parsing | Vitest + mocked `fetch` |
| front components | forms (validation after blur, server error on the right field, discard confirmation), tables (filter, sort, pagination), empty/error/forbidden states | Testing Library + mocked `fetch` |

Don't test: framework behavior, generated code (`env.ts`), type-only files
(`ports.ts`, `index.ts`), Drizzle table declarations.

## Tools

| Need | Use |
| --- | --- |
| Backend runner | `bun test` |
| Real Postgres without Docker | `createTestDb()` from `@offer-hub/db/testing` (PGlite) |
| Real Better Auth | `createTestAuth()` from `@offer-hub/auth/testing` (PGlite + memory storage) |
| API with fakes | `apps/api-platform/src/testing/platform-fixture.ts`; account routes: `@offer-hub/auth/account-fixture` |
| Fakes | `@offer-hub/<area>/testing`, `kernel/testing` (clock, events), `geo/testing` (CEP, CNPJ), `ai/testing` (model), `storage/testing` (files) |
| Spans | `InMemorySpanExporter` from the OTel SDK |
| Front runner | Vitest (jsdom) + Testing Library |

## Coverage

| Scope | Lines and functions |
| --- | --- |
| `packages/<area>/src/core/**` (including `engine/` and `ai/`) and `packages/kernel` | **100%** |
| rest of an area package | **90%** |
| platform packages (`http`, `openapi`, `auth`, `redis`, `db`, `telemetry`, `geo`, `ai`, `storage`) | 90% — packages below it keep a baseline equal to current coverage, never lower, with `TODO: raise to 90%` in their `bunfig.toml` (today: `auth` 82%, `telemetry` 71%) |
| `apps/api-*` modules | 90% |
| `apps/platform/src/features/**/{model,api}/**` | 90% |
| `apps/platform/src/features/**/components/**` | 70% |

## Gates (automatic)

| Gate | What it does |
| --- | --- |
| `bunfig.toml` per package | `coverage = true`, `coverageReporter = ["text", "lcov"]`, `coverageDir = "node_modules/.cache/coverage"` (no `coverage/` folder in the tree), `coverageSkipTestFiles = true`, `coveragePathIgnorePatterns` for other workspaces and `src/testing`. The floor is **not** `coverageThreshold` (Bun averages per file): it is the gate below |
| `tooling/coverage-gate.ts` | reads `node_modules/.cache/coverage/lcov.info` (own `src/` files only); `--strict src/core/` must be 100%, the rest `--min 90`; exits 1 and prints ✓/✗ per scope |
| `apps/platform/vitest.config.ts` | `coverage.thresholds` per glob (table above) |
| `tooling/require-tests.ts` | fails listing every `.ts` with logic under `packages/*/src/{core,infra}` and `apps/api-*/src/modules` without a sibling `.test.ts` |
| `bun run verify` | `require-tests` → `bun test tooling` → `turbo boundaries` → `turbo run check-types test` → `biome check .` |
| `.husky/pre-push` | runs `verify` (pre-commit stays Biome only) |
| CI | runs `verify`; required for merge (no CI pipeline in the repo yet) |

An area package's test script:

```json
"test": "bun test --timeout 30000 && bun ../../tooling/coverage-gate.ts --strict src/core/ --min 90"
```

## Naming

- `describe` = the unit (`StoreService.create`); `it` = the behavior in plain language
  (`"rejects a duplicated code within the organization"`).
- One behavior per `it`; arrange with fixtures from `testing/`, not copy-pasted objects.

## Gotchas (Bun + Elysia)

- Read the response body (`await res.json()`/`text()`) in route tests: the SERVER span and the
  wide event end only after the body is sent, and an unread body can hang the next request.
- Tests that depend on `createdAt` order must not create two rows in the same millisecond
  (UUID v7 breaks the tie randomly): `await Bun.sleep(2)` between them.
