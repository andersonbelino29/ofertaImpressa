import { describe, expect, it } from "bun:test";
import { aiError } from "@offer-hub/ai";
import { createTestPromotions } from "../../testing/fixtures";
import type { UploadedFile } from "../ports";
import { isPdf, isSpreadsheet } from "./import.service";

const csv = (text: string, name = "ofertas.csv"): UploadedFile => {
	const bytes = new TextEncoder().encode(text);
	return { name, type: "text/csv", size: bytes.byteLength, bytes };
};

const pdf = (overrides: Partial<UploadedFile> = {}): UploadedFile => ({
	name: "relatorio.pdf",
	type: "application/pdf",
	size: 10,
	bytes: new Uint8Array(10),
	...overrides,
});

describe("file types", () => {
	it.each<[string, boolean]>([
		["a.xlsx", true],
		["A.XLS", true],
		["a.csv", true],
		["a.pdf", false],
		["xlsx", false],
	])("isSpreadsheet(%p) = %p", (name, expected) => {
		expect(isSpreadsheet({ name })).toBe(expected);
	});

	it.each<[string, string, boolean]>([
		["a.pdf", "", true],
		["relatorio", "application/pdf", true],
		["a.PDF", "application/octet-stream", true],
		["a.txt", "text/plain", false],
	])("isPdf(%p, %p) = %p", (name, type, expected) => {
		expect(isPdf({ name, type })).toBe(expected);
	});
});

describe("ImportService.importSpreadsheet", () => {
	it("reads, parses and normalizes the rows", async () => {
		const t = createTestPromotions();
		const result = await t.imports.importSpreadsheet(
			csv(
				"CODIGO,DESCRICAO,SETOR,PRECO,UNIDADE\n1002,CERV HEIN LN 330ML,BEBIDAS,5.99,UN\n",
			),
		);
		expect(result).toEqual({
			items: [
				{
					sku: "1002",
					originalDescription: "CERV HEIN LN 330ML",
					description: "IA CERV HEIN LN 330ML",
					category: "bebidas",
					priceCents: 599,
					unit: "UN",
				},
			],
			provider: "fake",
			model: "fake-model",
			warning: null,
		});
	});

	it.each<[string, UploadedFile, string]>([
		["a PDF", pdf(), "Envie uma planilha .xlsx, .xls ou .csv."],
		[
			"a file over 5 MB",
			{ ...csv("x"), size: 5 * 1024 * 1024 + 1 },
			"A planilha deve ter no máximo 5 MB.",
		],
		[
			"a sheet without items",
			csv("CODIGO,DESCRICAO\n1,\n"),
			"Nenhum item foi encontrado na planilha.",
		],
	])("rejects %s", async (_, file, message) => {
		const t = createTestPromotions();
		await expect(t.imports.importSpreadsheet(file)).rejects.toMatchObject({
			code: "invalid_input",
			status: 400,
			message,
			fix: message,
			errors: [{ path: "file", message }],
		});
		expect(t.normalizer.calls).toEqual([]);
	});
});

describe("ImportService.importErpReport", () => {
	it("returns the post-processed promotions", async () => {
		const t = createTestPromotions();
		t.reports.promotions = [
			{
				name: "1964 - PADARIA 16/09/2026",
				startDate: "2026-09-16",
				endDate: "2026-09-18",
				items: [
					{
						sku: "1",
						originalDescription: "PAO FRANCES KG",
						price: 12.99,
						unit: "KG",
						category: "Padaria",
					},
				],
			},
			{ name: "VAZIA", startDate: "", endDate: "", items: [] },
		];
		const result = await t.imports.importErpReport(pdf());
		expect(result.promotions).toEqual([
			{
				name: "PADARIA 16/09",
				startsOn: "2026-09-16",
				endsOn: "2026-09-18",
				items: [
					{
						sku: "1",
						originalDescription: "PAO FRANCES KG",
						description: "PAO FRANCES KG",
						category: "padaria",
						priceCents: 1299,
						unit: "KG",
					},
				],
			},
		]);
		expect(t.reports.files).toHaveLength(1);
	});

	it.each<[string, UploadedFile, string]>([
		["a spreadsheet", csv("a"), "Envie um relatório em PDF."],
		[
			"a file over 15 MB",
			pdf({ size: 15 * 1024 * 1024 + 1 }),
			"O relatório deve ter no máximo 15 MB.",
		],
	])("rejects %s", async (_, file, message) => {
		const t = createTestPromotions();
		await expect(t.imports.importErpReport(file)).rejects.toMatchObject({
			code: "invalid_input",
			message,
			errors: [{ path: "file" }],
		});
		expect(t.reports.files).toEqual([]);
	});

	it("says when no promotion was identified", async () => {
		const t = createTestPromotions();
		await expect(t.imports.importErpReport(pdf())).rejects.toMatchObject({
			code: "unprocessable",
			status: 422,
			message: "Nenhuma promoção foi identificada no relatório.",
		});
	});

	it("fails with the reader (AI) error", async () => {
		const t = createTestPromotions();
		t.reports.error = aiError("ai_rate_limited");
		await expect(t.imports.importErpReport(pdf())).rejects.toMatchObject({
			code: "ai_rate_limited",
		});
	});
});
