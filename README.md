# Oferta Impressa

Plataforma SaaS para supermercados publicarem as **ofertas do dia** em cada loja, imprimi-las
no **Totem** (quiosque com impressora térmica), captar **contatos** que querem receber ofertas
pelo WhatsApp e acompanhar a **conversão** de cada loja e de cada Totem.

Repositório: [andersonbelino29/ofertaImpressa](https://github.com/andersonbelino29/ofertaImpressa).
Monorepo com front Next.js, APIs Elysia, Better Auth e regras de negócio em pacotes por área.

## Features

- **TypeScript** - type safety everywhere
- **Next.js** - painel administrativo e telas do Totem (`apps/platform`)
- **TailwindCSS + shadcn/ui** - componentes compartilhados em `packages/ui`, tema verde OfertaHub
- **Elysia** - APIs type-safe e rápidas (`apps/api-platform`, `apps/api-auth`)
- **Bun** - runtime, package manager e test runner
- **Drizzle + PostgreSQL** - um banco, um histórico de migrações (`packages/db`)
- **Better Auth** - e-mail e senha, organizações (a conta do mercado), papéis, API keys, sessões em Redis
- **Gemini (opcional)** - normalização das descrições, leitura do relatório do ERP em PDF, textos de boas-vindas e campanhas (`packages/ai`)
- **OpenTelemetry + Grafana LGTM** - traces, métricas e logs (evlog) de ponta a ponta
- **Biome**, **Husky**, **Turborepo**, **Vitest** e **bun test**

## O produto

| Tela | O que faz |
| --- | --- |
| Dashboard | Impressões, novos cadastros, conversão, fluxo da loja (cupons fiscais), funil, horários, engajamento por dia e loja, ranking e ações recomendadas |
| Promoções | Publicar ofertas em uma ou várias lojas (manual, planilha ou relatório do ERP em PDF), vigência (Ativas, Programadas, Inativas), replicar, inativar, reativar |
| Totens | Cadastro e habilitação, código de instalação do equipamento, layout da tela (com prévia), simulação, desempenho por Totem |
| `/totem` e `/kiosk` | Estação do Totem: ativação do equipamento e a jornada do cliente (SIM / NÃO / JÁ SOU CADASTRADO → cadastro → impressão) |
| Clientes | Contatos (Novos 72h, ativos, consentimento), listas, importação, conversa (simulada) e campanhas com IA |
| Lojas | Empresas e lojas (consulta de CNPJ e CEP, cores, logo, horários) e desempenho por loja |
| Configurações | Empresa, horários, layout do Totem, boas-vindas, usuários, integrações, segurança e plano |

## Getting Started

```bash
bun install                 # also runs varlock codegen
bun run infra:up            # postgres + redis + grafana in docker (waits until healthy)
bun run db:migrate          # apply the migrations (or db:push on a throwaway database)
bun run dev                 # platform :3001, api-platform :3000, api-auth :3002
```

**Without Docker** (no Postgres/Redis installed): `bun run dev:memory` starts both APIs in one
process on PGlite (data kept in `.local/`, sessions in memory), then `bun run dev:platform` in
another terminal.

The front uses webpack (`next dev --webpack`, `next build --webpack`): Turbopack fails to load
the Google fonts of the theme in this setup. `bun run dev:turbo` (in `apps/platform`) keeps the
Turbopack option.

Open http://localhost:3001, click **Teste grátis por 30 dias**, create the account (the
organization is your market), register a company and a store, publish a promotion and open
**Totens → Simular Totem**.

### Local docker environment

One `docker-compose.yml` at the root. Infra always starts; apps are opt-in (profile `apps`),
each built from the Dockerfile in its own folder.

| I want… | Command |
| --- | --- |
| only infra (postgres, redis, grafana) — apps via `bun run dev` | `bun run infra:up` |
| everything in containers | `bun run stack:up` |
| infra + one app in a container | `bun run stack:up api-auth` · `bun run stack:up api-platform` · `bun run stack:up platform` |
| status / logs | `bun run stack:ps` · `bun run stack:logs` · `bun run stack:logs api-platform` |
| stop, keep data | `bun run stack:down` (or `bun run infra:down` for infra only) |
| stop and **delete all data** | `bun run stack:destroy` |

