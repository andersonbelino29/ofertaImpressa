# Padrões do OfertaHub

Índice para agentes e pessoas. **Leia o arquivo do assunto antes de alterar código.**

| Assunto | Onde |
| --- | --- |
| **Visão de pastas do projeto inteiro** (onde fica cada coisa) | [architecture.md › Repository layout](architecture.md#repository-layout) |
| Pacotes de plataforma, API, auth, OpenAPI, observabilidade | [architecture.md](architecture.md) |
| Áreas de negócio (lojas, Totens, promoções, contatos, campanhas, indicadores, assinatura): regras, mapa de áreas e módulos, o que mudou em relação ao MVP | [contexts.md](contexts.md) |
| O que uma área oferece à outra (public APIs, endpoints e componentes compartilhados) | [area-contracts.md](area-contracts.md) |
| O MVP que originou o produto: tabelas, regras, mensagens e telas, texto a texto | [mvp-domain-spec.md](mvp-domain-spec.md) · [mvp-screens-spec.md](mvp-screens-spec.md) |
| Testes: o que testar, ferramentas, cobertura e travas | [testing.md](testing.md) |
| UI: menu, pastas de feature, listas, formulários, erros | [standards.md](standards.md) |
| Skills | [.agents/skills](../.agents/skills) e [.claude/skills](../.claude/skills) |

`.agents/skills` é a fonte. `.claude/skills` aponta para as mesmas skills, para o Claude Code descobrir. Edite a skill em `.agents/skills/<nome>/SKILL.md`.

Cada app e pacote tem um `AGENTS.md` curto com o papel daquele workspace. O `CLAUDE.md` ao lado só importa esse arquivo e os padrões em `.docs`. Não duplique padrão dentro do app.

## Como trabalhar (vale para qualquer tarefa)

1. Leia o doc do assunto e as skills da tabela abaixo.
2. Confirme a API da biblioteca **na versão instalada** (tipos em `node_modules`) antes de usar.
3. Escreva o código **com os testes juntos** ([testing.md](testing.md)). Bug corrigido começa por um teste que falha.
4. Rode `bun run verify` (tipos, testes, cobertura, arquivos sem teste e Biome). Falhou = não terminou.
5. No relatório: arquivos alterados, testes criados, saída do `verify` e decisões tomadas.

Proibido: `.skip`/`.todo`, apagar teste, baixar limite de cobertura, desativar regra do Biome para passar.

## Onde fica cada coisa (resumo)

- **Um assunto = um package de área**, inteiro: `kiosks` (Totens, layout, pareamento, impressões), `promotions` (ofertas, importações, normalização, cupom), `crm` (contatos e listas), `communication` (boas-vindas, campanhas, conversas). O mapa completo está no [contexts.md](contexts.md).
- **Dentro da área, um módulo por parte do assunto** (`kiosks/src/core/stations/`, `promotions/src/core/imports/`). Parte nova de um assunto existente é **módulo**, não package.
- **"Organization" é só o tenant** (Better Auth, `organizationId`): a conta do mercado. Empresas e lojas são o package `store-network`.
- **"Campanha" nunca sozinha no código**: `MessageCampaign`; oferta publicada é `Promotion`; impressão no Totem é `Journey`.
- **Áreas não leem tabela umas das outras**: pedem pela `public-api` ([area-contracts.md](area-contracts.md)) ou reagem a eventos.

## Quando abrir uma skill

| Skill | Abra quando |
| --- | --- |
| `turborepo` | `turbo.json`, pipeline, cache, filtro, variável de ambiente, boundaries |
| `elysiajs` | rota, plugin, macro ou app Elysia; testes de rota |
| `better-auth-best-practices` | servidor, cliente, sessão ou plugin do Better Auth |
| `better-auth-security-best-practices` | rate limit, CSRF, cookie, segredo, origem confiável |
| `email-and-password-best-practices` | login, cadastro, magic link, senha |
| `shadcn` | componente de UI, `components.json`, composição visual |
| `vercel-react-best-practices` | performance de React ou Next.js |
| `vercel-composition-patterns` | componente composto, prop booleana, contexto |
| `next-dev-loop` | conferir uma tela no `next dev` |
| `next-cache-components-adoption` | ligar Cache Components |
| `next-cache-components-optimizer` | deixar o primeiro paint útil |
| `next-partial-prefetching-adoption` | Partial Prefetching |
| `web-design-guidelines` | revisão de acessibilidade ou UX |
| `analyze-logs` | ler `.evlog/logs` |
| `review-logging-patterns` | revisar log, wide event e adoção do evlog |
| `build-audit-logs` | trilha de auditoria na aplicação |
