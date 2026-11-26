import type {
	Clock,
	FieldChanges,
	EventPublisher as KernelEventPublisher,
	Page,
	PageResult,
	SortDirection,
} from "@offer-hub/kernel";
import type {
	Company,
	CompanyPatch,
	CompanyStatus,
	CompanyView,
	NewCompany,
} from "./companies/company";
import type {
	NewStore,
	Store,
	StorePatch,
	StoreStatus,
	StoreView,
} from "./stores/store";

export type { Clock, FieldChanges, Page, PageResult, SortDirection };

export const COMPANY_SORT_FIELDS = [
	"tradeName",
	"legalName",
	"createdAt",
] as const;
export type CompanySortField = (typeof COMPANY_SORT_FIELDS)[number];
export type CompanySort = { field: CompanySortField; direction: SortDirection };

export type CompanyFilter = {
	/** Trade name, legal name or CNPJ digits. */
	search?: string;
	status?: CompanyStatus[];
};

export const STORE_SORT_FIELDS = ["name", "status", "createdAt"] as const;
export type StoreSortField = (typeof STORE_SORT_FIELDS)[number];
export type StoreSort = { field: StoreSortField; direction: SortDirection };

export type StoreFilter = {
	/** Name, legal name, CNPJ digits or city. */
	search?: string;
	status?: StoreStatus[];
	companyIds?: string[];
};

export type StatusCounts = { active: number; inactive: number };

export interface CompanyRepository {
	findById(organizationId: string, id: string): Promise<CompanyView | null>;
	findByCnpj(organizationId: string, cnpj: string): Promise<Company | null>;
	list(
		organizationId: string,
		filter: CompanyFilter,
		sort: CompanySort,
		page: Page,
	): Promise<PageResult<CompanyView>>;
	countByStatus(organizationId: string): Promise<StatusCounts>;
	insert(company: NewCompany): Promise<Company>;
	update(
		organizationId: string,
		id: string,
		patch: CompanyPatch,
	): Promise<Company>;
	delete(organizationId: string, id: string): Promise<void>;
}

export interface StoreRepository {
	findById(organizationId: string, id: string): Promise<StoreView | null>;
	findByCnpj(organizationId: string, cnpj: string): Promise<Store | null>;
	findManyByIds(organizationId: string, ids: string[]): Promise<StoreView[]>;
	/** Slugs starting with `base` (to pick a free one). */
	slugsLike(organizationId: string, base: string): Promise<string[]>;
	list(
		organizationId: string,
		filter: StoreFilter,
		sort: StoreSort,
		page: Page,
	): Promise<PageResult<StoreView>>;
	countByStatus(organizationId: string): Promise<StatusCounts>;
	countByCompany(organizationId: string, companyId: string): Promise<number>;
	insert(store: NewStore): Promise<Store>;
	update(organizationId: string, id: string, patch: StorePatch): Promise<Store>;
	delete(organizationId: string, id: string): Promise<void>;
}

export type StoreNetworkRepositories = {
	companies: CompanyRepository;
	stores: StoreRepository;
};

export interface UnitOfWork {
	readonly repos: StoreNetworkRepositories;
	run<T>(work: (repos: StoreNetworkRepositories) => Promise<T>): Promise<T>;
}

export type StoreNetworkEvents = {
	"company.created": { companyId: string };
	"company.updated": { companyId: string; changes: FieldChanges };
	"company.status_changed": {
		companyId: string;
		from: CompanyStatus;
		to: CompanyStatus;
	};
	"company.deleted": { companyId: string };
	"store.created": { storeId: string; companyId: string };
	"store.updated": { storeId: string; changes: FieldChanges };
	"store.status_changed": {
		storeId: string;
		from: StoreStatus;
		to: StoreStatus;
	};
	"store.deleted": { storeId: string };
};

export type EventPublisher = KernelEventPublisher<StoreNetworkEvents>;

/**
 * What else points at a store (Totens, promotions, contacts). Wired to the
 * other areas' public APIs; a referenced store is inactivated, not deleted.
 */
export interface StoreReferences {
	countByStore(organizationId: string, storeId: string): Promise<number>;
}
