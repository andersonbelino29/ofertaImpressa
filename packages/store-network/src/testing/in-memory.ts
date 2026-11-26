import {
	DomainError,
	decodeKeyset,
	encodeKeyset,
	type Page,
	type PageResult,
	type SortDirection,
	sortKey,
} from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import type { Company, CompanyView } from "../core/companies/company";
import type {
	CompanyFilter,
	CompanyRepository,
	StoreFilter,
	StoreNetworkRepositories,
	StoreReferences,
	StoreRepository,
	UnitOfWork,
} from "../core/ports";
import {
	STORE_STATUSES,
	type Store,
	type StoreView,
} from "../core/stores/store";

export { FixedClock } from "@offer-hub/kernel/testing";

export type InMemoryState = {
	companies: Map<string, Company>;
	stores: Map<string, Store>;
};

export const emptyState = (): InMemoryState => ({
	companies: new Map(),
	stores: new Map(),
});

type Comparable = string | number;

const compare = (a: Comparable, b: Comparable) =>
	a === b ? 0 : a < b ? -1 : 1;

function paginate<T extends { id: string }>(
	rows: T[],
	sort: { field: string; direction: SortDirection },
	page: Page,
	sortValueOf: (row: T) => string,
	rank: (value: string) => Comparable = (value) => value,
): PageResult<T> {
	const sign = sort.direction === "asc" ? 1 : -1;
	const order = (a: T, b: T) =>
		sign *
		(compare(rank(sortValueOf(a)), rank(sortValueOf(b))) ||
			compare(a.id, b.id));
	let sorted = [...rows].sort(order);
	const key = sortKey(sort);
	if (page.cursor) {
		const after = decodeKeyset(page.cursor, key);
		sorted = sorted.filter(
			(row) =>
				sign *
					(compare(rank(sortValueOf(row)), rank(after.value)) ||
						compare(row.id, after.id)) >
				0,
		);
	}
	const items = sorted.slice(0, page.limit);
	const last = items.at(-1);
	return {
		items,
		nextCursor:
			sorted.length > page.limit && last
				? encodeKeyset({ sort: key, value: sortValueOf(last), id: last.id })
				: null,
	};
}

const contains = (haystack: string | null, needle: string) =>
	(haystack ?? "").toLowerCase().includes(needle.toLowerCase());

const digitsOf = (value: string) =>
	value.replace(/[^0-9A-Za-z]/g, "").toUpperCase();

function companyRepository(state: InMemoryState): CompanyRepository {
	const view = (company: Company): CompanyView => ({
		...company,
		storeCount: [...state.stores.values()].filter(
			(s) => s.companyId === company.id,
		).length,
	});
	const of = (organizationId: string) =>
		[...state.companies.values()].filter(
			(c) => c.organizationId === organizationId,
		);
	const matches = (c: Company, filter: CompanyFilter) => {
		const search = filter.search?.trim();
		if (search) {
			const digits = digitsOf(search);
			const hit =
				contains(c.tradeName, search) ||
				contains(c.legalName, search) ||
				(digits !== "" && c.cnpj.includes(digits));
			if (!hit) return false;
		}
		return !filter.status?.length || filter.status.includes(c.status);
	};
	return {
		async findById(organizationId, id) {
			const company = state.companies.get(id);
			return company?.organizationId === organizationId ? view(company) : null;
		},
		async findByCnpj(organizationId, cnpj) {
			return of(organizationId).find((c) => c.cnpj === cnpj) ?? null;
		},
		async list(organizationId, filter, sort, page) {
			const rows = of(organizationId)
				.filter((c) => matches(c, filter))
				.map(view);
			return paginate(rows, sort, page, (c) =>
				sort.field === "createdAt" ? c.createdAt.toISOString() : c[sort.field],
			);
		},
		async countByStatus(organizationId) {
			const counts = { active: 0, inactive: 0 };
			for (const c of of(organizationId)) counts[c.status]++;
			return counts;
		},
		async insert(company) {
			if (of(company.organizationId).some((c) => c.cnpj === company.cnpj))
				throw DomainError.conflict("Já existe uma empresa com este CNPJ.", {
					field: "cnpj",
				});
			const created = { ...company, id: randomUUIDv7() };
			state.companies.set(created.id, created);
			return created;
		},
		async update(organizationId, id, patch) {
			const current = state.companies.get(id);
			if (current?.organizationId !== organizationId)
				throw DomainError.notFound("company", id);
			const next = { ...current, ...patch };
			state.companies.set(id, next);
			return next;
		},
		async delete(organizationId, id) {
			if (state.companies.get(id)?.organizationId === organizationId)
				state.companies.delete(id);
		},
	};
}

