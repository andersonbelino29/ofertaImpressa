import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { formErrorsFromProblem } from "./problem";

describe("formErrorsFromProblem", () => {
	it("keeps the first error of each known field", () => {
		const error = new ApiError({
			code: "invalid_input",
			title: "Invalid input",
			status: 400,
			errors: [
				{ path: "storeId", message: "Selecione uma loja ativa." },
				{ path: "storeId", message: "outra" },
				{ path: "unknown", message: "x" },
			],
		});
		expect(formErrorsFromProblem(error, ["storeId", "name"])).toEqual({
			fields: [{ name: "storeId", message: "Selecione uma loja ativa." }],
			handled: true,
		});
		expect(formErrorsFromProblem(error, ["name"]).handled).toBe(false);
	});
});
