import { describe, expect, it } from "vitest";
import { formatFileSize, IMPORT_ACCEPT, isSpreadsheet } from "./import-file";

describe("import file", () => {
	it("accepts spreadsheets by extension", () => {
		expect(isSpreadsheet("base.XLSX")).toBe(true);
		expect(isSpreadsheet("base.csv")).toBe(true);
		expect(isSpreadsheet("base.pdf")).toBe(false);
		expect(IMPORT_ACCEPT).toBe(".xlsx,.xls,.csv");
	});

	it("formats sizes", () => {
		expect(formatFileSize(512)).toBe("512 B");
		expect(formatFileSize(12_800)).toBe("13 KB");
		expect(formatFileSize(3 * 1024 * 1024)).toBe("3.0 MB");
	});
});
