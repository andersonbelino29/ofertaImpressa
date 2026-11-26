import { describe, expect, it } from "bun:test";
import {
	openingHoursInputSchema,
	storeInputSchema,
	storePatchSchema,
} from "./store.schemas";

const base = {
	companyId: "0190a000-0000-7000-8000-00000000000a",
	name: " Loja ",
	legalName: "Loja Ltda",
};

describe("store schemas", () => {
	it("trims, lowercases colors and turns empty optional text into null", () => {
		const parsed = storeInputSchema.parse({
			...base,
			primaryColor: "#ABCDEF",
			complement: "",
			state: "SC",
		});
		expect(parsed).toMatchObject({
			name: "Loja",
			primaryColor: "#abcdef",
			complement: null,
		});
	});

	it("refuses bad colors, URLs, hours and UF", () => {
		const issues = (value: unknown) =>
			storeInputSchema.safeParse(value).error?.issues.map((i) => i.path[0]);
		expect(issues({ ...base, primaryColor: "green" })).toEqual([
			"primaryColor",
		]);
		expect(issues({ ...base, logoUrl: "not a url" })).toEqual(["logoUrl"]);
		expect(issues({ ...base, state: "XX" })).toEqual(["state"]);
		expect(
			openingHoursInputSchema.safeParse({
				openingHours: [{ weekday: 7, open: true, from: "25:00", to: "08:00" }],
			}).success,
		).toBe(false);
	});

	it("makes every field optional in a patch", () => {
		expect(storePatchSchema.parse({})).toEqual({});
	});
});
