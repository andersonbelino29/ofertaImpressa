# @offer-hub/store-network

Área de empresas e lojas (menu Lojas › Lojas, Empresas): empresas (razão social, CNPJ, contatos) e lojas (endereço, identidade visual, logo, horário de funcionamento). O HTTP fica em `apps/api-platform/src/modules/store-network`. Não confunda com a organização do Better Auth, que é o tenant (a conta do mercado) e fica em `@offer-hub/auth`.

`src/core/<módulo>/` (`companies/`, `stores/`) tem regras, schemas e services; `src/core/ports.ts` declara repositórios, unidade de trabalho e `StoreReferences` (o que as outras áreas apontam para uma loja); `src/core/public-api.ts` é o `StoreDirectory` usado por Totens, promoções, contatos, campanhas e indicadores. Implementações em `src/infra`, fakes e suítes de contrato em `src/testing`.

Padrões e skills não moram aqui. Leia, na raiz do monorepo:

- `../../.docs/README.md`
- `../../.docs/contexts.md`
- `../../.docs/testing.md`
- `../../AGENTS.md`
