import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import {
	createTestCommunication,
	ORG_A,
	ORG_B,
	STORE_A,
} from "../../testing/fixtures";

describe("ConversationService", () => {
	it("queues a manual message, touches the contact and lists the conversation", async () => {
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
			status: "queued",
			aiGenerated: false,
			createdAt: t.clock.now(),
		});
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
