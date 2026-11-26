import { describe, expect, it } from "bun:test";
import { toImportedPromotion, toUploadedFile } from "./imports.schemas";

describe("import HTTP schemas", () => {
	it("turns a File into an uploaded file", async () => {
		const file = await toUploadedFile(
			new File(["abc"], "a.csv", { type: "text/csv" }),
		);
		expect(file).toMatchObject({ name: "a.csv", size: 3 });
		expect(file.type).toStartWith("text/csv");
		expect(new TextDecoder().decode(file.bytes)).toBe("abc");
	});

	it("keeps only the public fields of imported promotions", () => {
		const item = {
			sku: null,
			originalDescription: "A",
			description: "B",
			category: "outros" as const,
			priceCents: 1,
			unit: "UN",
		};
		expect(
			toImportedPromotion({
				name: "N",
				startsOn: "",
				endsOn: "",
				items: [{ ...item, extra: true } as typeof item],
			}),
		).toEqual({ name: "N", startsOn: "", endsOn: "", items: [item] });
	});
});
