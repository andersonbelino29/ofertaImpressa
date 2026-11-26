import { describe, expect, it } from "bun:test";
import * as XLSX from "xlsx";
import { createXlsxSheetReader, toSheet } from "./xlsx-sheet-reader";

const reader = createXlsxSheetReader();
const encode = (text: string) => new TextEncoder().encode(text);

function workbook(bookType: "xlsx" | "xls", rows: unknown[][]) {
	const book = XLSX.utils.book_new();
	XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Contatos");
	return new Uint8Array(XLSX.write(book, { type: "array", bookType }));
}

describe("xlsx sheet reader", () => {
	for (const bookType of ["xlsx", "xls"] as const) {
		it(`reads the template columns from .${bookType}`, async () => {
			const sheet = await reader.read({
				name: `modelo.${bookType.toUpperCase()}`,
				bytes: workbook(bookType, [
					["NOME", "WHATSAPP", "TAGS"],
					["João Silva", "(48) 99912-3456", "Cliente frequente; Açougue"],
					["Ana", 48999120001, ""],
				]),
			});
			expect(sheet.headers).toEqual(["NOME", "WHATSAPP", "TAGS"]);
			expect(sheet.rows).toEqual([
				{
					NOME: "João Silva",
					WHATSAPP: "(48) 99912-3456",
					TAGS: "Cliente frequente; Açougue",
				},
				{ NOME: "Ana", WHATSAPP: "48999120001", TAGS: "" },
			]);
		});
	}

	it("reads a UTF-8 CSV with BOM and `;`, joining tags that spilled into extra columns", async () => {
		const sheet = await reader.read({
			name: "contatos.csv",
			bytes: encode(
				"﻿Nome;TELEFONE;TAGS\nJoão Silva;(48) 99912-3456;Cliente frequente; Açougue\n\n;;\nAna;5548999120001;\n",
			),
		});
		expect(sheet.headers).toEqual(["Nome", "TELEFONE", "TAGS"]);
		expect(sheet.rows[0]).toEqual({
			Nome: "João Silva",
			TELEFONE: "(48) 99912-3456",
			TAGS: "Cliente frequente; Açougue",
		});
		expect(sheet.rows.at(-1)).toEqual({
			Nome: "Ana",
			TELEFONE: "5548999120001",
			TAGS: "",
		});
	});

	it("reads a comma CSV keeping cells as typed", async () => {
		const sheet = await reader.read({
			name: "c.csv",
			bytes: encode('NOME,WHATSAPP,TAGS\nBia,048999120002,"vip, padaria"\n'),
		});
		expect(sheet.rows).toEqual([
			{ NOME: "Bia", WHATSAPP: "048999120002", TAGS: "vip, padaria" },
		]);
	});

	it("rejects an unreadable file on the file field", async () => {
		await expect(
			reader.read({
				name: "x.xlsx",
				bytes: new Uint8Array([0x50, 0x4b, 3, 4, 1, 2]),
			}),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "file", code: "unreadable" }],
		});
	});

	it("builds an empty sheet from an empty matrix and ignores stray cells", () => {
		expect(toSheet([])).toEqual({ headers: [], rows: [] });
		expect(
			toSheet([
				["NOME", ""],
				["Ana", "solto"],
			]),
		).toEqual({
			headers: ["NOME"],
			rows: [{ NOME: "Ana" }],
		});
		expect(
			toSheet([
				["TAGS", ""],
				["", "b"],
			]),
		).toEqual({
			headers: ["TAGS"],
			rows: [{ TAGS: "b" }],
		});
	});
});
