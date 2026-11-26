# worker

Jobs em segundo plano do OfertaHub: sincronização automática do Sysmo e outros
consumidores. Sem rota HTTP. Sobe com `bun run dev` (ou o serviço `worker` no
Compose). As regras ficam nos packages de área; aqui só o timer e o wiring.

Padrões e skills não moram aqui. Leia, na raiz do monorepo:

- `../../.docs/README.md`
- `../../.docs/architecture.md`
- `../../.docs/contexts.md`
- `../../AGENTS.md`
