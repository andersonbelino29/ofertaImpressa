import {
	MANUAL_ITEM_CATEGORY,
	MAX_MANUAL_ROWS,
	MESSAGES,
	type PromotionCategory,
	promotionPublishSchema,
} from "@offer-hub/promotions";
import { centsToMask, maskToCents } from "./format";
import type {
	ImportedItem,
	Promotion,
	PromotionItemInput,
	PromotionSource,
} from "./types";

export const MANUAL_ORIGINAL = "Item manual";

export const HEADER_MESSAGE =
	"Selecione pelo menos uma loja e preencha nome, início e fim da promoção.";

/** One row of the item editor (price as the masked text). */
export type DraftItem = {
	key: string;
	sku: string | null;
	originalDescription: string | null;
	description: string;
	category: PromotionCategory;
	price: string;
	unit: string;
};

export type Draft = {
	storeIds: string[];
	name: string;
	startsOn: string;
	endsOn: string;
	items: DraftItem[];
};

let sequence = 0;
const nextKey = () => {
	sequence += 1;
	return `row-${sequence}`;
};

export function emptyDraft(overrides: Partial<Draft> = {}): Draft {
	return {
		storeIds: [],
		name: "",
		startsOn: "",
		endsOn: "",
		items: [],
		...overrides,
	};
}

/** "Quantidade de itens (1 a 99)": anything else is clamped. */
export function clampRows(value: number | string): number {
	const n = Math.trunc(Number(value));
	if (!Number.isFinite(n)) return 1;
	return Math.min(MAX_MANUAL_ROWS, Math.max(1, n));
}

/** A blank manual row ("Item manual", Mercearia, UN). */
export function manualItem(): DraftItem {
	return {
		key: nextKey(),
		sku: null,
		originalDescription: MANUAL_ORIGINAL,
		description: "",
		category: MANUAL_ITEM_CATEGORY,
		price: "",
		unit: "UN",
	};
}

export function manualItems(count: number | string): DraftItem[] {
	return Array.from({ length: clampRows(count) }, manualItem);
}

export function draftItemsFrom(
	items: readonly (ImportedItem | Promotion["items"][number])[],
): DraftItem[] {
	return items.map((item) => ({
		key: nextKey(),
		sku: item.sku,
		originalDescription: item.originalDescription,
		description: item.description,
		category: item.category,
		price: centsToMask(item.priceCents),
		unit: item.unit || "UN",
	}));
}

export function draftFromPromotion(promotion: Promotion): Draft {
	return {
		storeIds: [promotion.storeId],
		name: promotion.name,
		startsOn: promotion.startsOn,
		endsOn: promotion.endsOn,
		items: draftItemsFrom(promotion.items),
	};
}

export function toItemInputs(
	items: readonly DraftItem[],
): PromotionItemInput[] {
	return items.map((item) => ({
		sku: item.sku,
		originalDescription: item.originalDescription,
		description: item.description.trim(),
		category: item.category,
		priceCents: maskToCents(item.price),
		unit: item.unit.trim().toUpperCase() || "UN",
	}));
}

/** Header fields of the draft: stores, name, dates. */
export const HEADER_FIELDS = [
	"storeIds",
	"name",
	"startsOn",
	"endsOn",
] as const;

export type DraftErrors = Record<string, string>;

/**
 * Same rules as the server (`promotionPublishSchema`): errors by path
 * (`name`, `endsOn`, `items.0.priceCents`…).
 */
export function validateDraft(
	draft: Draft,
	source: PromotionSource = "manual",
): DraftErrors {
	const result = promotionPublishSchema.safeParse({
		storeIds: draft.storeIds,
		name: draft.name,
		startsOn: draft.startsOn,
		endsOn: draft.endsOn,
		source,
		items: toItemInputs(draft.items),
	});
	const errors: DraftErrors = {};
	if (result.success) return errors;
	for (const issue of result.error.issues) {
		const path = issue.path.map(String).join(".");
		errors[path] ??= issue.message;
	}
	if (draft.storeIds.length === 0) errors.storeIds = MESSAGES.storeRequired;
	return errors;
}

/** Header fields only (before creating rows or choosing a file). */
export function validateHeader(draft: Draft): DraftErrors {
	const errors = validateDraft({ ...draft, items: [manualPlaceholder] });
	return Object.fromEntries(
		Object.entries(errors).filter(([path]) =>
			(HEADER_FIELDS as readonly string[]).includes(path),
		),
	);
}

const manualPlaceholder: DraftItem = {
	key: "placeholder",
	sku: null,
	originalDescription: null,
	description: "x",
	category: "outros",
	price: "1",
	unit: "UN",
};

export function hasHeaderErrors(errors: DraftErrors): boolean {
	return HEADER_FIELDS.some((field) => errors[field]);
}

/** Item paths of a row (`items.3.description` → field `description`). */
export function itemError(
	errors: DraftErrors,
	index: number,
	field: "description" | "priceCents" | "unit" | "category",
): string | undefined {
	return errors[`items.${index}.${field}`];
}
