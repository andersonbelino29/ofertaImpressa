import { DomainError } from "@offer-hub/kernel";
import { read, utils, type WorkBook } from "xlsx";
import type { SheetReader, UploadedFile } from "../../core/ports";

export const UNREADABLE_SHEET =
	"Não foi possível ler a planilha. Confira o arquivo.";

function workbookOf(file: UploadedFile): WorkBook {
	if (file.name.toLowerCase().endsWith(".csv")) {
		const text = new TextDecoder("utf-8").decode(file.bytes).replace(/^﻿/, "");
		return read(text, { type: "string", raw: true });
	}
	return read(file.bytes, { type: "array" });
}

/** First sheet of `.xlsx`, `.xls` or `.csv` (UTF-8) as rows of text (SheetJS). */
export function createXlsxSheetReader(): SheetReader {
	return {
		async readRows(file) {
			let workbook: WorkBook;
			try {
				workbook = workbookOf(file);
			} catch {
				throw new DomainError("invalid_input", UNREADABLE_SHEET, {
					fix: UNREADABLE_SHEET,
					errors: [
						{ path: "file", message: UNREADABLE_SHEET, code: "unreadable" },
					],
				});
			}
			const name = workbook.SheetNames[0];
			const sheet = name ? workbook.Sheets[name] : undefined;
			if (!sheet) return [];
			const rows = utils.sheet_to_json<unknown[]>(sheet, {
				header: 1,
				defval: "",
				raw: false,
				blankrows: false,
			});
			return rows.map((row) => row.map((cell) => String(cell ?? "")));
		},
	};
}
