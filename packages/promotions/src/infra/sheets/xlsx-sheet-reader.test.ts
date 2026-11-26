import { describe, expect, it } from "bun:test";
import { utils, write } from "xlsx";
import type { UploadedFile } from "../../core/ports";
import { createXlsxSheetReader } from "./xlsx-sheet-reader";

const file = (name: string, bytes: Uint8Array): UploadedFile => ({
	name,
	type: "",
	size: bytes.byteLength,
	bytes,
});

const reader = createXlsxSheetReader();

describe("XlsxSheetReader", () => {
	it("reads the first sheet of an .xlsx as text rows", async () => {
		const book = utils.book_new();
		utils.book_append_sheet(
			book,
			utils.aoa_to_sheet([
				["CODIGO", "DESCRICAO", "SETOR", "PRECO", "UNIDADE"],
				[1001, "PIC BOV RESF KG", "ACOUGUE", 79.9, "KG"],
			]),
			"Ofertas",
		);
		utils.book_append_sheet(book, utils.aoa_to_sheet([["outra"]]), "Outra");
		const bytes = new Uint8Array(
			write(book, { type: "array", bookType: "xlsx" }),
		);
		expect(await reader.readRows(file("ofertas.xlsx", bytes))).toEqual([
			["CODIGO", "DESCRICAO", "SETOR", "PRECO", "UNIDADE"],
			["1001", "PIC BOV RESF KG", "ACOUGUE", "79.9", "KG"],
		]);
	});

	it("reads a UTF-8 CSV with accents (comma or semicolon)", async () => {
		const csv = '﻿Código;Descrição;Preço\n1;PÃO FRANCÊS;"12,99"\n';
		const rows = await reader.readRows(
			file("ofertas.CSV", new TextEncoder().encode(csv)),
		);
		expect(rows).toEqual([
			["Código", "Descrição", "Preço"],
			["1", "PÃO FRANCÊS", "12,99"],
		]);
		const comma = await reader.readRows(
			file("b.csv", new TextEncoder().encode('a,b\nx,"1,5"\n')),
		);
		expect(comma).toEqual([
			["a", "b"],
			["x", "1,5"],
		]);
	});

	it("reads the template shipped with the app", async () => {
		const path = new URL(
			"../../../../../apps/platform/public/modelos/OfertaHub_MODELO_Importacao_Promocoes.xlsx",
			import.meta.url,
		);
		const bytes = new Uint8Array(await Bun.file(path).arrayBuffer());
		const rows = await reader.readRows(file("modelo.xlsx", bytes));
		expect(rows[0]).toEqual([
			"CODIGO",
			"DESCRICAO",
			"SETOR",
			"PRECO",
			"UNIDADE",
		]);
		expect(rows.length).toBeGreaterThan(1);
	});

	it("returns no rows for an empty csv and fails on garbage", async () => {
		expect(await reader.readRows(file("a.csv", new Uint8Array()))).toEqual([]);
		await expect(
			reader.readRows(
				file("a.xlsx", new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3])),
			),
		).rejects.toMatchObject({ code: "invalid_input" });
	});
});
