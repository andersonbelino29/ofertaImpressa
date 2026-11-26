import { describe, expect, it } from "bun:test";
import { aiError } from "@offer-hub/ai";
import { FakeTextModel } from "@offer-hub/ai/testing";
import {
	CopywritingService,
	cleanCopy,
	PLACEHOLDERS_CHANGED,
} from "./copywriting.service";
import { CAMPAIGN_COPY_SYSTEM, WELCOME_IMPROVE_SYSTEM } from "./prompts";

const setup = () => {
	const model = new FakeTextModel();
	return { model, copy: new CopywritingService({ model }) };
};

describe("cleanCopy", () => {
	it.each([
		["  Oi [NOME]  ", "Oi [NOME]"],
		['"Oi [NOME]"', "Oi [NOME]"],
		["“Oi [NOME]”", "Oi [NOME]"],
		["```\nOi [NOME]\n```", "Oi [NOME]"],
		['"', '"'],
		["", ""],
	])("%p → %p", (raw, expected) => {
		expect(cleanCopy(raw)).toBe(expected);
	});
});

describe("CopywritingService.improveWelcome", () => {
	it("keeps the placeholders and sends the rules as system", async () => {
		const { model, copy } = setup();
		model.reply('"Oi [NOME]! Que bom ter você no [LOJA]."');
		expect(
			await copy.improveWelcome({ body: " Olá [NOME] do [LOJA] " }),
		).toEqual({
			body: "Oi [NOME]! Que bom ter você no [LOJA].",
		});
		const request = model.requests[0];
		expect(request?.system).toBe(WELCOME_IMPROVE_SYSTEM);
		expect(request?.system).toContain("[NOME] e [LOJA] exatamente");
		expect(request?.system).toContain("Não invente ofertas");
		expect(request?.prompt).toContain("Olá [NOME] do [LOJA]");
		expect(request?.temperature).toBe(0.65);
	});

	it("rejects an answer that dropped a placeholder (502)", async () => {
		const { model, copy } = setup();
		model.reply("Oi Maria, bem-vinda ao [LOJA].");
		await expect(
			copy.improveWelcome({ body: "Olá [NOME] do [LOJA]" }),
		).rejects.toMatchObject({
			code: "ai_placeholders_changed",
			status: 502,
			message: PLACEHOLDERS_CHANGED,
			details: { lost: ["[NOME]"] },
		});
	});

	it("rejects an empty answer", async () => {
		const { model, copy } = setup();
		model.reply("   ");
		await expect(copy.improveWelcome({ body: "Olá" })).rejects.toMatchObject({
			code: "ai_empty_response",
		});
	});

	it("passes model failures through", async () => {
		const { model, copy } = setup();
		model.reply(aiError("ai_rate_limited"));
		await expect(copy.improveWelcome({ body: "Olá" })).rejects.toMatchObject({
			code: "ai_rate_limited",
			message: "A IA atingiu o limite de uso. Aguarde e tente novamente.",
		});
	});

	it.each([
		[
			{ body: "x".repeat(6001) },
			"Informe uma mensagem com até 6.000 caracteres.",
		],
		[{ body: "  " }, "Informe a mensagem de boas-vindas."],
		[{}, "Informe uma mensagem com até 6.000 caracteres."],
	])("validates the input %#", async (input, message) => {
		const { model, copy } = setup();
		await expect(copy.improveWelcome(input)).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "body", message }],
		});
		expect(model.requests).toHaveLength(0);
	});
});

describe("CopywritingService.campaignCopy", () => {
	it("writes short WhatsApp copy from the context", async () => {
		const { model, copy } = setup();
		model.reply("*Quinta da Carne* 🥩 Venha ao mercado!");
		expect(
			await copy.campaignCopy({ context: "Quinta da carne, picanha" }),
		).toEqual({
			body: "*Quinta da Carne* 🥩 Venha ao mercado!",
		});
		const request = model.requests[0];
		expect(request?.system).toBe(CAMPAIGN_COPY_SYSTEM);
		expect(request?.system).toContain("asteriscos");
		expect(request?.system).toContain("poucos emojis");
		expect(request?.system).toContain("Não invente preços");
		expect(request?.system).toContain("convidando o cliente a visitar a loja");
		expect(request?.prompt).toContain("Quinta da carne, picanha");
	});

	it.each([
		[
			{ context: "x".repeat(6001) },
			"Informe o contexto da campanha com até 6.000 caracteres.",
		],
		[{ context: "" }, "Informe o contexto da campanha."],
	])("validates the context %#", async (input, message) => {
		const { copy } = setup();
		await expect(copy.campaignCopy(input)).rejects.toMatchObject({
			errors: [{ path: "context", message }],
		});
	});
});
