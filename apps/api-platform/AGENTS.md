# api-platform

API de negócio do OfertaHub, na porta 3000: lojas e empresas, Totens (e a API da estação `/v1/station/*`), promoções, contatos, campanhas, indicadores, conta e integrações. Cada módulo fica inteiro em `src/modules/<área>` e é montado por `<área>.module.ts`; as áreas são ligadas entre si em `src/areas.ts` (usado por `src/services.ts` e pelo `testing/platform-fixture.ts`). O que é do chamador ou do tenant (`/v1/me`, membros, API keys) é da api-auth.

`scripts/dev-memory-stack.ts` (`bun run dev:memory` na raiz) sobe api-auth + api-platform sem Docker.

Padrões e skills não moram aqui. Leia, na raiz do monorepo:

- `../../.docs/README.md`
- `../../.docs/architecture.md`
- `../../.docs/contexts.md` e `../../.docs/area-contracts.md`
- `../../AGENTS.md`
