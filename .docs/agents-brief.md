# Brief for the agents building OfertaHub (read fully before coding)

You are one of several agents building **OfertaHub** in parallel in the same working tree:
`/home/anderson/dev/offer-hub` (Bun monorepo, Turborepo). The product is a rebuild of an MVP
(`OfertaHub_V2_DEV (2)/`, Next.js + Supabase) on the architecture of `bleroo-platform/`
(reference project, read-only). Language: **code, identifiers, comments and API docs in
English; every user-facing text in Brazilian Portuguese** (with `en`/`es` translations in the
i18n files).

## Read first (in this order)

1. `.docs/contexts.md` — the business areas, rules and vocabulary (THE spec; wins over the MVP).
2. `.docs/area-contracts.md` — exact public APIs / endpoints / components between areas.
3. `.docs/mvp-domain-spec.md` and `.docs/mvp-screens-spec.md` — the MVP's rules, fields, texts
   (quote Portuguese strings from there), and screenshots in `OfertaHub_V2_DEV (2)/imagens/`.
4. `.docs/architecture.md`, `.docs/testing.md`, `.docs/standards.md` (written for bleroo; the
   patterns apply, the menus/areas named there do not — OfertaHub areas are in contexts.md).
5. The reference implementation to copy patterns from:
   - area package: `bleroo-platform/packages/store-network/` (core/ports/public-api/services,
     infra repositories + unit of work + mappers, testing in-memory + fixtures + contract suites)
     — also present, being rewritten, in `packages/store-network/`.
   - API module: `bleroo-platform/apps/api-platform/src/modules/store-network/` (routes,
     schemas, tags, route tests) and `apps/api-platform/src/testing/area-fixture.ts` (use this
     fixture for YOUR route tests: it mounts only your module on real Better Auth + PGlite).
   - front feature: `bleroo-platform/apps/platform/src/features/registry/organization/`
     (api/ model/ components/ pages/, hooks with TanStack Query, forms with react-hook-form +
     zod, DataTable, ListScreen, MetricCards, dialogs, tests with Testing Library + mockFetch).
   - Skills in `.agents/skills/` (`elysiajs`, `shadcn`, `vercel-react-best-practices`,
     `web-design-guidelines`, `better-auth-best-practices`…): open the SKILL.md when relevant.

## What already exists (done by the lead — do NOT redo)

- DB schema for every area: `packages/db/src/schema/<area>/` (Drizzle, uuid v7, `organization_id`
  first in indexes). You MAY adjust **only your own area's schema folder** if truly needed;
  never generate migrations (the lead regenerates `packages/db/src/migrations` at the end).
- Permissions (`packages/auth/src/access/statements.ts`, `roles.ts`): resources `company`,
  `store`, `kiosk`, `promotion`, `contact` (create/read/update/delete), `messaging`
  (read/send/manage), `report` (read), `storeFlow` (read/update), `billing` (read/update),
  `apiKey`, `member`. Use them in the route macro: `{ auth: { permission: "kiosk:create" } }`.
- Kernel helpers: `normalizeCnpj`, `maskCnpj`, `normalizeZipCode`, `normalizePhone`,
  `normalizeMobile`, `maskPhone`, `redactPhone`, `localDate`, `localHour`, `localWeekday`,
  `addDays`, `daysBetween`, `datesBetween`, `isIsoDate`, `DomainError`, `parse`, keyset cursor,
  `Clock`/`systemClock` + `FixedClock` and `RecordingEventPublisher` in `@offer-hub/kernel/testing`.
- `@offer-hub/ai` (TextModel port, Gemini adapter, `FakeTextModel` in `/testing`) and
  `@offer-hub/storage` (FileStorage, `assertImage`, `MemoryFileStorage`, `TINY_PNG`).
- Package skeletons with dependencies already installed: `packages/{kiosks,promotions,crm,
  communication,analytics,billing}` (exports `.`, `./module`, `./infra`, `./testing`;
  `xlsx` is available in promotions and crm).
- Front: theme (green OfertaHub preset), `Logo`, navigation (`src/config/navigation.ts`),
  permissions list (`src/config/access.ts`), `usePermissions()`, shared store pickers
  `src/features/shell/stores/` (`StoreSelect`, `StoreMultiPicker`, `useStoreOptions`),
  API client with `upload(path, formData)`, i18n split: **your namespace file**
  `apps/platform/messages/{pt-BR,en,es}/<Namespace>.json` (already registered).
- `apps/api-platform/.env.schema` has `GEMINI_API_KEY`, `GEMINI_MODEL`, `STORAGE_DIR`,
  `PUBLIC_API_URL`, `TRIAL_DAYS`.

## Ownership — the most important rule

Several agents work at the same time. **Only touch files inside the folders assigned to you
in your task.** In particular, do NOT edit:

- `apps/api-platform/src/{services.ts,create-platform-api.ts,index.ts,testing/platform-fixture.ts}`
  (the lead wires every area into the app at the end — your module must be mountable as
  `<area>Module(deps)` returning an Elysia plugin, plus exported `<area>Tags`);
- any `package.json`, `bun.lock`, `turbo.json`, `biome.json`, `tsconfig*`, root files;
  **never run `bun install` / `bun add`** — if you truly need a dependency, say so in your report;
