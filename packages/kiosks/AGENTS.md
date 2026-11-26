# @offer-hub/kiosks

Totens: cadastro e licença, layout da tela, pareamento do equipamento (estação) e jornadas de impressão. O HTTP fica em `apps/api-platform/src/modules/kiosks`.

`src/core/<módulo>/` tem regras, schemas e services; `src/core/ports.ts` declara repositórios, unidade de trabalho e o que a área pede às outras (pela public API delas). Implementações em `src/infra`, fakes e suítes de contrato em `src/testing`.

Padrões e skills não moram aqui. Leia, na raiz do monorepo:

- `../../.docs/README.md`
- `../../.docs/contexts.md` (regras desta área)
- `../../.docs/testing.md`
- `../../AGENTS.md`
