import { describe, expect, it } from "bun:test";
import { CSV_BOM, csvCell, csvLine, csvResponse } from "./csv";

describe("csvCell", () => {
	it("leaves plain values alone and blanks null/undefined", () => {
		expect(csvCell("Loja Centro")).toBe("Loja Centro");
		expect(csvCell(42)).toBe("42");
		expect(csvCell(null)).toBe("");
		expect(csvCell(undefined)).toBe("");
	});

	it("quotes separators, quotes and line breaks", () => {
		expect(csvCell("a;b")).toBe('"a;b"');
		expect(csvCell('say "hi"')).toBe('"say ""hi"""');
		expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
	});

	it("neutralises spreadsheet formulas", () => {
		expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
		expect(csvCell("+1")).toBe("'+1");
		expect(csvCell(-5)).toBe("-5");
	});
});

describe("csvLine", () => {
	it("joins cells with ; and ends with CRLF", () => {
		expect(csvLine(["a", 1, null])).toBe("a;1;\r\n");
	});
});

describe("csvResponse", () => {
	it("streams BOM, header and rows as an attachment", async () => {
		async function* rows() {
			yield ["L001", "Centro"];
			yield ["L002", "Sul; Norte"];
		}
		const res = csvResponse("stores.csv", ["code", "name"], rows(), {
			"x-extra": "1",
		});
		expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
		expect(res.headers.get("content-disposition")).toBe(
			'attachment; filename="stores.csv"',
		);
		expect(res.headers.get("x-extra")).toBe("1");
		const bytes = new Uint8Array(await res.arrayBuffer());
		expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
		const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
		expect(text).toBe(
			`${CSV_BOM}code;name\r\nL001;Centro\r\nL002;"Sul; Norte"\r\n`,
		);
	});

	it("accepts a plain iterable and stops pulling when cancelled", async () => {
		let pulled = 0;
		function* rows() {
			for (let i = 0; i < 1000; i++) {
				pulled++;
				yield [i];
			}
		}
		const res = csvResponse("x.csv", ["n"], rows());
		const reader = res.body?.getReader();
		await reader?.read();
		await reader?.cancel();
		expect(pulled).toBeLessThan(1000);
	});
});