function storeRepository(state: InMemoryState): StoreRepository {
	const view = (store: Store): StoreView => ({
		...store,
		companyName: state.companies.get(store.companyId)?.tradeName ?? "",
	});
	const of = (organizationId: string) =>
		[...state.stores.values()].filter(
			(s) => s.organizationId === organizationId,
		);
	const matches = (s: Store, filter: StoreFilter) => {
		const search = filter.search?.trim();
		if (search) {
			const digits = digitsOf(search);
			const hit =
				contains(s.name, search) ||
				contains(s.legalName, search) ||
				contains(s.city, search) ||
				(digits !== "" && (s.cnpj ?? "").includes(digits));
			if (!hit) return false;
		}
		if (filter.status?.length && !filter.status.includes(s.status))
			return false;
		return (
			!filter.companyIds?.length || filter.companyIds.includes(s.companyId)
		);
	};
	const sortValue = {
		name: (s: StoreView) => s.name,
		status: (s: StoreView) => s.status,
		createdAt: (s: StoreView) => s.createdAt.toISOString(),
	};
	return {
		async findById(organizationId, id) {
			const store = state.stores.get(id);
			return store?.organizationId === organizationId ? view(store) : null;
		},
		async findByCnpj(organizationId, cnpj) {
			return of(organizationId).find((s) => s.cnpj === cnpj) ?? null;
		},
		async findManyByIds(organizationId, ids) {
			return of(organizationId)
				.filter((s) => ids.includes(s.id))
				.map(view);
		},
		async slugsLike(organizationId, base) {
			return of(organizationId)
				.map((s) => s.slug)
				.filter((slug) => slug === base || slug.startsWith(`${base}-`));
		},
		async list(organizationId, filter, sort, page) {
			const rows = of(organizationId)
				.filter((s) => matches(s, filter))
				.map(view);
			return paginate(
				rows,
				sort,
				page,
				sortValue[sort.field],
				sort.field === "status"
					? (value) => STORE_STATUSES.indexOf(value as Store["status"])
					: undefined,
			);
		},
		async countByStatus(organizationId) {
			const counts = { active: 0, inactive: 0 };
			for (const s of of(organizationId)) counts[s.status]++;
			return counts;
		},
		async countByCompany(organizationId, companyId) {
			return of(organizationId).filter((s) => s.companyId === companyId).length;
		},
		async insert(store) {
			const clash = of(store.organizationId).find(
				(s) => s.slug === store.slug || (store.cnpj && s.cnpj === store.cnpj),
			);
			if (clash)
				throw DomainError.conflict(
					clash.slug === store.slug
						? "Nome de loja em uso."
						: "Já existe uma loja com este CNPJ.",
					{ field: clash.slug === store.slug ? "name" : "cnpj" },
				);
			const created = { ...store, id: randomUUIDv7() };
			state.stores.set(created.id, created);
			return created;
		},
		async update(organizationId, id, patch) {
			const current = state.stores.get(id);
			if (current?.organizationId !== organizationId)
				throw DomainError.notFound("store", id);
			const next = { ...current, ...patch };
			state.stores.set(id, next);
			return next;
		},
		async delete(organizationId, id) {
			if (state.stores.get(id)?.organizationId === organizationId)
				state.stores.delete(id);
		},
	};
}

export function createInMemoryRepositories(
	state: InMemoryState = emptyState(),
): StoreNetworkRepositories {
	return {
		companies: companyRepository(state),
		stores: storeRepository(state),
	};
}

/** All or nothing: a failing `run` restores the state it started from. */
export class InMemoryUnitOfWork implements UnitOfWork {
	readonly state: InMemoryState;
	readonly repos: StoreNetworkRepositories;

	constructor(state: InMemoryState = emptyState()) {
		this.state = state;
		this.repos = createInMemoryRepositories(state);
	}

	async run<T>(
		work: (repos: StoreNetworkRepositories) => Promise<T>,
	): Promise<T> {
		const snapshot = {
			companies: new Map(this.state.companies),
			stores: new Map(this.state.stores),
		};
		try {
			return await work(this.repos);
		} catch (error) {
			this.state.companies = snapshot.companies;
			this.state.stores = snapshot.stores;
			throw error;
		}
	}
}

/** References per store id (Totens, promotions, contacts of the other areas). */
export class FakeStoreReferences implements StoreReferences {
	readonly counts = new Map<string, number>();

	set(storeId: string, count: number) {
		this.counts.set(storeId, count);
		return this;
	}

	async countByStore(_organizationId: string, storeId: string) {
		return this.counts.get(storeId) ?? 0;
	}
}
