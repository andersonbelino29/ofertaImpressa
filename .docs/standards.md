# Padrões de produto

A arquitetura dos pacotes e da API está em [architecture.md](architecture.md), os contextos de negócio em [contexts.md](contexts.md) e os testes em [testing.md](testing.md). Isto aqui é o que as telas do `apps/platform` seguem.

## Idioma e texto

A interface usa next-intl. O padrão é `pt-BR`; `en` e `es` existem. Texto novo entra nos três arquivos em `apps/platform/messages`. Nome de pasta de feature fica em inglês. Rota pública fica em `app/`, com a URL que o usuário vê.

Menu, breadcrumb e título da página usam o mesmo nome. Nada de rótulo em inglês na tela ("Active Stores" → "Lojas ativas").

## Menu

O menu tem uma fonte única: `src/config/navigation.ts`. A sidebar, o breadcrumb e a busca ⌘K leem esse arquivo; nenhum componente tem lista própria de itens.

```ts
type NavItem = { title: string; href?: string; icon?: LucideIcon; badge?: { label: string; until?: string }; permission?: Permission; children?: NavItem[] };
type NavSection = { title: string; items: NavItem[] };
```

| Seção | Itens (submenus entre parênteses) |
| --- | --- |
| Menu principal | Dashboard · Promoções · Totens · Clientes (Contatos, Listas, Campanhas) · Lojas (Lojas, Empresas) |
| Administração | Usuários · Chaves de API · Configurações (Geral, Totens, Marketing, Usuários, Integrações, Segurança, Planos) |

- Submenu não leva ícone; ícones são do `lucide-react`.
- Item sem permissão **some** (não leva a 403); grupo vazio some inteiro. As permissões vêm de `/v1/me` (`usePermissions`).
- A busca ⌘K tem "Ir para…" (itens visíveis) e "Ações" (Nova promoção, Importar planilha de ofertas, Cadastrar loja, Cadastrar Totem, Buscar contato, Nova campanha, Simular Totem).
- As telas do Totem (`/totem`, `/kiosk`) ficam fora do menu, no grupo `(station)`, sem sidebar.

## Pastas de feature

A pasta segue o **menu**; a regra vem da **área** (package). Uma tela pode chamar mais de uma área.

| Menu | Feature | Área › módulo |
| --- | --- | --- |
| Dashboard | `dashboard` | `analytics › dashboard, store-flow` |
| Promoções | `promotions` | `promotions` |
| Totens | `kiosks` (+ `kiosks/station` para `/totem` e `/kiosk`) | `kiosks` |
| Clientes › Contatos, Listas | `customers/contacts` · `customers/lists` | `crm` (+ `communication › conversations, welcome`) |
| Clientes › Campanhas | `customers/campaigns` | `communication › campaigns` |
| Lojas › Lojas, Empresas | `stores/stores` · `stores/companies` | `store-network` (+ `analytics › performance`) |
| Administração › Usuários, Chaves de API | `admin/members` · `admin/api-keys` | `auth` |
| Configurações | `settings` | várias (empresa, horários, layout do Totem, boas-vindas, IA, segurança, plano) |
| (blocos reutilizados) | `analytics` · `billing` | `analytics › performance` · `billing` |

Na tela, os nomes seguem o que o usuário entende: **"Promoção"/"Oferta"** (o que é impresso), **"Campanha"** (mensagem para contatos), **"Impressão"** (uso do Totem), **"Fluxo da loja"** (cupons fiscais do dia).

Dentro de uma feature:

```
features/<grupo>/<feature>/
  api/          chamadas tipadas e query keys
  model/        tipos de tela, formatadores, labels de enum, filtros ↔ URL
  components/   componentes da feature
  pages/        composição das telas (a rota em app/ só renderiza a page)
```

## Onde fica cada componente

Componentizar o que se repete, no lugar mais baixo que não conhece o que não precisa:

| Tipo | Onde | Exemplos |
| --- | --- | --- |
| Visual, sem i18n nem dados do app | `packages/ui/src/components` | `DataTable`, `FacetedFilter`, `RowActions`, `ConfirmDialog`, `DescriptionList`, `EmptyState` |
| Do app, reutilizável por qualquer feature | `apps/platform/src/features/shell/<assunto>` | `list/` (estado da lista na URL, busca com debounce, `parseAsCsv`), `states/` (`ScreenError`, `ForbiddenState`, `SampleDataBadge`), `forms/` (`Panel`, `DiscardDialog`, `useFormGuards`), `access/usePermissions` |
| Cliente HTTP e erros | `apps/platform/src/lib/api` | `createApiClient`, `ApiError`, `useApiErrorToast` |
| Só de uma feature | `features/<grupo>/<feature>/components` | `StoreForm`, `DeleteStoreDialog` |

Antes de criar um componente numa feature, procure em `shell` e em `ui`. Se a segunda feature precisar dele, mova-o para lá no mesmo commit.

## Telas

