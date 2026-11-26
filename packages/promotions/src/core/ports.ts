import type {
	Clock,
	EventPublisher as KernelEventPublisher,
	Page,
	PageResult,
	SortDirection,
} from "@offer-hub/kernel";
import type {
	ErpCredentials,
	ErpProduct,
	ErpPromotionPage,
	StoredErpConnection,
} from "./erp/erp-connection";
import type { RawReportPromotion } from "./imports/erp-report";
import type {
	NormalizerInput,
	NormalizerOutput,
} from "./normalization/normalizer";
import type {
	NewPromotion,
	Promotion,
	PromotionItem,
	PromotionListItem,
	PromotionPatch,
	PromotionSource,
	PromotionStatus,
	PromotionWithItems,
} from "./promotions/promotion";

export type { Clock, Page, PageResult, SortDirection };

export const PROMOTION_SORT_FIELDS = ["createdAt", "name", "startsOn"] as const;
export type PromotionSortField = (typeof PROMOTION_SORT_FIELDS)[number];
export type PromotionSort = {
	field: PromotionSortField;
	direction: SortDirection;
};

export type PromotionFilter = {
	/** Tab, evaluated on `today`. */
	tab?: PromotionStatus;
	storeIds?: string[];
	/** Name (contains, case-insensitive). */
	search?: string;
};

export type PromotionCounts = Record<PromotionStatus, number> & {
	/** Items of the active promotions. */
	activeItems: number;
};

export interface PromotionRepository {
	findById(
		organizationId: string,
		id: string,
	): Promise<PromotionWithItems | null>;
	/** The copy of a group in a store. */
	findInGroup(
		organizationId: string,
		groupId: string,
		storeId: string,
	): Promise<Promotion | null>;
	/** Every copy of a group (approve / reject the whole set). */
	listByGroup(
		organizationId: string,
		groupId: string,
	): Promise<PromotionWithItems[]>;
	/** ERP offer already saved for this store (dedupe on sync). */
	findByExternalCode(
		organizationId: string,
		storeId: string,
		externalCode: string,
	): Promise<PromotionWithItems | null>;
	list(
		organizationId: string,
		filter: PromotionFilter,
		today: string,
		sort: PromotionSort,
		page: Page,
	): Promise<PageResult<PromotionListItem>>;
	counts(
		organizationId: string,
		today: string,
		storeIds?: string[],
	): Promise<PromotionCounts>;
	/** Enabled promotions of the stores whose vigência contains `date`, oldest first, items by position. */
	activeOn(
		organizationId: string,
		storeIds: string[],
		date: string,
	): Promise<PromotionWithItems[]>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
	insert(
		promotion: NewPromotion,
		items: PromotionItem[],
	): Promise<PromotionWithItems>;
	/** `items` replaces every item of the promotion when given. */
	update(
		organizationId: string,
		id: string,
		patch: PromotionPatch,
		items?: PromotionItem[],
	): Promise<PromotionWithItems>;
	delete(organizationId: string, id: string): Promise<void>;
}

export type PromotionsRepositories = { promotions: PromotionRepository };

export interface UnitOfWork {
	readonly repos: PromotionsRepositories;
	run<T>(work: (repos: PromotionsRepositories) => Promise<T>): Promise<T>;
}

export type PromotionsEvents = {
	"promotion.published": {
		groupId: string;
		promotionIds: string[];
		storeIds: string[];
		items: number;
		source: PromotionSource;
	};
	"promotion.updated": {
		promotionId: string;
		groupId: string;
		replicatedTo: string[];
	};
	"promotion.disabled": { promotionId: string };
	"promotion.enabled": {
		promotionId: string;
		startsOn: string;
		endsOn: string;
	};
	"promotion.approved": {
		groupId: string;
		promotionIds: string[];
	};
	"promotion.deleted": { promotionId: string; groupId: string };
	/** Never carries the password. */
	"erp_connection.saved": {
		provider: string;
		enabled: boolean;
		stores: number;
		passwordChanged: boolean;
	};
};

export type EventPublisher = KernelEventPublisher<PromotionsEvents>;

/** What promotions needs from store-network (its `StoreDirectory`). */
export type StoreLookupResult = {
	id: string;
	name: string;
	status: "active" | "inactive";
};

export interface StoreLookup {
	/** Stores of the organization among `ids`, any status. */
	findStores(
		organizationId: string,
		ids: string[],
	): Promise<StoreLookupResult[]>;
}

/** An uploaded file as the import services see it. */
export type UploadedFile = {
	name: string;
	type: string;
	size: number;
	bytes: Uint8Array;
};

/** Reads the first sheet of a spreadsheet (`.xlsx`, `.xls`, `.csv`) as text rows. */
export interface SheetReader {
	readRows(file: UploadedFile): Promise<string[][]>;
}

/** Reads an ERP promotion planning report (PDF) — the AI. */
export interface ReportReader {
	readReport(file: UploadedFile): Promise<RawReportPromotion[]>;
}

/** Rewrites product descriptions and fixes categories — the AI. */
export interface DescriptionNormalizer {
	readonly provider: string;
	readonly model: string | null;
	isConfigured(): boolean;
	normalize(items: NormalizerInput[]): Promise<NormalizerOutput[]>;
}

/** The organization's ERP connection (one per organization). */
export interface ErpConnectionRepository {
	find(organizationId: string): Promise<StoredErpConnection | null>;
	/** Insert or replace. */
	save(connection: StoredErpConnection): Promise<StoredErpConnection>;
	/** Enabled connections with at least one store code (worker sync). */
	listReady(): Promise<StoredErpConnection[]>;
	/** Clears `syncRequestedAt` after a successful (or finished) sync. */
	clearSyncRequest(organizationId: string): Promise<void>;
}

/** Product data read from the ERP, kept between imports. */
export interface ErpProductRepository {
	/** Products among `codes` read at or after `since`. */
	findFresh(
		organizationId: string,
		codes: string[],
		since: Date,
	): Promise<ErpProduct[]>;
	upsertMany(
		organizationId: string,
		products: ErpProduct[],
		fetchedAt: Date,
	): Promise<void>;
}

/**
 * The ERP API (Sysmo HubIntegrações). Failures are `DomainError`s with an
 * `erp_*` code and the message to show.
 */
export interface ErpClient {
	/** Resolves when the credentials are accepted. */
	ping(credentials: ErpCredentials): Promise<void>;
	listPromotions(
		credentials: ErpCredentials,
		query: { from: string; to: string; page: number; pageSize: number },
	): Promise<ErpPromotionPage>;
	/** `null` when the ERP has no such product. */
	getProduct(
		credentials: ErpCredentials,
		code: string,
		storeCode: string,
	): Promise<ErpProduct | null>;
}

/** Encrypts secrets kept in the database (the ERP password). */
export interface SecretCipher {
	encrypt(plain: string): Promise<string>;
	decrypt(cipher: string): Promise<string>;
}
