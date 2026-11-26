import type { PromotionCategory } from "../catalog/categories";

export const PROMOTION_SOURCES = [
	"manual",
	"spreadsheet",
	"erp_report",
	"erp_api",
] as const;
export type PromotionSource = (typeof PROMOTION_SOURCES)[number];

/** Tabs of the list: Pendentes / Ativas / Programadas / Inativas. */
export const PROMOTION_STATUSES = [
	"pending",
	"active",
	"scheduled",
	"inactive",
] as const;
export type PromotionStatus = (typeof PROMOTION_STATUSES)[number];

export const PROMOTION_APPROVALS = ["pending", "approved"] as const;
export type PromotionApproval = (typeof PROMOTION_APPROVALS)[number];

/** Items per promotion (manual creation offers 1–99 blank rows). */
export const MAX_ITEMS = 500;
export const MAX_MANUAL_ROWS = 99;

export type PromotionItem = {
	position: number;
	sku: string | null;
	/** As it came from the ERP or the spreadsheet ("Original ERP"). */
	originalDescription: string | null;
	/** Customer-facing text (Descrição OfertaHub). */
	description: string;
	category: PromotionCategory;
	priceCents: number;
	unit: string;
};

export type Promotion = {
	id: string;
	organizationId: string;
	storeId: string;
	/** Same for the copies published together (or replicated later). */
	groupId: string;
	name: string;
	/** `YYYY-MM-DD` */
	startsOn: string;
	endsOn: string;
	enabled: boolean;
	disabledAt: Date | null;
	source: PromotionSource;
	/** Sysmo code; null when the offer was not imported from the ERP. */
	externalCode: string | null;
	approval: PromotionApproval;
	createdAt: Date;
	updatedAt: Date;
};

export type PromotionWithItems = Promotion & { items: PromotionItem[] };

export type PromotionListItem = Promotion & { itemCount: number };

export type NewPromotion = Omit<Promotion, "id">;

export type PromotionPatch = Partial<
	Pick<
		Promotion,
		| "name"
		| "startsOn"
		| "endsOn"
		| "enabled"
		| "disabledAt"
		| "approval"
		| "externalCode"
		| "updatedAt"
	>
>;

export type StoreRef = { id: string; name: string };

/**
 * Status on the store's local date `today` (`YYYY-MM-DD`): pending =
 * waiting for approval; active = approved, enabled and within the
 * vigência; scheduled = approved, enabled and not started; inactive =
 * approved but disabled or expired.
 */
export function promotionStatus(
	promotion: Pick<Promotion, "approval" | "enabled" | "startsOn" | "endsOn">,
	today: string,
): PromotionStatus {
	if (promotion.approval === "pending") return "pending";
	if (!promotion.enabled || promotion.endsOn < today) return "inactive";
	if (promotion.startsOn > today) return "scheduled";
	return "active";
}
