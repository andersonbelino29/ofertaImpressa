import { describe, expect, it } from "bun:test";
import {
	CATEGORY_LABELS,
	categoryFromText,
	categoryLabel,
	PROMOTION_CATEGORIES,
} from "./categories";

describe("categoryFromText", () => {
	it.each([
		["ACOUGUE", "acougue"],
		["Açougue", "acougue"],
		["  bebidas ", "bebidas"],
		["HORTIFRUTI", "hortifruti"],
		["Frios e Laticínios", "frios_laticinios"],
		["FRIOS E LATICINIOS", "frios_laticinios"],
		["frios   e laticinios", "frios_laticinios"],
		["frios_laticinios", "frios_laticinios"],
		["Outros", "outros"],
	] as const)("%s → %s", (text, expected) => {
		expect(categoryFromText(text)).toBe(expected);
	});

	it.each([["Eletrônicos"], [""], [null], [undefined]])(
		"returns null for %p",
		(text) => {
			expect(categoryFromText(text)).toBeNull();
		},
	);
});

describe("categoryLabel", () => {
	it("has a Portuguese label for every category", () => {
		expect(PROMOTION_CATEGORIES.map(categoryLabel)).toEqual(
			Object.values(CATEGORY_LABELS),
		);
		expect(categoryLabel("frios_laticinios")).toBe("Frios e Laticínios");
	});
});
