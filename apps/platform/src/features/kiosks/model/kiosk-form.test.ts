import { describe, expect, it } from "vitest";
import { kiosk } from "../testing";
import {
	emptyKioskForm,
	kioskFormSchema,
	kioskToForm,
	toKioskInput,
} from "./kiosk-form";

const schema = kioskFormSchema({
	name: "name",
	nameMax: "nameMax",
	store: "store",
	inches: "inches",
});

describe("kiosk form", () => {
	it("starts with the device defaults", () => {
		expect(emptyKioskForm("s-1")).toEqual({
			name: "",
			storeId: "s-1",
			printerModel: "Epson TM-T20X",
			screenInches: "15,6",
			orientation: "vertical",
			paperWidth: "80",
		});
	});

	it("validates name, store and inches with the given messages", () => {
		const result = schema.safeParse({ ...emptyKioskForm(), screenInches: "3" });
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"name",
			"store",
			"inches",
		]);
		expect(
			schema.safeParse({ ...emptyKioskForm("s"), name: "x".repeat(41) }).error
				?.issues[0]?.message,
		).toBe("nameMax");
		expect(
			schema.safeParse({ ...emptyKioskForm("s"), name: "T", screenInches: "" })
				.success,
		).toBe(false);
	});

	it("round-trips a kiosk into the API input", () => {
		const values = kioskToForm(kiosk({ paperWidth: 58, screenInches: 21.5 }));
		expect(values).toMatchObject({ screenInches: "21,5", paperWidth: "58" });
		expect(toKioskInput({ ...values, name: "  Caixa " })).toEqual({
			name: "Caixa",
			storeId: "s-1",
			printerModel: "Epson TM-T20X",
			screenInches: 21.5,
			orientation: "vertical",
			paperWidth: 58,
		});
		expect(toKioskInput(emptyKioskForm("s")).paperWidth).toBe(80);
	});
});
