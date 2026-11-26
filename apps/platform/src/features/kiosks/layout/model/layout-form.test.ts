import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";
import { describe, expect, it } from "vitest";
import { layoutView } from "../../testing";
import {
	layoutFormSchema,
	layoutToForm,
	previewLook,
	toLayoutInput,
} from "./layout-form";

const schema = layoutFormSchema({
	required: "required",
	max: (max) => `max ${max}`,
	color: "color",
});

describe("layoutFormSchema", () => {
	it("asks for title and button, limits the texts and checks colors", () => {
		const values = layoutToForm(layoutView());
		expect(schema.safeParse(values).success).toBe(true);
		const result = schema.safeParse({
			...values,
			title: " ",
			buttonLabel: "",
			message: "x".repeat(161),
			primaryColor: "green",
		});
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"required",
			"max 160",
			"required",
			"color",
		]);
	});
});

describe("layoutToForm", () => {
	it("keeps only a logo of its own (not the store one)", () => {
		expect(
			layoutToForm(
				layoutView({ logoUrl: "https://cdn/s.png" }),
				"https://cdn/s.png",
			).logoUrl,
		).toBeNull();
		expect(
			layoutToForm(
				layoutView({ logoUrl: "https://cdn/own.png" }),
				"https://cdn/s.png",
			).logoUrl,
		).toBe("https://cdn/own.png");
		expect(
			layoutToForm(layoutView({ primaryColor: "#AABBCC" })).primaryColor,
		).toBe("#aabbcc");
	});
});

describe("toLayoutInput", () => {
	it("targets the store default or a kiosk", () => {
		const values = { ...layoutToForm(layoutView()), title: "  NOVO  " };
		expect(toLayoutInput(values, { storeId: "s-1" })).toMatchObject({
			storeId: "s-1",
			kioskId: null,
			title: "NOVO",
			logoUrl: null,
		});
		expect(
			toLayoutInput(values, { storeId: "s-1", kioskId: "k-1" }).kioskId,
		).toBe("k-1");
	});
});

describe("previewLook", () => {
	it("draws the form values, falling back to defaults and the store logo", () => {
		const fallback = { ...DEFAULT_LAYOUT };
		expect(
			previewLook(
				{ title: "", style: "contrast" },
				fallback,
				"https://cdn/s.png",
			),
		).toEqual({
			...DEFAULT_LAYOUT,
			style: "contrast",
			logoUrl: "https://cdn/s.png",
		});
		expect(
			previewLook(
				{
					title: "X",
					buttonLabel: "Y",
					logoUrl: "https://cdn/o.png",
					message: "",
				},
				fallback,
				null,
			),
		).toMatchObject({
			title: "X",
			buttonLabel: "Y",
			logoUrl: "https://cdn/o.png",
			message: "",
		});
	});
});
