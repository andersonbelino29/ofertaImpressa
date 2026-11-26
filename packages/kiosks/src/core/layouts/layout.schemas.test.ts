import { describe, expect, it } from "bun:test";
import { layoutInputSchema, layoutQuerySchema } from "./layout.schemas";

const storeId = "0198a8d1-7f00-7000-8000-000000000001";
const valid = {
	storeId,
	style: "classic" as const,
	title: "  OFERTAS DO DIA ",
	message: "Confira.",
	buttonLabel: "IMPRIMIR OFERTAS",
	primaryColor: "#078738",
	secondaryColor: "#0BB34B",
};

describe("layoutInputSchema", () => {
	it("trims texts, lowercases colors and defaults the kiosk and logo", () => {
		expect(layoutInputSchema.parse(valid)).toEqual({
			...valid,
			title: "OFERTAS DO DIA",
			secondaryColor: "#0bb34b",
			logoUrl: null,
		});
	});

	it("turns an empty logo into null and keeps a URL", () => {
		expect(
			layoutInputSchema.parse({ ...valid, logoUrl: "" }).logoUrl,
		).toBeNull();
		expect(
			layoutInputSchema.parse({ ...valid, logoUrl: "https://cdn/l.png" })
				.logoUrl,
		).toBe("https://cdn/l.png");
	});

	it("asks for the title and the button", () => {
		const result = layoutInputSchema.safeParse({
			...valid,
			title: " ",
			buttonLabel: "",
		});
		expect(result.error?.issues.map((i) => [i.path[0], i.message])).toEqual([
			["title", "Preencha o título e o botão."],
			["buttonLabel", "Preencha o título e o botão."],
		]);
	});

	it("limits title 48, message 160 and button 48", () => {
		const result = layoutInputSchema.safeParse({
			...valid,
			title: "x".repeat(49),
			message: "x".repeat(161),
			buttonLabel: "x".repeat(49),
		});
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"Use até 48 caracteres.",
			"Use até 160 caracteres.",
			"Use até 48 caracteres.",
		]);
	});

	it("rejects colors outside #RRGGBB and unknown styles", () => {
		const result = layoutInputSchema.safeParse({
			...valid,
			style: "neon",
			primaryColor: "green",
		});
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"Escolha a composição.",
			"Use uma cor principal no formato #RRGGBB.",
		]);
	});
});

describe("layoutQuerySchema", () => {
	it("needs a store; the kiosk is optional", () => {
		expect(layoutQuerySchema.parse({ storeId })).toEqual({ storeId });
		expect(layoutQuerySchema.safeParse({}).success).toBe(false);
	});
});
