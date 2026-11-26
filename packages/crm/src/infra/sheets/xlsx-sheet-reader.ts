import { DomainError } from "@offer-hub/kernel";
import * as XLSX from "xlsx";
import {
	CONTACT_IMPORT_MESSAGES,
	columnOf,
} from "../../core/imports/contact-import";
import type {
	ContactSheetReader,
	Sheet,
	SheetFile,
	SheetRow,
} from "../../core/ports";

const unreadable = () =>
	DomainError.invalidInput([
		{
			path: "file",
			message: CONTACT_IMPORT_MESSAGES.unreadable,
			code: "unreadable",
		},
	]);

function workbookOf(file: SheetFile): XLSX.WorkBook {
	if (file.name.toLowerCase().endsWith(".csv")) {
		const decoded = new TextDecoder("utf-8").decode(file.bytes);
		const text = decoded.charCodeAt(0) === 0xfeff ? decoded.slice(1) : decoded;
		// raw: keep every CSV cell as typed (no number/date guessing).
		return XLSX.read(text, { type: "string", raw: true });
	}
	return XLSX.read(file.bytes, { type: "array" });
}

const cellText = (value: unknown) =>
	value === null || value === undefined ? "" : String(value).trim();

/**
 * First sheet → header row + one object per line (blank lines kept, so the
 * index matches the spreadsheet line). In a `;`-separated CSV, tags typed as
 * `a; b` spill into header-less columns: they are joined back into TAGS.
 */
export function toSheet(matrix: unknown[][]): Sheet {
	const [head = [], ...lines] = matrix;
	const headers = head.map(cellText);
	const rows = lines.map((line): SheetRow => {
		const row: Record<string, string> = {};
		let previous: string | null = null;
		line.forEach((value, index) => {
			const header = headers[index] ?? "";
			const text = cellText(value);
			if (header) {
				row[header] = text;
				previous = header;
			} else if (text && previous && columnOf(previous) === "tags") {
				row[previous] = row[previous] ? `${row[previous]}; ${text}` : text;
			}
		});
		return row;
	});
	return { headers: headers.filter(Boolean), rows };
}

/** `.xlsx`, `.xls` and `.csv` (UTF-8, `,` or `;`) through SheetJS. */
export function createXlsxSheetReader(): ContactSheetReader {
	return {
		async read(file) {
			let workbook: XLSX.WorkBook;
			try {
				workbook = workbookOf(file);
			} catch {
				throw unreadable();
			}
			const first = workbook.SheetNames[0];
			const sheet = first ? workbook.Sheets[first] : undefined;
			if (!sheet) throw unreadable();
			const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
				header: 1,
				raw: true,
				defval: "",
				blankrows: true,
			});
			return toSheet(matrix);
		},
	};
}
