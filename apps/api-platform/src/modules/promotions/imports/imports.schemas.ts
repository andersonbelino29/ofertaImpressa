import {
	type ImportedItem,
	type ImportedPromotion,
	PROMOTION_CATEGORIES,
	type UploadedFile,
} from "@offer-hub/promotions";
import { z } from "zod";

export const FILE_MESSAGES = {
	spreadsheet: "Selecione a planilha (.xlsx, .xls ou .csv).",
	report: "PDF não recebido.",
} as const;

export const spreadsheetUploadSchema = z.object({
	file: z
		.file({ error: FILE_MESSAGES.spreadsheet })
		.describe(".xlsx, .xls or .csv, up to 5 MB"),
});

export const reportUploadSchema = z.object({
	file: z.file({ error: FILE_MESSAGES.report }).describe("PDF, up to 15 MB"),
});

export const importedItemSchema = z
	.object({
		sku: z.string().nullable(),
		originalDescription: z.string().describe("Original ERP"),
		description: z.string().describe("Descrição OfertaHub"),
		category: z.enum(PROMOTION_CATEGORIES),
		priceCents: z
			.number()
			.int()
			.describe("0 when the sheet had no valid price"),
		unit: z.string(),
	})
	.meta({ id: "ImportedItem" });

export const normalizedItemsSchema = z
	.object({
		items: z.array(importedItemSchema),
		provider: z.string().describe("AI provider, or `local`"),
		model: z.string().nullable(),
		warning: z
			.string()
			.nullable()
			.describe(
				'Why the local normalizer was used, e.g. "IA não configurada; usado normalizador local."',
			),
	})
	.meta({ id: "NormalizedItems" });

export const importedReportSchema = z
	.object({
		promotions: z.array(
			z.object({
				name: z.string(),
				startsOn: z
					.string()
					.describe("`YYYY-MM-DD`, or empty when the report had none"),
				endsOn: z.string(),
				items: z.array(importedItemSchema),
			}),
		),
	})
	.meta({ id: "ImportedReport" });

export async function toUploadedFile(file: File): Promise<UploadedFile> {
	return {
		name: file.name,
		type: file.type,
		size: file.size,
		bytes: new Uint8Array(await file.arrayBuffer()),
	};
}

export const toImportedItem = (item: ImportedItem): ImportedItem => ({
	sku: item.sku,
	originalDescription: item.originalDescription,
	description: item.description,
	category: item.category,
	priceCents: item.priceCents,
	unit: item.unit,
});

export const toImportedPromotion = (
	promotion: ImportedPromotion,
): ImportedPromotion => ({
	name: promotion.name,
	startsOn: promotion.startsOn,
	endsOn: promotion.endsOn,
	items: promotion.items.map(toImportedItem),
});
