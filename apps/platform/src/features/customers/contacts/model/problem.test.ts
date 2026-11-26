import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { formErrorsFromProblem } from "./problem";

describe("formErrorsFromProblem", () => {
	it("maps the form's fields and leaves the rest", () => {
		const error = new ApiError({
			code: "conflict",
			title: "conflict",
			status: 409,
			errors: [
				{
					path: "whatsapp",
					message: "Este WhatsApp já está cadastrado nesta loja.",
				},
				{ path: "whatsapp", message: "dup" },
				{ path: "tags.0", message: "Tag longa" },
				{ path: "other", message: "x" },
			],
		});
		expect(formErrorsFromProblem(error, ["whatsapp", "tags"])).toEqual({
			fields: [
				{
					name: "whatsapp",
					message: "Este WhatsApp já está cadastrado nesta loja.",
				},
				{ name: "tags", message: "Tag longa" },
			],
			handled: true,
		});
		expect(formErrorsFromProblem(error, ["name"]).handled).toBe(false);
	});
});
