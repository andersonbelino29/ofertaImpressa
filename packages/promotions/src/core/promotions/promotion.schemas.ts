import { isIsoDate } from "@offer-hub/kernel";
import { z } from "zod";
import { PROMOTION_CATEGORIES } from "../catalog/categories";
import { MAX_ITEMS, PROMOTION_SOURCES } from "./promotion";

export const MESSAGES = {
	storeRequired: "Selecione pelo menos uma loja.",
	nameRequired: "Informe o nome da oferta (mínimo 3 caracteres).",
	dateRequired: "Informe a data.",
	endBeforeStart: "A data final não pode ser anterior à inicial.",
	itemsRequired: "Inclua pelo menos um item.",
	tooManyItems: `Uma oferta pode ter no máximo ${MAX_ITEMS} itens.`,
	descriptionRequired: "Informe a descrição do produto.",
	priceRequired: "Informe um preço maior que zero.",
	unitInvalid: "Informe a unidade (até 10 caracteres).",
} as const;

export const isoDateSchema = z
	.string({ error: MESSAGES.dateRequired })
	.refine(isIsoDate, { message: MESSAGES.dateRequired })
	.describe("`YYYY-MM-DD`");

const optionalText = (max: number) =>
	z
		.string()
		.trim()
		.max(max)
		.nullish()
		.transform((value) => (value ? value : null))
		.pipe(z.string().nullable());

export const unitSchema = z
	.string()
	.trim()
	.max(10, { message: MESSAGES.unitInvalid })
	.optional()
	.transform((value) => (value ? value.toUpperCase() : "UN"))
	.pipe(z.string());

export const promotionItemInputSchema = z
	.object({
		sku: optionalText(60),
		originalDescription: optionalText(300),
		description: z
			.string({ error: MESSAGES.descriptionRequired })
			.trim()
			.min(1, { message: MESSAGES.descriptionRequired })
			.max(200),
		category: z.enum(PROMOTION_CATEGORIES),
		priceCents: z
			.number({ error: MESSAGES.priceRequired })
			.int()
			.positive({ message: MESSAGES.priceRequired })
			.max(100_000_000),
		unit: unitSchema,
	})
	.meta({ id: "PromotionItemInput" });

export const itemsSchema = z
	.array(promotionItemInputSchema, { error: MESSAGES.itemsRequired })
	.min(1, { message: MESSAGES.itemsRequired })
	.max(MAX_ITEMS, { message: MESSAGES.tooManyItems });

const nameSchema = z
	.string({ error: MESSAGES.nameRequired })
	.trim()
	.min(3, { message: MESSAGES.nameRequired })
	.max(120);

const storeIdsSchema = z
	.array(z.uuid(), { error: MESSAGES.storeRequired })
	.min(1, { message: MESSAGES.storeRequired })
	.max(200)
	.transform((ids) => [...new Set(ids)])
	.pipe(z.array(z.uuid()));

const endsAfterStart = (value: { startsOn: string; endsOn: string }) =>
	value.endsOn >= value.startsOn;
const endsAfterStartIssue = {
	message: MESSAGES.endBeforeStart,
	path: ["endsOn"],
};

export const promotionPublishSchema = z
	.object({
		storeIds: storeIdsSchema,
		name: nameSchema,
		startsOn: isoDateSchema,
		endsOn: isoDateSchema,
		source: z.enum(PROMOTION_SOURCES).default("manual"),
		items: itemsSchema,
	})
	.refine(endsAfterStart, endsAfterStartIssue)
	.meta({ id: "PromotionPublishInput" });

export const promotionUpdateSchema = z
	.object({
		name: nameSchema,
		startsOn: isoDateSchema,
		endsOn: isoDateSchema,
		items: itemsSchema,
		/** Other stores that receive (or update) their copy of the same group. */
		replicateToStoreIds: z
			.array(z.uuid())
			.max(200)
			.default([])
			.transform((ids) => [...new Set(ids)])
			.pipe(z.array(z.uuid())),
	})
	.refine(endsAfterStart, endsAfterStartIssue)
	.meta({ id: "PromotionUpdateInput" });

export const promotionEnableSchema = z
	.object({ startsOn: isoDateSchema, endsOn: isoDateSchema })
	.refine(endsAfterStart, endsAfterStartIssue)
	.meta({ id: "PromotionEnableInput" });

export type PromotionItemInput = z.infer<typeof promotionItemInputSchema>;
export type PromotionPublishInput = z.input<typeof promotionPublishSchema>;
export type PromotionUpdateInput = z.input<typeof promotionUpdateSchema>;
export type PromotionEnableInput = z.infer<typeof promotionEnableSchema>;
