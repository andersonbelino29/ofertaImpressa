import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { fieldErrorsOf, messageOf } from "./problem";

const error = new ApiError({
	code: "invalid_input",
	title: "Invalid input",
	status: 400,
	fix: "Loja não encontrada ou inativa.",
	errors: [
		{ path: "storeIds", message: "Loja não encontrada ou inativa." },
		{ path: "storeIds", message: "outra" },
		{ path: "items.0.priceCents", message: "Informe um preço maior que zero." },
	],
});

describe("problem helpers", () => {
	it("keys the first error of each path", () => {
		expect(fieldErrorsOf(error)).toEqual({
			storeIds: "Loja não encontrada ou inativa.",
			"items.0.priceCents": "Informe um preço maior que zero.",
		});
		expect(fieldErrorsOf(new Error("x"))).toEqual({});
	});

	it("prefers the Portuguese fix", () => {
		expect(messageOf(error)).toBe("Loja não encontrada ou inativa.");
		expect(
			messageOf(new ApiError({ code: "x", title: "Título", status: 400 })),
		).toBe("Título");
		expect(messageOf(new Error("boom"))).toBe("boom");
		expect(messageOf("raw")).toBe("raw");
	});
});
