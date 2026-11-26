# @offer-hub/billing

Assinatura da conta: teste grátis, plano e situação de acesso. O HTTP fica em `apps/api-platform/src/modules/billing`.

`src/core/<módulo>/` tem regras, schemas e services; `src/core/ports.ts` declara repositórios, unidade de trabalho e o que a área pede às outras (pela public API delas). Implementações em `src/infra`, fakes e suítes de contrato em `src/testing`.

Padrões e skills não moram aqui. Leia, na raiz do monorepo:

- `../../.docs/README.md`
- `../../.docs/contexts.md` (regras desta área)
- `../../.docs/testing.md`
- `../../AGENTS.md`
