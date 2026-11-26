# api-platform

API de negócio do OfertaHub (porta 3000): lojas e empresas, Totens (e a API da estação), promoções, contatos, campanhas, indicadores, conta e consultas de CEP/CNPJ (`/v1/geo`).
Referência interativa em `http://localhost:3000/docs`; guias de uso em `apps/docs`.

## Rodar localmente

```bash
bun run infra:up                 # Postgres, Redis e Grafana LGTM (Tempo, Loki, Prometheus)
bun run db:migrate               # aplica as migrações
bun run dev:api-auth             # :3002 — login, /v1/me, membros, API keys
bun run dev:api-platform         # :3000
bun run dev:platform             # :3001 — front
```

Consultas de CEP (ViaCEP) e CNPJ (BrasilAPI) não precisam de chave.

## Testes

```bash
bun run test                     # unitários + rotas (PGlite), com o coverage-gate
bun run test:integration         # Postgres real (infra:up + migração): inclui a prova do trace
```

## Achar uma requisição: trace no Tempo, logs no Loki

Toda resposta (inclusive erro) traz `x-request-id` e `x-trace-id`; o front mostra os dois no
toast de erro como **código de suporte** (`requestId · traceId`).

1. Abra o Grafana: `http://localhost:3300` (admin/admin) → **Explore**.
2. **Trace**: datasource **Tempo** → *TraceQL* → cole o `traceId`. Criar uma loja mostra
   `POST /v1/stores` (SERVER) → `store_network.uow` → `pg-pool.connect`,
   `pg.query:BEGIN`, `SELECT`, `INSERT`, `COMMIT`. Se o front enviou `traceparent`, o trace é o
   mesmo do clique no navegador.
3. **Logs**: datasource **Loki**:

   ```logql
   {service_name="platform-api"} | requestId="<requestId>"
   {service_name="platform-api"} | trace_id="<traceId>"
   {service_name="platform-api"} | operation="store.create" | outcome="failure"
   ```

   Cada requisição gera um *wide event* com `operation`, ids da entidade, `outcome`,
   `error_code` e CNPJ mascarado. Auditoria (criar, editar, mudar status e excluir lojas e
   redes) sai no mesmo pipeline, com o campo `audit`.
4. Em desenvolvimento os mesmos eventos ficam em `.evlog/logs` (skill `analyze-logs`).

O app carrega os módulos depois de `instrumentation.ts` (import dinâmico em `src/index.ts`): o
Bun avalia o `pg` (CommonJS) ao ligar os imports estáticos, antes da instrumentação, e os spans
do Postgres se perderiam.
