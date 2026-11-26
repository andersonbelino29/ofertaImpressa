import { describe, expect, it } from "bun:test";
import {
	DEFAULT_WELCOME_MESSAGE,
	lostPlaceholders,
	renderMessage,
	welcomeView,
} from "./welcome-message";

describe("renderMessage", () => {
	it.each([
		[
			DEFAULT_WELCOME_MESSAGE,
			"Olá Ana, agradecemos pela visita no Mercado Centro e ficamos felizes que você queira receber nossas ofertas em primeira mão. Em breve você receberá as ofertas.",
		],
		["[NOME], [NOME]! [LOJA]", "Ana, Ana! Mercado Centro"],
		["Sem campos", "Sem campos"],
		["[nome] fica igual", "[nome] fica igual"],
	])("%s", (body, expected) => {
		expect(
			renderMessage(body, { name: "Ana", storeName: "Mercado Centro" }),
		).toBe(expected);
	});
});

describe("lostPlaceholders", () => {
	it.each([
		["Olá [NOME] do [LOJA]", "Oi [NOME], bem-vindo ao [LOJA]!", []],
		["Olá [NOME] do [LOJA]", "Oi, bem-vindo ao [LOJA]!", ["[NOME]"]],
		["Olá [NOME] do [LOJA]", "Oi Nome da Loja", ["[NOME]", "[LOJA]"]],
		["Olá [NOME] do [LOJA]", "Oi [Nome] do [loja]", ["[NOME]", "[LOJA]"]],
		["Olá [NOME]", "Oi [NOME]", []],
		["Sem campos", "Texto novo", []],
	] as const)("%s → %s", (original, rewritten, lost) => {
		expect(lostPlaceholders(original, rewritten)).toEqual([...lost]);
	});
});

describe("welcomeView", () => {
	it("falls back to the default text", () => {
		expect(welcomeView("s1", null)).toEqual({
			storeId: "s1",
			body: DEFAULT_WELCOME_MESSAGE,
			isDefault: true,
			updatedAt: null,
		});
	});

	it("shows the saved text", () => {
		const updatedAt = new Date();
		expect(
			welcomeView("s1", {
				organizationId: "o",
				storeId: "s1",
				body: "Oi",
				updatedAt,
			}),
		).toEqual({ storeId: "s1", body: "Oi", isDefault: false, updatedAt });
	});
});