- Listas usam `ListScreen` e `MetricCards` em `features/shell`. Os cards recebem os números (de uma rota `/summary`); a marcação do card não é copiada para a tela nova.
- Uma lista é cabeçalho, cards, `DataTable` e, se precisar, blocos extras. A página de criar usa `PageHeader` e não repete a faixa de cards.
- Tabelas usam `DataTable` e um `FacetedFilter` por campo. A paginação fica dentro do `DataTable` (cursor; tamanhos 12, 24 e 48). O detalhe está em `.cursor/rules/data-table.mdc`.
- **Filtros, ordenação e página ficam na URL** (`?search=&status=&sort=&cursor=`): o link é compartilhável e o voltar do navegador funciona. Busca com debounce de 300 ms.
- O breadcrumb da página fica no `PageHeader`. O header fixo não repete esse breadcrumb.
- Estado de carregamento usa skeleton no formato do conteúdo. Ao trocar filtro, a página anterior continua visível até a nova chegar.
- Estado vazio usa `EmptyState` de `@offer-hub/ui/components/empty-state`, com a ação principal quando o usuário pode executá-la.
- Erro de tela usa `ErrorState` de `@offer-hub/ui/components/error-state`. O 404 é o `not-found.tsx`, o 403 aparece quando o código chama `forbidden()`, e o 500 é o `error.tsx`.
- Botões de escrita aparecem só para quem tem a permissão (`usePermissions`, que lê `/v1/me` da api-auth). A API continua barrando.
- Todo cadastro tem **lista**, **visualizar** (`/<recurso>/[id]`, somente leitura, com as ações no cabeçalho) e **editar** (`/<recurso>/[id]/edit`). O nome na lista leva ao visualizar; o menu ⋯ (`RowActions`) tem Visualizar, Editar, mudança de status e, por último e separada, Excluir.
- Toda ação destrutiva (excluir, descartar) pede confirmação com o `ConfirmDialog` (`variant="destructive"`), com título que nomeia o registro e o efeito. O 409 da API (registro com histórico) vira toast com o `fix`.

## Dados e erros

- Chamadas à API passam pelo cliente da feature (`api/`), com `credentials: "include"`, `traceparent` e `x-request-id` em toda requisição (ver architecture.md › Observability).
- Cache e invalidação com TanStack Query: query keys por filtro; criar, editar ou mudar status invalida a lista e o `summary`.
- A resposta de erro é Problem JSON. O cliente converte em `ApiError` tipado:
  - `invalid_input` com `errors[]` → erro no campo correspondente do formulário;
  - `conflict` → erro no campo responsável quando dá para saber (ex.: código duplicado → campo Código), senão toast;
  - demais → toast com `title`, `fix` e o **código de suporte** (`requestId` · `traceId`) com botão de copiar.
- Dinheiro em centavos na API; formatação só na tela (`Intl`, `pt-BR`).

## Formulário e tema

Labels de formulário usam `formFieldLabelClass`, em sentence case. Controles ficam com `h-8`. O tema padrão é o preset `ofertahub` (verde `#078738`, apoio `#0bb34b`, as cores do MVP), com radius `sm`. As cores de cada loja (cor principal e de apoio) valem só nas telas do Totem e nas prévias.

- react-hook-form + zod. O schema é o mesmo do contexto (`core/schemas.ts`) quando o bundle permite; senão, uma cópia com teste que compara as duas.
- Erro aparece **depois** de o usuário sair do campo ou ao salvar, nunca ao abrir a tela. Campo vazio mostra placeholder, não valor zero.
- Máscaras e validação no cliente com a mesma regra do servidor (CNPJ, CEP, telefone): importe a regra do `kernel` ou do contexto, não reescreva. O CNPJ aceita o formato alfanumérico (2026).
- Metas em série (mensais) são informadas como plano — valor inicial + % de crescimento + período — e o formulário mostra a prévia calculada (`planMonthlyTargets`).
- "Descartar" ou sair com alterações pede confirmação. `Ctrl/Cmd+S` salva.
- Não existe autosave a menos que esteja implementado; não exiba texto de "salvo automaticamente".

## IA nas telas

- A IA só **sugere texto**: normaliza descrições de produtos (Promoções), lê o relatório do ERP em PDF, melhora a mensagem de boas-vindas e escreve a copy de campanhas. Nada é publicado ou enviado sem o usuário confirmar no mesmo formulário.
- Preço, unidade e código do produto nunca passam pela IA; `[NOME]` e `[LOJA]` são preservados.
- Sem `GEMINI_API_KEY`, a normalização usa o normalizador local (com aviso) e os botões de IA mostram "IA não configurada…". Configurações › Integrações mostra o estado.

## Telas de exemplo e dados de outros contextos

- Salvar de tela que ainda é exemplo continua exemplo: toast e volta para a lista. Não invente persistência.
- Tela real mostra **só dado real**. Se um bloco depende de um contexto que ainda não existe (ex.: faturamento realizado, que é de `sales`/`analytics`), mostre o que o banco já tem com rótulo honesto (ex.: "Meta de faturamento", da soma das metas) ou não mostre o bloco. Não use mock nem selo de "dados de exemplo" em tela real.

## Testes de tela

Seguem [testing.md](testing.md): `model/` e `api/` com Vitest (90%), componentes com Testing Library (70%) cobrindo formulário, tabela e os estados vazio, erro e sem permissão.
