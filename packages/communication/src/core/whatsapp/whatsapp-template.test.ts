import { describe, expect, it } from "bun:test";
import {
	compileTemplateBody,
	isSendable,
	normalizeTemplateStatus,
	renderTemplate,
	templateVariableValues,
	type WhatsappTemplateStatus,
} from "./whatsapp-template";

describe("compileTemplateBody", () => {
	it("numbers every placeholder occurrence in order", () => {
		expect(
			compileTemplateBody("Oi [NOME]! [LOJA] tem oferta, [NOME]."),
		).toEqual({
			bodyText: "Oi {{1}}! {{2}} tem oferta, {{3}}.",
			variables: ["name", "store", "name"],
			examples: ["Maria", "Mercado Centro", "Maria"],
		});
	});

	it("leaves a body without placeholders alone", () => {
		expect(compileTemplateBody("Promoção!")).toEqual({
			bodyText: "Promoção!",
			variables: [],
			examples: [],
		});
	});
});

describe("template values", () => {
	const recipient = { name: "Ana", storeName: "Mercado Bairro" };

	it("fills each variable for the recipient, in order", () => {
		expect(templateVariableValues(["store", "name"], recipient)).toEqual([
			"Mercado Bairro",
			"Ana",
		]);
	});

	it("renders what the recipient reads", () => {
		expect(renderTemplate({ body: "Oi [NOME], [LOJA]!" }, recipient)).toBe(
			"Oi Ana, Mercado Bairro!",
		);
	});
});

describe("normalizeTemplateStatus", () => {
	it.each<[unknown, WhatsappTemplateStatus]>([
		["APPROVED", "approved"],
		[" rejected ", "rejected"],
		["Paused", "paused"],
		["DISABLED", "disabled"],
		["PENDING", "pending"],
		["IN_APPEAL", "pending"],
		[undefined, "pending"],
	])("%s -> %s", (raw, expected) => {
		expect(normalizeTemplateStatus(raw)).toBe(expected);
	});
});

describe("isSendable", () => {
	it("only an approved template can be sent", () => {
		expect(isSendable({ status: "approved" })).toBe(true);
		for (const status of ["pending", "rejected", "paused", "disabled"] as const)
			expect(isSendable({ status })).toBe(false);
	});
});
