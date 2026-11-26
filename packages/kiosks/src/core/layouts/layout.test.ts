import { describe, expect, it } from "bun:test";
import {
	contrastColor,
	DEFAULT_LAYOUT,
	isHexColor,
	luminance,
	resolveLayout,
} from "./layout";

const storeRow = {
	...DEFAULT_LAYOUT,
	style: "minimal" as const,
	title: "OFERTAS DA LOJA",
	primaryColor: "#111111",
	logoUrl: "https://cdn/store-layout.png",
};

describe("resolveLayout", () => {
	it("uses the built-in defaults without rows nor branding", () => {
		expect(resolveLayout({})).toEqual({ ...DEFAULT_LAYOUT, source: "default" });
	});

	it("takes colors and logo from the store branding when nothing is saved", () => {
		expect(
			resolveLayout({
				branding: {
					primaryColor: "#aa0000",
					secondaryColor: null,
					logoUrl: "https://cdn/logo.png",
				},
			}),
		).toEqual({
			...DEFAULT_LAYOUT,
			primaryColor: "#aa0000",
			logoUrl: "https://cdn/logo.png",
			source: "default",
		});
	});

	it("prefers the store default row over the branding", () => {
		const layout = resolveLayout({
			store: storeRow,
			branding: {
				primaryColor: "#aa0000",
				secondaryColor: "#bb0000",
				logoUrl: "x",
			},
		});
		expect(layout).toMatchObject({
			style: "minimal",
			title: "OFERTAS DA LOJA",
			primaryColor: "#111111",
			logoUrl: "https://cdn/store-layout.png",
			source: "store",
		});
	});

	it("merges field by field: kiosk row → store row → branding → defaults", () => {
		const layout = resolveLayout({
			kiosk: { style: "contrast", title: "TOTEM CAIXA", logoUrl: null },
			store: { ...storeRow, logoUrl: null },
			branding: {
				primaryColor: "#aa0000",
				secondaryColor: null,
				logoUrl: "https://cdn/b.png",
			},
		});
		expect(layout).toEqual({
			style: "contrast",
			title: "TOTEM CAIXA",
			message: DEFAULT_LAYOUT.message,
			buttonLabel: DEFAULT_LAYOUT.buttonLabel,
			primaryColor: "#111111",
			secondaryColor: DEFAULT_LAYOUT.secondaryColor,
			logoUrl: "https://cdn/b.png",
			source: "kiosk",
		});
	});

	it("ignores empty strings", () => {
		expect(resolveLayout({ kiosk: { message: "" } }).message).toBe(
			DEFAULT_LAYOUT.message,
		);
	});
});

describe("contrastColor", () => {
	it.each([
		["#ffffff", "#102c20"],
		["#ffd400", "#102c20"],
		["#0bb34b", "#102c20"],
		["#078738", "#ffffff"],
		["#000000", "#ffffff"],
		["#16232d", "#ffffff"],
		["not-a-color", "#ffffff"],
	])("%s → %s", (background, ink) => {
		expect<string>(contrastColor(background)).toBe(ink);
	});
});

describe("luminance and isHexColor", () => {
	it("measures black and white", () => {
		expect(luminance("#000000")).toBe(0);
		expect(luminance("#ffffff")).toBeCloseTo(1, 5);
	});

	it("accepts only #RRGGBB", () => {
		expect(isHexColor("#0bB34b")).toBe(true);
		expect(isHexColor("#fff")).toBe(false);
		expect(isHexColor("0bb34b")).toBe(false);
	});
});
