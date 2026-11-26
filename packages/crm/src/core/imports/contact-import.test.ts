import { describe, expect, it } from "bun:test";
import {
	CONTACT_IMPORT_MESSAGES,
	columnOf,
	hasFileExtension,
	hasRequiredColumns,
	parseContactRows,
} from "./contact-import";

describe("columns", () => {
	it("recognizes the template headers ignoring case and accents", () => {
		expect(
			[
				"NOME",
				"Nome",
				" nome ",
				"WHATSAPP",
				"TELEFONE",
				"Telefone",
				"Celular",
				"TAGS",
				"Tag",
			].map(columnOf),
		).toEqual([
			"name",
			"name",
			"name",
			"whatsapp",
			"whatsapp",
			"whatsapp",
			"whatsapp",
			"tags",
			"tags",
		]);
		expect(columnOf("Código")).toBeNull();
	});

	it("needs a name and a number column", () => {
		expect(hasRequiredColumns(["Nome", "TELEFONE"])).toBe(true);
		expect(hasRequiredColumns(["NOME", "TAGS"])).toBe(false);
	});

	it("accepts .xlsx, .xls and .csv only", () => {
		expect(["a.xlsx", "B.XLS", "c.csv"].map(hasFileExtension)).toEqual([
			true,
			true,
			true,
		]);
		expect(hasFileExtension("d.pdf")).toBe(false);
	});
});

describe("parseContactRows", () => {
	it("keeps rows with a name and a valid mobile, numbering lines from 2", () => {
		const result = parseContactRows([
			{
				NOME: "João Silva",
				WHATSAPP: "(48) 99912-3456",
				TAGS: "Cliente frequente; Açougue",
			},
			{ Nome: "Ana", TELEFONE: "+55 48 99912-0001", Extra: "x" },
			{ NOME: "Jo", WHATSAPP: "48999120002" },
			{ NOME: "Maria Clara", WHATSAPP: "4833334444" },
			{ NOME: "", WHATSAPP: "", TAGS: "" },
			{ NOME: `  ${"Nome Muito Longo ".repeat(6)} `, WHATSAPP: 48999120003 },
		]);
		expect(result.valid).toEqual([
			{
				row: 2,
				name: "João Silva",
				whatsapp: "48999123456",
				tags: ["Cliente frequente", "Açougue"],
			},
			{ row: 3, name: "Ana", whatsapp: "48999120001", tags: [] },
			{
				row: 7,
				name: "Nome Muito Longo ".repeat(6).trim().slice(0, 80).trim(),
				whatsapp: "48999120003",
				tags: [],
			},
		]);
		expect(result.skipped).toEqual([
			{ row: 4, reason: CONTACT_IMPORT_MESSAGES.name },
			{ row: 5, reason: CONTACT_IMPORT_MESSAGES.whatsapp },
		]);
	});

	it("merges the tags of a repeated number into its first row", () => {
		const result = parseContactRows([
			{ NOME: "João Silva", WHATSAPP: "48999123456", TAGS: "vip" },
			{ NOME: "João S.", WHATSAPP: "(48) 99912-3456", TAGS: "padaria | VIP" },
		]);
		expect(result.valid).toEqual([
			{
				row: 2,
				name: "João Silva",
				whatsapp: "48999123456",
				tags: ["vip", "padaria"],
			},
		]);
		expect(result.skipped).toEqual([
			{ row: 3, reason: CONTACT_IMPORT_MESSAGES.duplicate(2) },
		]);
	});

	it("uses the first column of each kind and treats null cells as empty", () => {
		expect(
			parseContactRows([
				{
					NOME: "Ana Lima",
					Nome: "Outro",
					WHATSAPP: null,
					TELEFONE: "48999120009",
				},
			]).valid,
		).toEqual([
			{ row: 2, name: "Ana Lima", whatsapp: "48999120009", tags: [] },
		]);
	});
});