| Service | Port |
| --- | --- |
| platform (Next) | 3001 |
| api-platform | 3000 |
| api-auth | 3002 |
| Grafana | 3300 |
| Postgres | 5432 |
| Redis | 6379 |
| OTLP (gRPC / HTTP) | 4317 / 4318 |

Each API reads its own `.env` (validated by `.env.schema`). Both APIs need the **same**
`BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`, plus `DATABASE_URL`, `CORS_ORIGIN` and
`REDIS_URL`. api-platform also reads `PUBLIC_API_URL`, `STORAGE_DIR` (uploaded logos),
`TRIAL_DAYS` (free trial, default 30) and, optionally, `GEMINI_API_KEY` / `GEMINI_MODEL`.
WhatsApp goes through [D-API](https://d-api.cloud): set `DAPI_API_KEY` and `DAPI_PUBLISHABLE_KEY`
(and `PUBLIC_WEBHOOK_BASE_URL`, a public HTTPS address — on a laptop use a tunnel, D-API cannot call
`localhost`). Without them the messaging channel stays simulated.

| URL | What |
| --- | --- |
| http://localhost:3002/docs | api-auth OpenAPI (Better Auth endpoints, `/v1/me`, members, API keys) |
| http://localhost:3000/docs | api-platform OpenAPI (cookie, Bearer and `x-api-key` schemes; station endpoints) |
| `GET /health`, `GET /ready` | liveness / readiness (db + redis) on both APIs |
| http://localhost:3300 | Grafana — dashboard *OfertaHub APIs — SRE/RED* (`admin`/`admin`) |

### Try the API with curl

```bash
AUTH=http://localhost:3002/api/auth
API=http://localhost:3000
H=(-H 'content-type: application/json' -H 'origin: http://localhost:3001')

# 1. Sign up → the bearer token comes back in `set-auth-token`
TOKEN=$(curl -s -D - -o /dev/null "${H[@]}" -X POST $AUTH/sign-up/email \
  -d '{"email":"ana@mercadocentral.com","password":"correct-horse-battery","name":"Ana Souza"}' \
  | awk 'tolower($1)=="set-auth-token:" {print $2}' | tr -d '\r')

# 2. Create the market's organization and make it active
ORG=$(curl -s "${H[@]}" -H "authorization: Bearer $TOKEN" -X POST $AUTH/organization/create \
  -d '{"name":"Mercado Central","slug":"mercado-central"}' | jq -r .id)
curl -s "${H[@]}" -H "authorization: Bearer $TOKEN" -X POST $AUTH/organization/set-active \
  -d "{\"organizationId\":\"$ORG\"}" > /dev/null

# 3. Who am I? Then the account (free trial) and the stores
curl -s -H "authorization: Bearer $TOKEN" http://localhost:3002/v1/me | jq
curl -s -H "authorization: Bearer $TOKEN" $API/v1/account | jq
curl -s -H "authorization: Bearer $TOKEN" "$API/v1/stores?limit=20" | jq
```

Errors are always `application/problem+json` with `code`, `requestId` and `traceId`.

### The Totem station

1. In **Totens**, create the Totem, **Ativar Totem** (homologation license) and, in
   *Instalar no equipamento*, **Gerar código de instalação** (valid for 10 minutes).
2. On the device open `http://<server>:3001/totem`, paste the code and **Ativar este Totem**.
   The device keeps its own credential; no admin login on the Totem.
3. `/kiosk` shows the store's layout; every tap → answer → print is a journey counted in the
   Dashboard. For a real kiosk run Chrome/Edge in kiosk mode with silent printing
   (`--kiosk --kiosk-printing`) and a thermal printer set to 58 or 80 mm.

### Observability stack (`.infra/`)

`bun run infra:up` starts Postgres, Redis (AOF) and **Grafana LGTM** (OTel Collector + Tempo +
Prometheus + Loki + Pyroscope), provisioned from `.infra/`. Every response carries
`x-request-id` and `x-trace-id`; paste the trace id in **Explore → Tempo**.

### Tests

```bash
bun run verify             # require-tests → tooling tests → turbo boundaries → types + tests → biome
bun run test               # every workspace, no Docker (PGlite + in-memory storage)
bun run check-types
cd apps/api-platform && bun run test:integration   # needs infra:up + db migrated
```

See [.docs/README.md](.docs/README.md) for the standards and [.docs/contexts.md](.docs/contexts.md)
for the business rules of each area.

## UI Customization

- Design tokens and the OfertaHub theme: `packages/ui/src/styles/globals.css` and `themes.css`
  (preset `ofertahub`: `#078738` / `#0bb34b`)
- Shared primitives: `packages/ui/src/components/*`
- Add primitives: `npx shadcn@latest add <component> -c packages/ui`

```tsx
import { Button } from "@offer-hub/ui/components/button";
```

## Environment Configuration

Each app owns its environment schema in `.env.schema`. Varlock generates `src/env.ts` during
installation; run `bun run env:generate` after changing a schema. Commit schemas, keep secrets
in ignored env files or your deployment platform.

## Project Structure

```
offer-hub/
├── apps/
│   ├── platform/       # Front (Next.js): painel + estação do Totem (/totem, /kiosk)
│   ├── api-platform/   # API de negócio (Elysia) — src/modules/<área>/{routes,schemas,tag}
│   ├── api-auth/       # API de autenticação (Elysia, Better Auth)
│   └── docs/           # Site de documentação (Fumadocs)
├── packages/
│   ├── ui/             # shadcn/ui compartilhado e estilos
│   ├── auth/           # Better Auth para todas as APIs: plugins, permissões, contexto, macro
│   ├── http/           # Kit Elysia: envelopes, Problem JSON, paginação, health
│   ├── openapi/        # Documentação das APIs (Scalar/OpenAPI)
│   ├── redis/          # ioredis + armazenamento secundário
│   ├── telemetry/      # OpenTelemetry + evlog
│   ├── db/             # Schema Drizzle, migrações, PGlite para testes
│   ├── kernel/         # Erros, validação, CNPJ/CEP/telefone, datas de Brasília, cursor
│   ├── geo/            # CEP (ViaCEP) e CNPJ (BrasilAPI)
│   ├── ai/             # Modelo de texto (Gemini) atrás de uma porta
│   ├── storage/        # Arquivos (logos) atrás de uma porta
│   ├── store-network/  # Área: empresas e lojas
│   ├── kiosks/         # Área: Totens, layout, estação, impressões
│   ├── promotions/     # Área: promoções, importações, normalização, cupom
│   ├── crm/            # Área: contatos e listas
│   ├── communication/  # Área: boas-vindas, campanhas, conversas
│   ├── analytics/      # Área: fluxo da loja e indicadores
│   └── billing/        # Área: assinatura e teste grátis
```

## Available Scripts

- `bun run dev`: Start all applications in development mode
- `bun run build`: Build all applications
- `bun run dev:platform` · `dev:api-platform` · `dev:api-auth`: one app
- `bun run dev:memory`: both APIs without Docker (PGlite + in-memory sessions)
- `bun run check-types`: Check TypeScript types across all apps
- `bun run db:generate` · `db:migrate` · `db:push` · `db:studio`: database
- `bun run test` · `bun run verify`: tests and every gate
- `bun run infra:up` / `infra:down` / `infra:logs`, `bun run stack:*`: docker
- `bun run check`: Biome formatting and linting

## Database Migrations

Schema changes ship as versioned SQL in `packages/db/src/migrations/` (committed). `db:push` is
only for throwaway local databases.

1. Change the schema in `packages/db/src/schema/<area>/…`.
2. `cd packages/db && bun run db:generate --name <change>` → review `migration.sql`, commit it.
3. Apply: locally `bun run db:migrate`; in containers the **migrator** does it.

A test fails if the schema changes without a migration (`packages/db/src/migrate/migrations.test.ts`).

## Better Auth Schema Generation

After changing auth plugins or schema options, run `bun run auth:generate` from the project
root, diff `packages/db/.generated/auth-schema.ts` and port the changes into `schema/auth/*`.
