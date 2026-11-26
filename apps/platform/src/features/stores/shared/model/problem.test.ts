import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/api-error";
import { formErrorsFromProblem } from "./problem";

const error = (errors: { path: string; message: string }[]) =>
	new ApiError({ code: "invalid_input", title: "x", status: 400, errors });

describe("formErrorsFromProblem", () => {
	it("keeps the first error of each known field", () => {
		const result = formErrorsFromProblem(
			error([
				{ path: "cnpj", message: "Já cadastrado." },
				{ path: "cnpj", message: "Outro." },
				{ path: "body.name", message: "Obrigatório." },
				{ path: "unknown", message: "?" },
			]),
			["cnpj", "name"],
		);
		expect(result).toEqual({
			handled: true,
			fields: [
				{ name: "cnpj", message: "Já cadastrado." },
				{ name: "name", message: "Obrigatório." },
			],
		});
	});

	it("maps nested paths and aliases", () => {
		const result = formErrorsFromProblem(
			error([
				{ path: "openingHours.2.to", message: "Horário inválido." },
				{ path: "tradeName", message: "Nome fantasia." },
			]),
			["openingHours", "name"],
			{ tradeName: "name" },
		);
		expect(result.fields).toEqual([
			{ name: "openingHours", message: "Horário inválido." },
			{ name: "name", message: "Nome fantasia." },
		]);
	});

	it("is not handled without known fields", () => {
		expect(formErrorsFromProblem(error([]), ["cnpj"])).toEqual({
			fields: [],
			handled: false,
		});
	});
});
