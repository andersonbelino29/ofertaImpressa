export const CSV_SEPARATOR = ";";
export const CSV_BOM = "﻿";

export type CsvCell = string | number | null | undefined;

/** Cells starting like a formula would run in Excel: keep them as text. */
const FORMULA = /^[=+\-@\t\r]/;

export function csvCell(value: CsvCell): string {
	if (value === null || value === undefined) return "";
	let text = String(value);
	if (typeof value === "string" && FORMULA.test(text)) text = `'${text}`;
	return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function csvLine(cells: CsvCell[]): string {
	return `${cells.map(csvCell).join(CSV_SEPARATOR)}\r\n`;
}

/**
 * Streamed CSV download: UTF-8 BOM, `;` separator and CRLF, so Excel (pt-BR)
 * opens it with the right columns and accents. Rows are pulled lazily.
 */
export function csvResponse(
	filename: string,
	header: string[],
	rows: AsyncIterable<CsvCell[]> | Iterable<CsvCell[]>,
	headers: Record<string, string> = {},
): Response {
	const encoder = new TextEncoder();
	const iterator = (async function* () {
		yield CSV_BOM + csvLine(header);
		for await (const row of rows) yield csvLine(row);
	})();
	const body = new ReadableStream<Uint8Array>({
		async pull(controller) {
			const { value, done } = await iterator.next();
			if (done) controller.close();
			else controller.enqueue(encoder.encode(value));
		},
		async cancel() {
			await iterator.return(undefined);
		},
	});
	return new Response(body, {
		headers: {
			...headers,
			"content-type": "text/csv; charset=utf-8",
			"content-disposition": `attachment; filename="${filename}"`,
		},
	});
}
