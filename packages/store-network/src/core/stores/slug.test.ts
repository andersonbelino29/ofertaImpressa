import { describe, expect, it } from "bun:test";
import { slugify, uniqueSlug } from "./slug";

describe("slugify", () => {
	it.each([
		["Mercado São João", "mercado-sao-joao"],
		["  Loja   Centro!! ", "loja-centro"],
		["###", "loja"],
		["a".repeat(70), "a".repeat(60)],
	])("%s → %s", (name, slug) => {
		expect(slugify(name)).toBe(slug);
	});
});

describe("uniqueSlug", () => {
	it("adds -2, -3… on collision", () => {
		expect(uniqueSlug("loja", new Set())).toBe("loja");
		expect(uniqueSlug("loja", new Set(["loja"]))).toBe("loja-2");
		expect(uniqueSlug("loja", new Set(["loja", "loja-2"]))).toBe("loja-3");
	});
});
