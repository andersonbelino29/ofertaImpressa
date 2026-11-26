import { describe, expect, it } from "bun:test";
import { mapUniqueViolation } from "./mappers";

describe("mapUniqueViolation", () => {
	it("maps known unique indexes to a field conflict", () => {
		const error = { code: "23505", constraint: "stores_org_slug_uidx" };
		expect(mapUniqueViolation({ cause: error })).toMatchObject({
			code: "conflict",
			errors: [{ path: "name" }],
		});
		expect(
			mapUniqueViolation({ code: "23505", message: "companies_org_cnpj_uidx" }),
		).toMatchObject({ errors: [{ path: "cnpj" }] });
	});

	it("keeps a generic conflict for unknown indexes and passes other errors", () => {
		expect(
			mapUniqueViolation({ code: "23505", constraint: "x" }),
		).toMatchObject({
			code: "conflict",
		});
		const other = new Error("x");
		expect(mapUniqueViolation(other)).toBe(other);
	});
});
