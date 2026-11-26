import { describe, expect, it } from "bun:test";
import { DomainError, isDomainError } from "./domain-error";

describe("DomainError", () => {
	it("is named DomainError so the HTTP layer maps it by shape", () => {
		const error = DomainError.notFound("network", "n1");
		expect(error.name).toBe("DomainError");
		expect(error).toMatchObject({
			code: "not_found",
			status: 404,
			message: "Network not found",
			details: { entity: "network", id: "n1" },
		});
	});

	it("derives the status from the code, 400 for unknown codes, or takes one", () => {
		expect(new DomainError("conflict", "x").status).toBe(409);
		expect(new DomainError("whatever", "x").status).toBe(400);
		expect(new DomainError("limit", "x", { status: 422 }).status).toBe(422);
	});

	it("points a conflict at a field when given", () => {
		expect(DomainError.conflict("Taken", { field: "code" }).errors).toEqual([
			{ path: "code", message: "Taken", code: "taken" },
		]);
		expect(
			DomainError.conflict("Busy", { field: "status", reason: "busy" })
				.errors?.[0]?.code,
		).toBe("busy");
		expect(DomainError.conflict("No field").errors).toBeUndefined();
	});

	it("explains invalid transitions with a 409", () => {
		const error = DomainError.invalidTransition(
			"store",
			"active",
			"implementing",
		);
		expect(error).toMatchObject({ code: "invalid_transition", status: 409 });
		expect(error.fix).toBeTruthy();
	});

	it("has a default fix for invalid input", () => {
		expect(DomainError.invalidInput([]).fix).toContain("errors");
		expect(DomainError.invalidInput([], "Custom").fix).toBe("Custom");
	});

	it("is recognized by isDomainError", () => {
		expect(isDomainError(DomainError.invalidInput([]))).toBe(true);
		expect(isDomainError(new Error("x"))).toBe(false);
	});
});
