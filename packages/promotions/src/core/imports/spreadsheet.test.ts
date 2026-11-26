import { describe, expect, it } from "bun:test";
import { detectColumns, parseOfferSheet } from "./spreadsheet";

describe("detectColumns", () => {
	it.each<[string, string[], ReturnType<typeof detectColumns>]>([
		[
			"the template",
			["CODIGO", "DESCRICAO", "SETOR", "PRECO", "UNIDADE"],
			{ description: 1, price: 3, sku: 0, unit: 4, sector: 2 },
		],
		[
			"accents and case",
			["Código", "Descrição", "Departamento", "Preço", "Medida"],
			{ description: 1, price: 3, sku: 0, unit: 4, sector: 2 },
		],
		[
			"synonyms",
			["sku", "Produto", "Categoria", "Valor oferta", "UND"],
			{ description: 1, price: 3, sku: 0, unit: 4, sector: 2 },
		],
		[
			"nome / oferta",
			["Nome", "Oferta"],
			{ description: 0, price: 1, sku: null, unit: null, sector: null },
		],
		[
			"no known header",
			["A", "B", "C"],
			{ description: 0, price: 1, sku: null, unit: null, sector: null },
		],
	])("%s", (_, header, expected) => {
		expect(detectColumns(header)).toEqual(expected);
	});
});

describe("parseOfferSheet", () => {
	it("reads the template rows", () => {
		expect(
			parseOfferSheet([
				["CODIGO", "DESCRICAO", "SETOR", "PRECO", "UNIDADE"],
				["1001", "PIC BOV RESF KG", "ACOUGUE", "79.9", "KG"],
				["1002", "CERV HEIN LN 330ML", "BEBIDAS", "5,99", "un"],
				["1003", "BAN CATURRA KG", "HORTIFRUTI", "R$ 4,49", "KG"],
			]),
		).toEqual([
			{
				sku: "1001",
				originalDescription: "PIC BOV RESF KG",
				description: "PIC BOV RESF KG",
				category: "acougue",
				priceCents: 7990,
				unit: "KG",
			},
			{
				sku: "1002",
				originalDescription: "CERV HEIN LN 330ML",
				description: "CERV HEIN LN 330ML",
				category: "bebidas",
				priceCents: 599,
				unit: "UN",
			},
			{
				sku: "1003",
				originalDescription: "BAN CATURRA KG",
				description: "BAN CATURRA KG",
				category: "hortifruti",
				priceCents: 449,
				unit: "KG",
			},
		]);
	});

	it.each<[string, string[][], Record<string, unknown>[]]>([
		[
			"unknown sector → guessed category",
			[
				["Produto", "Preço", "Setor"],
				["SABAO PO OMO 800G", "9,99", "Higiene"],
			],
			[{ category: "limpeza", sku: "1", unit: "UN" }],
		],
		[
			"no sector column → guessed, default Mercearia",
			[
				["Produto", "Preço"],
				["ARROZ PARB LAGUNA 1KG", "2,99"],
			],
			[{ category: "mercearia" }],
		],
		[
			"sku falls back to the data row number",
			[
				["Produto", "Preço"],
				["A", "1"],
				["", "2"],
				["B", "3"],
			],
			[{ sku: "1" }, { sku: "3" }],
		],
		[
			"invalid price → 0 (fixed during review)",
			[
				["Produto", "Preço"],
				["Item", "grátis"],
			],
			[{ priceCents: 0 }],
		],
		[
			"collapses spaces and drops blank rows",
			[["Produto", "Preço"], ["  PAO   FRANCES  ", "12,99"], [], ["   ", "1"]],
			[{ description: "PAO FRANCES", originalDescription: "PAO FRANCES" }],
		],
	])("%s", (_, rows, expected) => {
		const items = parseOfferSheet(rows);
		expect(items).toHaveLength(expected.length);
		expected.forEach((partial, i) => {
			expect(items[i]).toMatchObject(partial);
		});
	});

	it("returns nothing for an empty sheet", () => {
		expect(parseOfferSheet([])).toEqual([]);
		expect(parseOfferSheet([["CODIGO", "DESCRICAO"]])).toEqual([]);
	});
});
