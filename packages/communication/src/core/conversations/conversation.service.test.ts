import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import {
	addTemplate,
	connectWhatsapp,
	createTestCommunication,
	ORG_A,
	ORG_B,
	STORE_A,
	type TestCommunication,
} from "../../testing/fixtures";
import { OUTSIDE_WINDOW } from "./conversation.service";
import { SESSION_WINDOW_MS } from "./session-window";

describe("ConversationService", () => {
	it("sends a manual message, touches the contact and lists the conversation", async () => {
		const t = createTestCommunication();
		const ana = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Ana" });
		expect(await t.conversations.messages(ORG_A, ana.contactId)).toEqual([]);
		const message = await t.conversations.send(ORG_A, ana.contactId, {
			body: "  Olá, Ana!  ",
		});
		expect(message).toMatchObject({
			organizationId: ORG_A,
			contactId: ana.contactId,
			storeId: STORE_A,
			direction: "outbound",
			kind: "manual",
			campaignId: null,
			body: "Olá, Ana!",
			status: "sent",
			aiGenerated: false,
			externalId: "fake-1",
			createdAt: t.clock.now(),
		});
		expect(t.channel.deliveries).toEqual([
			{
				organizationId: ORG_A,
				messages: [
					{
						contactId: ana.contactId,
						whatsapp: ana.whatsapp,
						body: "Olá, Ana!",
					},
				],
			},
		]);
		expect(ana.lastMessageAt).toEqual(t.clock.now());
		expect(await t.conversations.messages(ORG_A, ana.contactId)).toEqual([
			message,
		]);
		expect(t.events.events).toEqual([
			{
				type: "message.queued",
				organizationId: ORG_A,
				payload: { messageId: message.id, contactId: ana.contactId },
			},
		]);
	});

	it("404 for an unknown contact or another organization's", async () => {
		const t = createTestCommunication();
		const ana = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Ana" });
		for (const call of [
			() => t.conversations.messages(ORG_B, ana.contactId),
			() => t.conversations.send(ORG_A, randomUUIDv7(), { body: "Oi" }),
		]) {
			await expect(call()).rejects.toMatchObject({
				code: "not_found",
				details: { entity: "contact" },
			});
		}
		expect(t.uow.state.messages.size).toBe(0);
	});

	it.each([
		[{ body: " " }, "Digite uma mensagem."],
		[{ body: "x".repeat(4097) }, "Use até 4.096 caracteres na mensagem."],
	])("validates the body %#", async (input, message) => {
		const t = createTestCommunication();
		const ana = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Ana" });
		await expect(
			t.conversations.send(ORG_A, ana.contactId, input),
		).rejects.toMatchObject({
			errors: [{ path: "body", message }],
		});
	});
});

/** The customer wrote `agoMs` ago. */
async function inbound(t: TestCommunication, contactId: string, agoMs: number) {
	await t.uow.repos.messages.insert({
		organizationId: ORG_A,
		contactId,
		storeId: STORE_A,
		direction: "inbound",
		kind: "manual",
		campaignId: null,
		body: "Oi!",
		status: "received",
		aiGenerated: false,
		externalId: null,
		createdAt: new Date(t.clock.now().getTime() - agoMs),
	});
}

describe("ConversationService.send with a connected WhatsApp", () => {
	async function setup() {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		const ana = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Ana" });
		return { t, ana };
	}

	it("sends free text while the customer's 24h window is open", async () => {
		const { t, ana } = await setup();
		await inbound(t, ana.contactId, 1000);
		const message = await t.conversations.send(ORG_A, ana.contactId, {
			body: "Já separei!",
		});
		expect(message).toMatchObject({ status: "sent", body: "Já separei!" });
		expect(t.channel.deliveries[0]?.messages[0]?.template).toBeUndefined();
	});

	it("409 outside the window, delivering and storing nothing", async () => {
		const { t, ana } = await setup();
		for (const agoMs of [SESSION_WINDOW_MS, null]) {
			if (agoMs) await inbound(t, ana.contactId, agoMs);
			await expect(
				t.conversations.send(ORG_A, ana.contactId, { body: "Oi" }),
			).rejects.toMatchObject({
				code: "outside_window",
				status: 409,
				message: OUTSIDE_WINDOW,
			});
		}
		expect(t.channel.deliveries).toEqual([]);
		expect(ana.lastMessageAt).toBeNull();
	});

	it("sends an approved template outside the window, filling the variables", async () => {
		const { t, ana } = await setup();
		const template = await addTemplate(t);
		const message = await t.conversations.send(ORG_A, ana.contactId, {
			templateId: template.id,
		});
		expect(message).toMatchObject({
			status: "sent",
			body: "Olá Ana! Ofertas no Mercado Centro.",
		});
		expect(t.channel.deliveries[0]?.messages).toEqual([
			{
				contactId: ana.contactId,
				whatsapp: ana.whatsapp,
				body: "Olá Ana! Ofertas no Mercado Centro.",
				template: {
					name: "quinta_da_carne",
					language: "pt_BR",
					variables: ["Ana", "Mercado Centro"],
				},
			},
		]);
	});

	it("falls back to a generic store name when the store is gone", async () => {
		const { t } = await setup();
		const orphan = t.contacts.add(ORG_A, {
			storeId: "0190a000-0000-7000-8000-0000000000ff",
			name: "Beto",
		});
		const template = await addTemplate(t);
		const message = await t.conversations.send(ORG_A, orphan.contactId, {
			templateId: template.id,
		});
		expect(message.body).toBe("Olá Beto! Ofertas no nossa loja.");
	});

	it("409 for a template that is not approved yet", async () => {
		const { t, ana } = await setup();
		const template = await addTemplate(t, ORG_A, { status: "pending" });
		await expect(
			t.conversations.send(ORG_A, ana.contactId, { templateId: template.id }),
		).rejects.toMatchObject({
			code: "conflict",
			details: { status: "pending" },
		});
		expect(t.channel.deliveries).toEqual([]);
	});

	it("400 for an unknown template or another organization's", async () => {
		const { t, ana } = await setup();
		const foreign = await addTemplate(t, ORG_B);
		for (const templateId of [randomUUIDv7(), foreign.id])
			await expect(
				t.conversations.send(ORG_A, ana.contactId, { templateId }),
			).rejects.toMatchObject({
				code: "invalid_input",
				errors: [{ path: "templateId" }],
			});
	});

	it("keeps a failed delivery in the conversation without touching the contact", async () => {
		const { t, ana } = await setup();
		await inbound(t, ana.contactId, 1000);
		t.channel.status = "failed";
		const message = await t.conversations.send(ORG_A, ana.contactId, {
			body: "Oi",
		});
		expect(message.status).toBe("failed");
		expect(ana.lastMessageAt).toBeNull();
	});
});

describe("ConversationService.send without WhatsApp (simulator)", () => {
	it("ignores the 24h window and accepts a template in any status", async () => {
		const t = createTestCommunication();
		const ana = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Ana" });
		const template = await addTemplate(t, ORG_A, { status: "pending" });
		await t.conversations.send(ORG_A, ana.contactId, { body: "Oi" });
		await t.conversations.send(ORG_A, ana.contactId, {
			templateId: template.id,
		});
		expect(t.channel.deliveries).toHaveLength(2);
	});

	it("needs a body or a template", async () => {
		const t = createTestCommunication();
		const ana = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Ana" });
		await expect(
			t.conversations.send(ORG_A, ana.contactId, {}),
		).rejects.toMatchObject({ errors: [{ path: "body" }] });
	});
});
