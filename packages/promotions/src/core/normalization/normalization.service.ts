import { isDomainError, parse } from "@offer-hub/kernel";
import { z } from "zod";
import {
	CATEGORY_LABELS,
	categoryFromText,
	PROMOTION_CATEGORIES,
} from "../catalog/categories";
import type { ImportedItem } from "../imports/imported-item";
import type { DescriptionNormalizer } from "../ports";
import { MAX_ITEMS } from "../promotions/promotion";
import { MESSAGES, unitSchema } from "../promotions/promotion.schemas";
import { normalizeDescription } from "./local-normalizer";
import type { NormalizerOutput } from "./normalizer";

export const NORMALIZATION_MESSAGES = {
	notConfigured: "IA não configurada; usado normalizador local.",
	failed: (reason: string) =>
		`A IA não concluiu a normalização: ${reason} Usado normalizador local.`,
} as const;

export const normalizeItemSchema = z
	.object({
		sku: z.string().trim().max(60).nullish(),
		originalDescription: z.string().trim().max(300).nullish(),
		description: z.string().trim().max(300).nullish(),
		category: z.enum(PROMOTION_CATEGORIES).default("mercearia"),
		priceCents: z.number().int().min(0).max(100_000_000).default(0),
		unit: unitSchema,
	})
	.meta({ id: "NormalizeItemInput" });

export const normalizeInputSchema = z
	.object({
		items: z
			.array(normalizeItemSchema, { error: MESSAGES.itemsRequired })
			.min(1, { message: MESSAGES.itemsRequired })
			.max(MAX_ITEMS, { message: MESSAGES.tooManyItems }),
	})
	.meta({ id: "NormalizeInput" });

export type NormalizeInput = z.input<typeof normalizeInputSchema>;

export type NormalizedItems = {
	items: ImportedItem[];
	/** `local` when the dictionary did the work. */
	provider: string;
	model: string | null;
	warning: string | null;
};

type SourceItem = z.infer<typeof normalizeItemSchema>;

const sourceText = (item: SourceItem) =>
	item.description?.trim() || item.originalDescription?.trim() || "";

/** The original item with the local normalizer's description. */
function localItem(item: SourceItem): ImportedItem {
	const text = sourceText(item);
	return {
		sku: item.sku || null,
		originalDescription: item.originalDescription?.trim() || text,
		description: normalizeDescription(text) || text,
		category: item.category,
		priceCents: item.priceCents,
		unit: item.unit,
	};
}

/** AI answers by sku when every sku is unique; otherwise by position. */
function matchAnswers(items: SourceItem[], answers: NormalizerOutput[]) {
	const skus = items.map((item) => item.sku ?? "");
	const unique = skus.every(Boolean) && new Set(skus).size === skus.length;
	if (!unique) return (index: number) => answers[index];
	const bySku = new Map(answers.map((answer) => [answer.sku, answer]));
	return (index: number) => bySku.get(skus[index] ?? "");
}

/**
 * Descriptions and categories by the AI, with the local normalizer as
 * fallback. Only the description and the category can change: sku,
 * original description, price and unit always come from the input.
 */
export class NormalizationService {
	constructor(private readonly deps: { normalizer: DescriptionNormalizer }) {}

	async normalize(raw: unknown): Promise<NormalizedItems> {
		const { items } = parse(normalizeInputSchema, raw);
		return this.normalizeItems(items);
	}

	async normalizeItems(items: SourceItem[]): Promise<NormalizedItems> {
		const normalizer = this.deps.normalizer;
		const local = (warning: string): NormalizedItems => ({
			items: items.map(localItem),
			provider: "local",
			model: null,
			warning,
		});
		if (!normalizer.isConfigured())
			return local(NORMALIZATION_MESSAGES.notConfigured);

		let answers: NormalizerOutput[];
		try {
			answers = await normalizer.normalize(
				items.map((item, index) => ({
					sku: item.sku || String(index + 1),
					description: sourceText(item),
					currentCategory: CATEGORY_LABELS[item.category],
				})),
			);
		} catch (error) {
			const reason = isDomainError(error)
				? error.message
				: "resposta inesperada.";
			return local(NORMALIZATION_MESSAGES.failed(reason));
		}

		const answerOf = matchAnswers(items, answers);
		return {
			items: items.map((item, index) => {
				const base = localItem(item);
				const answer = answerOf(index);
				return {
					...base,
					description: answer?.description?.trim() || base.description,
					category: categoryFromText(answer?.category) ?? item.category,
				};
			}),
			provider: normalizer.provider,
			model: normalizer.model,
			warning: null,
		};
	}
}
