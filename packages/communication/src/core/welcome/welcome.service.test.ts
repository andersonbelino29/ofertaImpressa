import { describe, expect, it } from "bun:test";
import {
	createTestCommunication,
	ORG_A,
	ORG_B,
	STORE_A,
	STORE_B,
} from "../../testing/fixtures";
import { DEFAULT_WELCOME_MESSAGE } from "./welcome-message";

describe("WelcomeService.get", () => {
	it("returns the default text while nothing was saved", async () => {
		const t = createTestCommunication();
		expect(await t.welcome.get(ORG_A, STORE_A)).toEqual({
			storeId: STORE_A,
			body: DEFAULT_WELCOME_MESSAGE,
			isDefault: true,
			updatedAt: null,
		});
	});

	it("404 for a store of another organization", async () => {
		const t = createTestCommunication();
		await expect(t.welcome.get(ORG_A, STORE_B)).rejects.toMatchObject({
			code: "not_found",
			details: { entity: "store", id: STORE_B },
		});
	});
});

describe("WelcomeService.save", () => {
	it("saves the trimmed text, then returns it, and announces it", async () => {
		const t = createTestCommunication();
		const saved = await t.welcome.save(ORG_A, STORE_A, {
			body: "  Oi [NOME]!  ",
		});
		expect(saved).toEqual({
			storeId: STORE_A,
			body: "Oi [NOME]!",
			isDefault: false,
			updatedAt: t.clock.now(),
		});
		expect(await t.welcome.get(ORG_A, STORE_A)).toEqual(saved);
		expect(t.events.events).toEqual([
			{
				type: "welcome_message.updated",
				organizationId: ORG_A,
				payload: { storeId: STORE_A },
			},
		]);
	});

	it.each([
		[{ body: "" }, "Informe a mensagem de boas-vindas."],
		[{ body: "x".repeat(1001) }, "Use até 1.000 caracteres na mensagem."],
		[{}, "Informe a mensagem de boas-vindas."],
	])("rejects invalid text %#", async (input, message) => {
		const t = createTestCommunication();
		await expect(t.welcome.save(ORG_A, STORE_A, input)).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "body", message }],
		});
	});

	it("404 (nothing saved) for another organization's store", async () => {
		const t = createTestCommunication();
		await expect(
			t.welcome.save(ORG_A, STORE_B, { body: "Oi" }),
		).rejects.toMatchObject({
			code: "not_found",
		});
		expect(t.uow.state.welcome.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});
});

describe("WelcomeService.renderFor", () => {
	it("renders the default or saved text with the contact and store names", async () => {
		const t = createTestCommunication();
		expect(await t.welcome.renderFor(ORG_A, STORE_A, "Ana")).toStartWith(
			"Olá Ana, agradecemos pela visita no Mercado Centro",
		);
		await t.welcome.save(ORG_A, STORE_A, {
			body: "[LOJA] dá boas-vindas a [NOME]",
		});
		expect(await t.welcome.renderFor(ORG_A, STORE_A, "Ana")).toBe(
			"Mercado Centro dá boas-vindas a Ana",
		);
		expect(
			await t.directory.welcomeText(ORG_A, {
				storeId: STORE_A,
				contactName: "Bia",
			}),
		).toBe("Mercado Centro dá boas-vindas a Bia");
		await expect(
			t.welcome.renderFor(ORG_B, STORE_A, "Ana"),
		).rejects.toMatchObject({
			code: "not_found",
		});
	});
});

describe("WelcomeService.improve", () => {
	it("asks the model and guards the placeholders", async () => {
		const t = createTestCommunication();
		t.model.reply("Oi [NOME]! Bem-vindo ao [LOJA].", "Oi Ana!");
		expect(await t.welcome.improve({ body: "Olá [NOME] do [LOJA]" })).toEqual({
			body: "Oi [NOME]! Bem-vindo ao [LOJA].",
		});
		await expect(
			t.welcome.improve({ body: "Olá [NOME] do [LOJA]" }),
		).rejects.toMatchObject({
			status: 502,
			message: "A IA alterou os campos [NOME]/[LOJA]. Tente novamente.",
		});
	});
});