- `packages/{kernel,db (except your schema folder),auth,http,openapi,telemetry,redis,ui,ai,storage}`;
- `apps/platform/src/{config,lib,i18n,proxy.ts,components,testing}`, `features/shell/**`,
  `messages/*.ts`, `messages/*.json` (root ones), and other agents' feature folders/namespaces.

If you need something outside your folders, implement a local version inside your folder and
**list it in your final report** ("needs from lead: …").

## Backend rules (per `.docs/contexts.md` + bleroo patterns)

- `core/` = rules only (no drizzle/elysia/better-auth/telemetry imports — Biome enforces).
  Domain types in core; Zod input schemas in `core/<module>/*.schemas.ts` (reused by routes and
  by the front); services per aggregate receive `organizationId` first; `parse()` input again;
  `DomainError` for every rule violation with **Portuguese `message`/`fix` where the UI shows it**
  (field errors: `{ path, message, code }`); time from `Clock`; transactions via `UnitOfWork`;
  events published after commit (`<entity>.<past_tense>`, payload with ids, no personal data).
- `infra/` = Drizzle repositories filtering by `organization_id` in every query, keyset
  pagination (`keyset()` from `@offer-hub/db/pagination`), unique violations → `conflict` with
  `field`, UoW with span `<area>.uow`.
- `testing/` = in-memory repositories/UoW + fixtures + **contract suites run against the fake
  AND PGlite** (`createTestDb()` from `@offer-hub/db/testing`).
- API module in `apps/api-platform/src/modules/<area>/<module>/` : `*.routes.ts` (thin: auth
  macro → zod validation → `trackOperation` for writes → service → `ok/created/noContent/list`
  envelopes), `*.schemas.ts` (HTTP-only: query, sort, response mapping, CSV), `*.tag.ts`,
  plus `<area>.module.ts`. Lists: cursor pagination, filters as CSV, `sort=field:dir`,
  `/summary` route for cards, Problem JSON errors. OpenAPI `detail` on every route.
- Tests next to code (`*.test.ts`), deterministic, unhappy paths covered (each error code),
  route tests: 401 without credential, 403 for a member when the action needs more, 400 with
  `errors[]`, 404 (incl. another organization's id), 409, list envelope with `page`.
  Coverage: `core/` 100%, rest ≥ 90% (`bun run test` in your package runs the gate).
  Read the response body in route tests (`await res.json()`). No `.skip`/`.todo`.

## Front rules

- Next.js 16 app router, next-intl (pt-BR default; also fill `en` and `es` of your namespace),
  TanStack Query, react-hook-form + zod (`@hookform/resolvers`), nuqs for list state in the URL,
  shadcn components from `@offer-hub/ui/components/*` (DataTable, FacetedFilter, RowActions,
  ConfirmDialog, EmptyState, ErrorState, Card, Dialog, Sheet, Tabs, Badge, Chart (recharts)…),
  shell components (`ListScreen`, `MetricCards`, `PageHeader`, `ScreenError`, `ForbiddenState`,
  `usePermissions`, `useApiErrorToast`, `Panel`, `DiscardDialog`) — import, don't edit them.
- Feature folder layout: `api/` (client + query keys + hooks), `model/` (types, formatters,
  labels, filters↔URL, form schemas), `components/`, `pages/`; the route file in
  `app/[locale]/(auth)/<url>/page.tsx` only renders the page and sets `generateMetadata`.
- **Visual quality matters**: use the OfertaHub theme tokens (`bg-primary`, `text-primary`,
  `bg-card`, `ring-foreground/10`, `text-muted-foreground`, `chart-1..5`) — never hard-coded
  colors except brand/store colors coming from data. Cards with `rounded-xl bg-card shadow-sm
  ring-1 ring-foreground/10`, generous spacing, icons from `lucide-react`, skeletons while
  loading, `EmptyState` with the main action, toasts with `sonner`. Make each screen look
  better than the MVP screenshots while keeping its content and wording.
- **100% responsive**: mobile first; it must work at 360–390 px wide (no horizontal page scroll:
  tables scroll inside their card, toolbars wrap, dialogs become full-width/scrollable, grids
  collapse) up to wide desktops. Use container queries (`@container/main`, `@xl/main:`,
  `@3xl/main:`…) like the shell does.
- Write buttons only when `usePermissions().can("…")` allows (the API enforces anyway).
- Tests with Vitest + Testing Library + `mockFetch` (`src/testing/fetch-mock.ts`,
  `renderWithProviders` from `src/testing/render.tsx`): `model/` and `api/` ≥ 90%,
  components ≥ 70% (forms: validation after blur, server error on the right field; tables:
  filter/sort/pagination; empty/error/forbidden states).

## How to check your work (only your scope — others are mid-work)

- Package: `cd packages/<area> && bun run check-types && bun run test`
- API module: `cd apps/api-platform && bun test src/modules/<area>` (+ `bunx tsc --noEmit -p .`
  and only look at errors in your files)
- Front: `cd apps/platform && bunx vitest run src/features/<yours>` and
  `bunx tsc --noEmit --incremental false -p .` (only look at errors in your files)
- Format/lint your files: `bunx biome check --write <your paths>` from the repo root and fix
  what remains (no rule disabling).

## Final report (keep it short)

Files/folders created, what works end to end, tests created and their results, anything
skipped, and **"needs from lead"** (wiring in services.ts with the exact
`create<Area>Module({...})` call and deps, translations/keys added, shared changes needed).
