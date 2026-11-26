import { describe, expect, it } from "bun:test";
import {
	addressOf,
	cnpjOf,
	compact,
	diff,
	maskChanges,
	phoneOf,
	zipOf,
} from "./contact";

describe("contact helpers", () => {
	it("normalizes phones, CNPJ and CEP or points at the field", () => {
		expect(phoneOf("(48) 99999-1234", "whatsapp")).toBe("48999991234");
		expect(phoneOf(null, "phone")).toBeNull();
		expect(() => phoneOf("123", "whatsapp")).toThrow(
			expect.objectContaining({
				errors: [expect.objectContaining({ path: "whatsapp" })],
			}),
		);
		expect(cnpjOf("11.222.333/0001-81")).toBe("11222333000181");
		expect(() => cnpjOf("11.222.333/0001-00")).toThrow(
			expect.objectContaining({ code: "invalid_input" }),
		);
		expect(zipOf("88010-000")).toBe("88010000");
		expect(zipOf("")).toBeNull();
		expect(() => zipOf("123")).toThrow(
			expect.objectContaining({
				errors: [expect.objectContaining({ path: "zipCode" })],
			}),
		);
	});

	it("keeps only sent address fields", () => {
		expect(addressOf({ city: "Itajaí", zipCode: "88300-000" })).toEqual({
			city: "Itajaí",
			zipCode: "88300000",
		});
		expect(compact({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null });
	});

	it("diffs and masks personal data in changes", () => {
		const changes = diff(
			{ name: "A", whatsapp: "1", hours: [1] },
			{ name: "B", whatsapp: "2", hours: [1] },
		);
		expect(changes).toEqual({
			name: { from: "A", to: "B" },
			whatsapp: { from: "1", to: "2" },
		});
		expect(maskChanges(changes)).toEqual({
			name: { from: "A", to: "B" },
			whatsapp: { from: "***", to: "***" },
		});
	});
});
