# Business areas (OfertaHub)

How business rules are organized. Platform packages and the API are in
[architecture.md](architecture.md); tests in [testing.md](testing.md); screens in
[standards.md](standards.md). The MVP this product was rebuilt from is described in
[mvp-domain-spec.md](mvp-domain-spec.md) (tables, RPCs, rules, verbatim messages) and
[mvp-screens-spec.md](mvp-screens-spec.md) (every screen, field and text). When this file and
the MVP disagree, **this file wins** — the differences are deliberate and listed in
[What changed from the MVP](#what-changed-from-the-mvp).

## The product in one paragraph

A retailer (supermarket, "mercado") publishes its **daily offers** (Promoções) per store. A
**Totem** (kiosk) inside the store shows a call to action; the customer taps it, answers
"Gostaria de receber as ofertas diárias em primeira mão?" (SIM / NÃO / JÁ SOU CADASTRADO),
optionally leaves name + WhatsApp + consent, and the Totem **prints the list of the day's
offers** on a thermal printer. Every print is a **journey** (impression). Captured people
become **contacts** (CRM) that receive a welcome message and **message campaigns**. The
**dashboard** compares impressions with the store's fiscal coupons (fluxo da loja) and shows
conversion, engagement by hour/day and recommended actions.

## One package per business area

A business area is **one subject, end to end**. Inside the package, each part of the subject
is a **module** (one folder) with its own types, rules, services and tables.

> **Naming.** "Organization" means only the **tenant**: the Better Auth organization (the
> retailer's account), `organizationId` / `organization_id` everywhere. The legal entities of
> the retailer are **companies** (Empresas) in `store-network`. No package, module, type or
> span outside `auth` is named `organization`.

## Area map

| Package | Modules | Screens (menu) | Tables |
| --- | --- | --- | --- |
| `store-network` | `companies` · `stores` (incl. opening hours, brand colors, logo) | Lojas › Lojas, Empresas; Configurações › Geral | `companies`, `stores` |
| `kiosks` | `kiosks` (cadastro, licença/habilitação) · `layouts` (identidade visual) · `stations` (pareamento, instalação, credencial do equipamento) · `journeys` (impressões e respostas) | Totens; Configurações › Totens; equipamento em `apps/totem` (Capacitor); preview `/totem` `/kiosk` no platform | `kiosks`, `kiosk_layouts`, `kiosk_pairing_codes`, `kiosk_installations`, `kiosk_journeys` |
| `promotions` | `promotions` (oferta publicada + itens, vigência, réplicas por loja) · `imports` (planilha, relatório ERP em PDF) · `normalization` (descrições e categorias, local + IA) · `erp` (conexão Sysmo e importação de promoções pela API) · `receipt` (cupom impresso) | Promoções | `promotions`, `promotion_items`, `erp_connections`, `erp_products` |
| `crm` | `contacts` · `lists` · `imports` | Clientes › Contatos, Listas | `contacts`, `contact_lists`, `contact_list_members` |
| `communication` | `welcome` (mensagem de boas-vindas por loja) · `campaigns` (`MessageCampaign`) · `conversations` (mensagens por contato, canal simulado) · `copywriting` (IA) | Clientes › Campanhas, painel de conversa; Configurações › Marketing | `welcome_messages`, `message_campaigns`, `messages` |
| `analytics` | `store-flow` (cupons fiscais por loja/dia) · `dashboard` (motor de indicadores, puro) · `performance` (por loja e por Totem) | Dashboard; cards de Lojas e Totens | `store_daily_flows` |
| `billing` | `subscriptions` (teste grátis, situação da conta, plano) | Configurações › Planos; bloqueio de conta | `subscriptions` |

Platform (no business rules): `kernel`, `db`, `http`, `auth`, `openapi`, `redis`, `telemetry`,
`ui`, `geo` (CEP via ViaCEP **and CNPJ via BrasilAPI**), `ai` (text/JSON model behind a port,
Gemini adapter, fake), `storage` (files such as store logos behind a port: local disk, memory).

### Same word, different things

| Screen | Type in code | What it is |
| --- | --- | --- |
| Promoção / Oferta | `Promotion` (+ `PromotionItem`) | named set of products with price and vigência, published per store |
| Campanha | `MessageCampaign` | message sent (simulated) to contacts of a store/list |
| Impressão | `Journey` | one tap on the Totem that ends in a print request, with the answer |
| Fluxo da loja | `StoreDailyFlow` | fiscal coupons of a store on a day (base of the print rate) |

Never a bare `Campaign` type, table or route segment.

## Rules per area

### store-network

- `Company`: `legalName` (Razão social), `tradeName` (Nome fantasia), `cnpj` (14 chars, numeric or
  alphanumeric 2026, stored unmasked, unique per organization), `email` and `whatsapp`
  **required**, `phone`, address (all optional: `zipCode`, `street`, `number`, `complement`,
  `neighborhood`, `city`, `state`), `status` `active|inactive`.
  A company with stores cannot be deleted (409, fix: delete or move the stores first).
- `Store`: belongs to an **active** company; `name` (Nome fantasia, required), `legalName`
  (required), `slug` (unique per organization, generated from the name, `loja` fallback,
  `-2`, `-3`… on collision), `cnpj` (optional, unique per organization when present),
  `phone`, `whatsapp`, address (optional), `logoUrl`, `primaryColor` (default `#078738`),
  `secondaryColor` (default `#0bb34b`), `openingHours` (7 days, Monday = 0; default open
  08:00–20:00; each open day needs `from < to`: "Informe abertura anterior ao fechamento para
  cada dia aberto."), `status` `active|inactive`, `timezone` (`America/Sao_Paulo`).
- A store is deleted only when **nothing references it** (no kiosks, promotions, contacts):
  the module asks the `StoreReferences` port (wired to the other areas' public APIs);
  otherwise 409 with fix "Inative a loja: ela mantém o histórico."
- CNPJ lookup (`geo`) fills legal name, trade name, phone and address — never WhatsApp/e-mail.
- Events: `company.created|updated|status_changed|deleted`, `store.created|updated|status_changed|deleted`.

### kiosks

- `Kiosk`: `storeId` (active store), `name`, `printerModel` (`Epson TM-T20X` default, `Elgin i9`,
  `Bematech MP-4200 TH`), `screenInches` (default 15.6), `orientation` `vertical|horizontal`
  (the UI is always rendered vertical 9:16), `paperWidth` 58|80 (default 80).
- Status: `pending_activation` (born like this, **no code**) → `active` (habilitado: license
  `plan` `monthly|annual` + `paymentMethod` `pix|credit_card|debit_card`, homologation, no real
  charge; generates the permanent `code`, 10 uppercase hex chars, unique) → `inactive` ↔ `active`.
  Delete only while `pending_activation`; otherwise inactivate (409 with fix).
- **Layout** (`KioskLayout`): per store (default, `kioskId = null`) and optionally per kiosk:
  `layout` `classic|minimal|contrast`, `title` (≤48, default "OFERTAS DO DIA"), `message` (≤160,
  default "Confira as ofertas que preparamos para você."), `buttonLabel` (≤48, default
  "IMPRIMIR OFERTAS"), `primaryColor`, `secondaryColor`, `logoUrl`. Resolution: kiosk row →
  store default row → store branding → built-in defaults (field by field).
- **Station** (physical device): an admin generates a **pairing code** for an `active` kiosk
  (32 uppercase hex chars, only its SHA-256 stored, valid **10 minutes**, one per kiosk,
  regenerating replaces it). The device sends `{code, installationId (uuid), secret (64 hex)}`;
  the installation is stored with `sha256(secret)`; one installation per kiosk; the same device
  re-activating is idempotent; another device → 409 "Totem já vinculado. Libere o equipamento
  pelo administrativo."; used code → 409 "Código de instalação já utilizado."; expired/unknown
  → 400 "Código de instalação inválido ou expirado. Gere outro no administrativo.".
  "Liberar para troca de equipamento" deletes the installation and the pairing code.
  Every station call authenticates with headers `x-station-id` + `x-station-secret`; kiosk,
  store and account must be active, else 401 "Estação não autorizada. Confira o vínculo no
  administrativo.". Every snapshot is a heartbeat (`lastSeenAt`, `appVersion`).
  The physical app is **`apps/totem`** (Next.js static export + Capacitor); shared
  UI/client is `@offer-hub/ui` + `@offer-hub/kiosk-station`. The platform keeps
  `/totem` and `/kiosk` for activation preview and admin simulation only.
- **Journey** (`kiosk_journeys`): id is generated by the device (UUID, idempotency key);
  `origin` `station|simulation`; `choice` `yes|no|registered` written **once**; `requestedAt`,
  `answeredAt`; `categories` snapshot `[{name, items}]` of the offers printed; `contactId`,
  `newContact`; `printStatus` `submitted|failed|unknown` (once `submitted` it never goes back).
  - No offers today → 409 "A loja não possui ofertas vigentes para imprimir."
  - `yes` requires name (3–80 chars), WhatsApp (11 digits, mobile) and consent: "Confira nome,
    WhatsApp e consentimento."; it calls `crm.registerFromKiosk`; when the number already
    exists **in that store** the choice is stored as `registered` (not a new contact).
  - Simulation journeys come from an admin session (`kiosk:read`), use the store's layout and
    offers, may point to a kiosk of that store ("Totem não pertence à loja da simulação.") and
    create contacts with source `simulation`.
- Events: `kiosk.created|updated|activated|status_changed|deleted`, `kiosk.installation_activated|released`,
  `journey.recorded`, `journey.answered`.

### promotions

- `Promotion` (one store each): `storeId`, `groupId` (same for the copies published together),
  `name` (≥3), `startsOn` ≤ `endsOn` (dates), `enabled`, `disabledAt`, `source`
  `manual|spreadsheet|erp_report|erp_api`, items (≥1, ≤ 500; manual creation offers 1–99 blank rows).
- `PromotionItem`: `position`, `sku`, `originalDescription` (as it came from the ERP/sheet),
  `description` (OfertaHub text), `category` — closed list
  `acougue|bebidas|hortifruti|padaria|mercearia|limpeza|frios_laticinios|bombonieri|outros`
  (labels Açougue, Bebidas, Hortifruti, Padaria, Mercearia, Limpeza, Frios e Laticínios,
  Bombonieri, Outros) — `priceCents` (integer > 0), `unit` (uppercase, default `UN`).
- **Status** (computed with the **store's local date**, Brasília): `pending` = `approval =
  pending` (Sysmo sync, not printable yet); `active` = approved, enabled and
  `startsOn ≤ today ≤ endsOn`; `scheduled` = approved, enabled and `startsOn > today`;
  `inactive` = approved and expired or disabled. Tabs: Pendentes / Ativas / Programadas /
  Inativas. Inactive ones stay saved until deleted (no automatic cleanup).
- **Publish** to N stores (or all) in **one transaction**: one `Promotion` per store, same
  `groupId`. **Edit + replicate**: saving with selected stores updates this record and creates or
  updates the copy of the same `groupId` in each selected store; each copy is independent
  afterwards; the original stays in its store.
- **Disable** (Inativar) / **Enable** (Reativar, requires new `startsOn`/`endsOn`: "A data final
  não pode ser anterior à inicial.") / **Delete** (hard delete, confirmation in the UI).
- **Imports**: spreadsheet rows (`.xlsx`, `.xls`, `.csv`; template columns
  `CODIGO | DESCRICAO | SETOR | PRECO | UNIDADE`, header match is accent/case-insensitive:
  description `desc|produto|item|nome`, price `preco|valor|oferta`, sku `sku|cod`, unit
  `unid|und|medida`, sector `setor|categoria|depart`); price parsing accepts `R$ 1.234,56`;
  rows without description dropped; category from the sector when it matches a category
  (accent/case-insensitive) else guessed by keywords (default Mercearia). ERP report (PDF)
  goes to the `ReportReader` port (AI) and is post-processed by pure rules
  (`cleanPromotionName`, drop items without description or price ≤ 0, drop empty promotions).
- **Normalization**: `DescriptionNormalizer` port (AI) with the **local normalizer** as
  fallback (abbreviation dictionary + Title Case). The AI receives only `sku`, `description`
  and current category; **sku, original description, price and unit always come from the
  original**; category accepted only from the closed list.
- **Receipt**: pure function → HTML for 58/80 mm (`OFERTAS DE HOJE`, date line, categories in
  order of first appearance, `R$ 0,00/un`), HTML-escaped.
- **ERP (Sysmo HubIntegrações)** — module `erp`. One `erp_connections` row per organization:
  base URL (`…/sysmo-integrador-api/api/integradorService`), user, password **encrypted**
  (AES-GCM, key derived from `BETTER_AUTH_SECRET`; never returned, `hasPassword` only),
  `partnerKey` (default `sysmo`, sent as `partner_key`), `enabled`, and the store ↔ Sysmo
  company (`empresa`) codes (unique both ways, active stores only). Calls are `POST
  <baseUrl>/<servico>.<metodo>` with Basic auth. Import (`hubpromocao.listar_promocoes`,
  period ≤ 31 days, ≤ 20 pages of 100): only linked stores count; price = promotional, else
  regular − discount %, else first quantity band; items ≤ 0 dropped; stores with identical
  prices share one entry (`storeIds`); descriptions/unit/department from
  `hubprodutos.consultar_produto` (6 at a time, cached 7 days in `erp_products`; the first
  ERP failure stops the reading and returns a `warning`, the item keeps `PRODUTO <código>`).
  Manual import still saves nothing until the user publishes (`source: erp_api`). The
  **worker** (`apps/worker`) every 30 minutes (and sooner when `sync_requested_at` is set
  on save) syncs each ready organization in parallel against its own Sysmo API, writing new
  offers as `approval: pending`, `enabled: false`, with `external_code` = Sysmo code
  (unique per org+store). Pending copies update on the next sync; approved ones are left
  alone. Approve: `POST /v1/promotions/:id/approve` (`promotion:update`) enables the whole
  group. Reject: delete. Errors: 409 `erp_not_configured|erp_disabled|erp_no_stores`; 422
  `erp_unauthorized`; 502 `erp_unavailable|erp_rejected|erp_invalid_response`; 504
  `erp_timeout`. Permission `integration:read|update` (owner/admin; not members, not API
  keys); the import needs `promotion:create`.
- Public API: `activeOffers(org, storeId, date)`, `activeSummary(org, storeIds, date)`,
  `countByStore(org, storeId)`.
- Events: `promotion.published` (per group), `promotion.updated`, `promotion.disabled`,
  `promotion.enabled`, `promotion.approved`, `promotion.deleted`, `erp_connection.saved`
  (no password).

### crm

- `Contact`: `storeId`, `name` (3–80), `whatsapp` (11 digits, unique per **store** among
  non-deleted contacts), `consent` + `consentAt`, `source` `kiosk|simulation|import|manual`
  (Origem: Totem, Simulação Totem, Importação, Manual), `status` `active|inactive`, `tags`
  (≤ 20, each ≤ 40), `notes` (≤ 1000), `lastMessageAt`, soft delete (`deletedAt`).
- Tabs: Todos · **Novos** (created in the last **72 h**, "aguardando boas-vindas") · Ativos
  (active and not new) · Inativos. Summary: total, new72h, active, consent.
- Bulk: inactivate, delete (soft), add to list (existing or new).
- `ContactList`: `name` (1–120, unique per organization among non-archived), `description`
  (≤500), members (a contact can be in many lists), archive = delete.
- Import (`NOME | WHATSAPP | TAGS`; also `Nome`, `TELEFONE`; tags split by `, ; |`): rows need a
  name and a valid number; duplicates in the store are updated (tags merged) instead of
  duplicated; source `import`, consent true.
- Public API: `registerFromKiosk`, `audience(org, {storeId?, listId?})` (active + consent),
  `touchLastMessage`, `newContacts(org, {storeIds, from, to})`, `baseCount(org, storeIds, until)`,
  `countByStore`.
- Events: `contact.registered|updated|status_changed|deleted|imported`, `contact_list.*`.

### communication

- `WelcomeMessage` per store: body with `[NOME]` and `[LOJA]` placeholders, default "Olá
  [NOME], agradecemos pela visita no [LOJA] e ficamos felizes que você queira receber nossas
  ofertas em primeira mão. Em breve você receberá as ofertas." (≤ 1000). Not sent
  automatically while there is no real channel.
- `MessageCampaign`: `name`, `storeId?` (null = all stores), `listId?`, `body` (≤ 4096),
  status `draft → scheduled → sent` / `draft → sent` / `scheduled → canceled`; `scheduledAt`
  in the future; sending targets `crm.audience` (active + consent) through the `MessageChannel`
  port (**simulated** channel today: messages are recorded as `sent`); `recipientsCount`.
  Due scheduled campaigns are processed by `processDue(now)` (timer in api-platform).
- `Message` (conversation): `contactId`, `direction` `outbound|inbound`, `kind`
  `manual|welcome|campaign`, `campaignId?`, `body`, `status`
  `queued|sent|delivered|read|failed|received`, `aiGenerated`. Manual message from the panel →
  `queued`.
- Copywriting (AI): improve the welcome message (keep `[NOME]`/`[LOJA]` exactly, never invent
  offers, prices or dates) and write campaign copy from a context (≤ 6000 chars; short
  WhatsApp text, asterisks for bold, few emojis, ends inviting to the store).

### analytics

- `StoreDailyFlow`: one value per store/day (integer ≥ 0); saving **replaces**, never sums.
- Dashboard engine (pure, table-driven tests) over facts from the other areas' public APIs:
  impressions, new contacts (origin `all` → source kiosk/simulation **or** linked to a `yes`
  journey; a specific origin → only contacts linked to `yes` journeys of that origin),
  conversion = new contacts ÷ impressions, without registration (`no`), already registered
  (`registered`), print-flow rate = impressions ÷ Σ coupons (only when every store × day has a
  value and the sum > 0; may exceed 100%), active offers today (+ items), monitored stores,
  kiosks `active/total`, contacts base until the end of the period; variation vs the previous
  period of the same length (`Novo movimento`, `Sem variação`, `Estado atual`); daily
  evolution; funnel (impressions → answered → accepted → new contacts); behavior donut (yes,
  registered, no, no answer); hours 0–23 (Brasília); store × weekday heatmap (top 6 stores);
  store ranking; up to 4 insights (store without offers, inactive kiosk, peak hour, leader).
  Period ≤ 366 days. Origins: `all`, `station` (Totens físicos), `simulation`.
- CSV export: `Loja;Impressões;Novos cadastros;Ofertas vigentes` (UTF-8 BOM, `;`).

### billing

- `Subscription` per organization, created on first access: plan `trial` (30 days by default,
  `TRIAL_DAYS`), `monthly`, `annual`; status `trialing|active|suspended|canceled`; effective
  access `trial_expired` when trialing past `trialEndsAt`.
  Login screen messages: "Seu período gratuito de 30 dias terminou. Em breve você poderá ativar
  seu plano por esta tela." / "Esta conta está suspensa. Entre em contato com a equipe OfertaHub."
- Stations of an account without access stop operating (401).

## Talking to other areas

| Consumer | Needs | Provider (public API) |
| --- | --- | --- |
| `store-network` | can a store be deleted? | `kiosks.countByStore`, `promotions.countByStore`, `crm.countByStore` (port `StoreReferences`) |
| `kiosks` | store branding / active | `store-network` directory (`findStore`) |
| `kiosks` | offers to print | `promotions.activeOffers` |
| `kiosks` | register a contact | `crm.registerFromKiosk` |
| `kiosks` | account can operate | `billing.hasAccess` |
| `communication` | audience, touch last message, contact + store names | `crm` public API, `store-network` directory |
| `analytics` | journeys, contacts, offers, stores, kiosks | `kiosks.journeyFacts` + `kiosks.list`, `crm.newContacts` + `crm.baseCount`, `promotions.activeSummary`, `store-network` directory |

Every consumer declares the port it needs in its own `core/ports.ts` (only the methods it
uses); `apps/api-platform/src/services.ts` wires the provider. Areas never read each other's
tables.

## Package layout

Same as every area (see [architecture.md](architecture.md#repository-layout)):

```
packages/<area>/
  package.json        "@offer-hub/<area>"; exports "." (core), "./module", "./infra", "./testing"
  turbo.json          { "tags": ["context"] }
  bunfig.toml         coverage (core 100%, rest 90%)
  src/
    core/<module>/    <entity>.ts · <entity>.schemas.ts · <entity>.service.ts (+ *.test.ts)
    core/ports.ts · core/public-api.ts · core/index.ts
    infra/            repositories/ · mappers.ts · unit-of-work.ts · index.ts
    module.ts         create<Area>Module(deps)
    testing/          in-memory.ts · fixtures.ts · *.contract.ts
```

## What changed from the MVP

| MVP | OfertaHub |
| --- | --- |
| Supabase RPCs, RLS, `has_company_access` | Better Auth organization (tenant) + permissions per route; every query filtered by `organization_id` |
| one admin per company | many members per organization, roles owner/admin/member |
| sign-up with temporary password + "primeiro acesso" | sign-up chooses the password; the organization (Nome do mercado) is created right away; trial starts on first access |
| store/company real cascade delete | delete only without references; otherwise inactivate |
| WhatsApp stored masked or digits | always 11 digits, masked only on screen |
| replica id = md5(source:store) | replicas linked by `groupId` |
| Totem must have a permanent code for the station | the station is linked to the kiosk id; the code is only the license id |
| spreadsheet sector match case-sensitive | accent/case-insensitive |
| contacts import without dedupe | dedupe by WhatsApp within the store |
| campaigns processed when the Clientes page opens | `processDue` timer in api-platform |
| "Conversão/Recorrência hoje" from a legacy table in browser time | from journeys in Brasília time |
