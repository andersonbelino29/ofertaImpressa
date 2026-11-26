import type { UnitOfWork } from "./ports";
import type { StoreView } from "./stores/store";

/** What other areas know about a store. */
export type StoreSummary = {
	id: string;
	companyId: string;
	name: string;
	legalName: string;
	slug: string;
	status: "active" | "inactive";
	primaryColor: string;
	secondaryColor: string;
	logoUrl: string | null;
	timezone: string;
	city: string | null;
	state: string | null;
};

export interface StoreDirectory {
	findStore(
		organizationId: string,
		storeId: string,
	): Promise<StoreSummary | null>;
	/** Any status, in the order found. */
	findStores(organizationId: string, ids: string[]): Promise<StoreSummary[]>;
	/** Active stores, by name. */
	listActive(organizationId: string): Promise<StoreSummary[]>;
}

export function toStoreSummary(store: StoreView): StoreSummary {
	return {
		id: store.id,
		companyId: store.companyId,
		name: store.name,
		legalName: store.legalName,
		slug: store.slug,
		status: store.status,
		primaryColor: store.primaryColor,
		secondaryColor: store.secondaryColor,
		logoUrl: store.logoUrl,
		timezone: store.timezone,
		city: store.city,
		state: store.state,
	};
}

const ALL_ACTIVE_PAGE = 500;

export function createStoreDirectory(uow: UnitOfWork): StoreDirectory {
	const stores = uow.repos.stores;
	return {
		async findStore(organizationId, storeId) {
			const store = await stores.findById(organizationId, storeId);
			return store ? toStoreSummary(store) : null;
		},
		async findStores(organizationId, ids) {
			if (ids.length === 0) return [];
			return (await stores.findManyByIds(organizationId, ids)).map(
				toStoreSummary,
			);
		},
		async listActive(organizationId) {
			const items: StoreSummary[] = [];
			let cursor: string | undefined;
			do {
				const page = await stores.list(
					organizationId,
					{ status: ["active"] },
					{ field: "name", direction: "asc" },
					{ limit: ALL_ACTIVE_PAGE, cursor },
				);
				items.push(...page.items.map(toStoreSummary));
				cursor = page.nextCursor ?? undefined;
			} while (cursor);
			return items;
		},
	};
}
