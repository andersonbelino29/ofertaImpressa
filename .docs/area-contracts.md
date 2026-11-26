# Contracts between areas

The exact shapes one area offers to another. Providers implement them in
`packages/<area>/src/core/public-api.ts` (and the HTTP ones in api-platform);
consumers declare only what they use in their own `core/ports.ts` (structurally
compatible) and test with fakes. `apps/api-platform/src/services.ts` wires them.
Rules and vocabulary: [contexts.md](contexts.md).

All dates on the wire are ISO strings; `day`/`date` values are `YYYY-MM-DD`
(store's local date, Brasília). Money is integer cents. WhatsApp is 11 digits.

## Public APIs (TypeScript, in-process)

### store-network → everyone

```ts
export type StoreSummary = {
	id: string;
	companyId: string;
	name: string;            // nome fantasia
	legalName: string;
	slug: string;
	status: "active" | "inactive";
	primaryColor: string;    // #RRGGBB
	secondaryColor: string;
	logoUrl: string | null;
	timezone: string;        // America/Sao_Paulo
	city: string | null;
	state: string | null;
};

export interface StoreDirectory {
	findStore(organizationId: string, storeId: string): Promise<StoreSummary | null>;
	findStores(organizationId: string, ids: string[]): Promise<StoreSummary[]>;
	listActive(organizationId: string): Promise<StoreSummary[]>; // by name
}
```

store-network consumes (port `StoreReferences`, wired to kiosks + promotions + crm):

```ts
export interface StoreReferences {
	countByStore(organizationId: string, storeId: string): Promise<number>;
}
```

### promotions → kiosks, analytics

```ts
export type PrintableItem = {
	description: string;
	category: string;        // label: "Açougue", "Frios e Laticínios"…
	priceCents: number;
	unit: string;            // "KG", "UN"…
};

export type PrintableOffers = {
	promotions: number;      // active promotions of the store on `date`
	items: PrintableItem[];  // every item of them, receipt order
	categories: { name: string; items: number }[]; // order of first appearance
	receiptHtml: string;     // full HTML document for the thermal printer
	/** Changes whenever the printable content changes (to detect "ofertas atualizadas"). */
	fingerprint: string;
};

export interface OfferCatalog {
	printableOffers(
		organizationId: string,
		storeId: string,
		date: string,
		paperWidth: 58 | 80,
	): Promise<PrintableOffers>;
	/** One entry per requested store (zeros included). */
	activeSummary(
		organizationId: string,
		storeIds: string[],
		date: string,
	): Promise<{ storeId: string; promotions: number; items: number }[]>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
}
```

### crm → kiosks, communication, analytics, store-network

```ts
export type RegisterFromKioskInput = {
	storeId: string;
	name: string;
	whatsapp: string;        // 11 digits (the kiosk already validated)
	consent: true;
	source: "kiosk" | "simulation";
};

export type AudienceMember = {
	contactId: string;
	storeId: string;
	name: string;
	whatsapp: string;
};

export interface ContactDirectory {
	/** Existing non-deleted contact of the same store → `created: false`. */
	registerFromKiosk(
		organizationId: string,
		input: RegisterFromKioskInput,
	): Promise<{ contactId: string; created: boolean }>;
	/** Active, with consent, not deleted. `storeId` null = all stores. */
	audience(
		organizationId: string,
		query: { storeId?: string | null; listId?: string | null },
	): Promise<AudienceMember[]>;
	findContacts(organizationId: string, ids: string[]): Promise<AudienceMember[]>;
	touchLastMessage(organizationId: string, contactIds: string[], at: Date): Promise<void>;
	/** Not deleted, created in [from, to]. */
	newContacts(
		organizationId: string,
		query: { storeIds?: string[]; from: Date; to: Date },
	): Promise<{ id: string; storeId: string; source: "kiosk" | "simulation" | "import" | "manual"; createdAt: Date }[]>;
	/** Not deleted, created up to `until`. */
	baseCount(organizationId: string, query: { storeIds?: string[]; until: Date }): Promise<number>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
}
```

### kiosks → analytics, store-network

```ts
export type KioskSummary = {
	id: string;
	storeId: string;
	name: string;
	code: string | null;
	status: "pending_activation" | "active" | "inactive";
	lastSeenAt: Date | null;
};

export type JourneyFact = {
	id: string;
	storeId: string;
	kioskId: string | null;
	origin: "station" | "simulation";
	requestedAt: Date;
	choice: "yes" | "no" | "registered" | null;
	contactId: string | null;
	newContact: boolean;
};

export interface KioskDirectory {
	listKiosks(organizationId: string, storeIds?: string[]): Promise<KioskSummary[]>;
	journeyFacts(
		organizationId: string,
		query: { from: Date; to: Date; storeIds?: string[]; origin?: "station" | "simulation" },
	): Promise<JourneyFact[]>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
}
```

### billing → kiosks

```ts
export interface AccountAccess {
	hasAccess(organizationId: string): Promise<boolean>;
}
```

### ai (platform) → promotions, communication

`TextModel` from `@offer-hub/ai` (`generateText`, `generateJson`), `FakeTextModel`
from `@offer-hub/ai/testing`. Failures are `DomainError`s with a Portuguese message.

### storage (platform) → store-network, kiosks

`FileStorage` and `assertImage` from `@offer-hub/storage`; `MemoryFileStorage`,
`TINY_PNG` from `@offer-hub/storage/testing`.

## HTTP endpoints another screen consumes

| Endpoint (api-platform) | Owner | Used by |
| --- | --- | --- |
| `GET /v1/stores?status=active&limit=100&sort=name:asc` → `StoreOption[]` (`id, name, legalName, status, primaryColor, secondaryColor, logoUrl, city, state`) | store-network | every store select (`features/shell/stores`) |
| `GET /v1/companies`, `PATCH /v1/companies/:id` | store-network | Configurações › Geral |
| `PUT /v1/stores/:id/opening-hours` `{ openingHours: [{weekday 0–6, open, from "HH:MM", to "HH:MM"}] }` (7 days) | store-network | Configurações › Geral |
| `POST /v1/uploads/logos` (multipart `file`) → `{ url, key }`; `GET /v1/files/*` (public) | store-network | store form, Totem layout editor |
| `GET /v1/geo/zip/:cep`, `GET /v1/geo/cnpj/:cnpj` | geo (store-network agent) | store and company forms |
| `GET /v1/conversations/:contactId/messages` → `{ id, direction, kind, body, status, aiGenerated, createdAt }[]`; `POST` `{ body }` → 201 | communication | Contatos (conversation panel) |
| `GET /v1/welcome-messages/:storeId` → `{ storeId, body, isDefault, updatedAt }`; `PUT` `{ body }`; `POST /v1/welcome-messages/improve` `{ body }` → `{ body }` | communication | Contatos, Configurações › Marketing |
| `GET /v1/analytics/engagement-today?storeId=` → `{ interactions, yes, registered, conversionRate, recurrenceRate }` | analytics | Contatos (cards "Conversão hoje", "Recorrência hoje") |
| `GET /v1/account` → `{ status: "trialing"\|"active"\|"trial_expired"\|"suspended"\|"canceled", plan, trialEndsAt, daysLeft, hasAccess }` | billing | account gate, Planos |
| `GET|PUT /v1/promotions/erp/connection`, `POST …/erp/connection/test` (Sysmo connection), `POST /v1/promotions/imports/sysmo` `{from,to}` → `{ promotions[{externalCode, storeIds, …}], warning, products }`, `POST …/imports/sysmo/progress` (NDJSON: `progress` por página e produto, depois `done` ou `error`), `POST /v1/promotions/:id/approve` (grupo pendente do Sysmo) | promotions | Configurações › Integrações (Sysmo) · Promoções › Buscar do Sysmo / aba Pendentes · worker `apps/worker` (sync a cada 30 min) |
| `GET /v1/integrations/status` → `{ ai: { configured, provider, model }, erpImport: "files", messaging: "simulated" }` | integrations (settings agent) | Configurações › Integrações |

## Front components another screen embeds

| Component | Path | Props |
| --- | --- | --- |
| `KioskLayoutEditor` | `features/kiosks/layout/components/layout-editor.tsx` | `{ storeId: string; kioskId?: string \| null }` |
| `WelcomeMessageEditor` | `features/customers/contacts/components/welcome-message-editor.tsx` | `{ storeId: string }` |
| `StoresPerformance` | `features/analytics/components/stores-performance.tsx` | none (own filters) |
| `KiosksPerformance` | `features/analytics/components/kiosks-performance.tsx` | none (own filters) |
| `PlanOverview` | `features/billing/components/plan-overview.tsx` | none |
| `AccountGate` | `features/billing/components/account-gate.tsx` | `{ children }` |
| `StoreSelect`, `StoreMultiPicker`, `useStoreOptions` | `features/shell/stores/*` | see the files |
