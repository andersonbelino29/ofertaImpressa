import type {
	ImportedItem,
	ImportedPromotion,
	PromotionCategory,
	PromotionSource,
	PromotionStatus,
} from "@offer-hub/promotions";

export type {
	ImportedItem,
	ImportedPromotion,
	PromotionCategory,
	PromotionSource,
	PromotionStatus,
};

export type StoreRef = { id: string; name: string };

/** `GET /v1/promotions` row. */
export type PromotionListItem = {
	id: string;
	storeId: string;
	store: StoreRef | null;
	groupId: string;
	name: string;
	/** `YYYY-MM-DD` */
	startsOn: string;
	endsOn: string;
	enabled: boolean;
	disabledAt: string | null;
	source: PromotionSource;
	externalCode: string | null;
	approval: "pending" | "approved";
	status: PromotionStatus;
	itemCount: number;
	createdAt: string;
	updatedAt: string;
};

export type PromotionItem = {
	position: number;
	sku: string | null;
	originalDescription: string | null;
	description: string;
	category: PromotionCategory;
	priceCents: number;
	unit: string;
};

/** `GET /v1/promotions/:id`. */
export type Promotion = PromotionListItem & { items: PromotionItem[] };

export type PromotionsSummary = {
	pending: number;
	active: number;
	scheduled: number;
	inactive: number;
	activeItems: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

/** Item sent to `POST /v1/promotions` and `PATCH /v1/promotions/:id`. */
export type PromotionItemInput = {
	sku?: string | null;
	originalDescription?: string | null;
	description: string;
	category: PromotionCategory;
	priceCents: number;
	unit?: string;
};

export type PublishInput = {
	storeIds: string[];
	name: string;
	startsOn: string;
	endsOn: string;
	source: PromotionSource;
	items: PromotionItemInput[];
};

export type UpdateInput = {
	name: string;
	startsOn: string;
	endsOn: string;
	items: PromotionItemInput[];
	replicateToStoreIds?: string[];
};

export type PublishResult = { promotions: Promotion[]; message: string };
export type SaveResult = {
	promotion: Promotion;
	stores: number;
	message: string;
};

/** Spreadsheet import and `/normalize`. */
export type NormalizedItems = {
	items: ImportedItem[];
	provider: string;
	model: string | null;
	warning: string | null;
};

export type ReportImport = { promotions: ImportedPromotion[] };

/** A promotion read from Sysmo, with the linked stores of its prices. */
export type SysmoPromotion = ImportedPromotion & {
	externalCode: string;
	storeIds: string[];
};

/** `POST /v1/promotions/imports/sysmo`. */
export type SysmoImport = {
	promotions: SysmoPromotion[];
	/** Products Sysmo did not describe (their code is used). */
	warning: string | null;
	products: { total: number; cached: number; read: number; missing: number };
};
