import { randomUUIDv7 } from "bun";
import type {
	AccountAccess,
	ContactRegistrar,
	OfferSource,
	PrintableItem,
	PrintableOffers,
	RegisterFromKioskInput,
	StoreLookup,
	StoreSummary,
} from "../core/ports";

export function storeSummary(
	overrides: Partial<StoreSummary> = {},
): StoreSummary {
	return {
		id: randomUUIDv7(),
		companyId: randomUUIDv7(),
		name: "Mercado Bom Preço",
		legalName: "Bom Preço Comércio de Alimentos Ltda",
		slug: "mercado-bom-preco",
		status: "active",
		primaryColor: "#078738",
		secondaryColor: "#0bb34b",
		logoUrl: null,
		timezone: "America/Sao_Paulo",
		city: "Florianópolis",
		state: "SC",
		...overrides,
	};
}

/** store-network directory backed by a map (keyed by organization + store). */
export class FakeStoreLookup implements StoreLookup {
	private readonly stores = new Map<string, StoreSummary>();

	add(organizationId: string, overrides: Partial<StoreSummary> = {}) {
		const store = storeSummary(overrides);
		this.stores.set(`${organizationId}:${store.id}`, store);
		return store;
	}

	set(organizationId: string, store: StoreSummary) {
		this.stores.set(`${organizationId}:${store.id}`, store);
	}

	async findStore(organizationId: string, storeId: string) {
		return this.stores.get(`${organizationId}:${storeId}`) ?? null;
	}
}

export const SAMPLE_ITEMS: PrintableItem[] = [
	{
		description: "Picanha Bovina",
		category: "Açougue",
		priceCents: 6990,
		unit: "KG",
	},
	{
		description: "Refrigerante Cola 2 L",
		category: "Bebidas",
		priceCents: 899,
		unit: "UN",
	},
	{
		description: "Banana Prata",
		category: "Hortifruti",
		priceCents: 549,
		unit: "KG",
	},
];

export function printableOffers(
	items: PrintableItem[] = SAMPLE_ITEMS,
	overrides: Partial<PrintableOffers> = {},
): PrintableOffers {
	const categories: { name: string; items: number }[] = [];
	for (const item of items) {
		const entry = categories.find((c) => c.name === item.category);
		if (entry) entry.items += 1;
		else categories.push({ name: item.category, items: 1 });
	}
	return {
		promotions: items.length ? 1 : 0,
		items,
		categories,
		receiptHtml: `<html><body><h1>OFERTAS DE HOJE</h1>${items
			.map((i) => `<p>${i.description}</p>`)
			.join("")}</body></html>`,
		fingerprint: `fp-${items.map((i) => `${i.description}:${i.priceCents}`).join("|")}`,
		...overrides,
	};
}

/** promotions catalog: the same offers for every store unless set per store. */
export class FakeOfferSource implements OfferSource {
	readonly calls: {
		organizationId: string;
		storeId: string;
		date: string;
		paperWidth: 58 | 80;
	}[] = [];
	private readonly perStore = new Map<string, PrintableOffers>();
	constructor(public offers: PrintableOffers = printableOffers()) {}

	setFor(storeId: string, offers: PrintableOffers) {
		this.perStore.set(storeId, offers);
	}

	async printableOffers(
		organizationId: string,
		storeId: string,
		date: string,
		paperWidth: 58 | 80,
	) {
		this.calls.push({ organizationId, storeId, date, paperWidth });
		return this.perStore.get(storeId) ?? this.offers;
	}
}

/** crm: dedupe by WhatsApp within the store. */
export class FakeContactRegistrar implements ContactRegistrar {
	readonly contacts: (RegisterFromKioskInput & {
		id: string;
		organizationId: string;
	})[] = [];

	async registerFromKiosk(
		organizationId: string,
		input: RegisterFromKioskInput,
	) {
		const existing = this.contacts.find(
			(c) =>
				c.organizationId === organizationId &&
				c.storeId === input.storeId &&
				c.whatsapp === input.whatsapp,
		);
		if (existing) return { contactId: existing.id, created: false };
		const contact = { ...input, organizationId, id: randomUUIDv7() };
		this.contacts.push(contact);
		return { contactId: contact.id, created: true };
	}
}

/** billing: every account has access unless blocked. */
export class FakeAccountAccess implements AccountAccess {
	private readonly blocked = new Set<string>();

	block(organizationId: string) {
		this.blocked.add(organizationId);
	}

	allow(organizationId: string) {
		this.blocked.delete(organizationId);
	}

	async hasAccess(organizationId: string) {
		return !this.blocked.has(organizationId);
	}
}
