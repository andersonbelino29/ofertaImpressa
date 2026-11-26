import { categoryFromText } from "../catalog/categories";
import { foldText } from "../catalog/text";
import { guessCategory } from "./guess-category";
import type { ImportedItem } from "./imported-item";
import { parsePriceCents } from "./price";

/** Header patterns (accent/case-insensitive) of the import columns. */
const HEADERS = {
	description: /desc|produto|item|nome/,
	price: /preco|valor|oferta/,
	sku: /sku|cod/,
	unit: /unid|und|medida/,
	sector: /setor|categoria|depart/,
} as const;

export type SheetColumns = {
	description: number;
	price: number;
	sku: number | null;
	unit: number | null;
	sector: number | null;
};

/**
 * Columns found in the header row; without a match, the description is the
 * first column and the price the second.
 */
export function detectColumns(header: readonly string[]): SheetColumns {
	const keys = header.map((cell) => foldText(String(cell ?? "")));
	const find = (pattern: RegExp) => {
		const index = keys.findIndex((key) => pattern.test(key));
		return index === -1 ? null : index;
	};
	return {
		description: find(HEADERS.description) ?? 0,
		price: find(HEADERS.price) ?? 1,
		sku: find(HEADERS.sku),
		unit: find(HEADERS.unit),
		sector: find(HEADERS.sector),
	};
}

const cell = (row: readonly string[], index: number | null) =>
	index === null ? "" : String(row[index] ?? "").trim();

/**
 * Rows of the first sheet (header first) → items to review. Rows without a
 * description are dropped; the code falls back to the row number, the unit
 * to `UN`; the category comes from the sector when it names one of the list,
 * otherwise it is guessed from the description.
 */
export function parseOfferSheet(
	rows: readonly (readonly string[])[],
): ImportedItem[] {
	const [header, ...data] = rows;
	if (!header) return [];
	const columns = detectColumns(header);
	const items: ImportedItem[] = [];
	data.forEach((row, index) => {
		const description = cell(row, columns.description).replace(/\s+/g, " ");
		if (!description) return;
		items.push({
			sku: cell(row, columns.sku) || String(index + 1),
			originalDescription: description,
			description,
			category:
				categoryFromText(cell(row, columns.sector)) ??
				guessCategory(description),
			priceCents: parsePriceCents(cell(row, columns.price)),
			unit: (cell(row, columns.unit) || "UN").toUpperCase().slice(0, 10),
		});
	});
	return items;
}
