import { describe, expect, it } from "bun:test";
import {
	connectWhatsapp,
	createTestCommunication,
	ORG_A,
	STORE_A,
	type TestCommunication,
	WHATSAPP_WEBHOOK_TOKEN,
} from "../../testing/fixtures";

const SESSION = "cloud-conn-1";
const NUMBER = "11987654321";
const JID = `55${NUMBER}@s.whatsapp.net`;
const SENT_AT = Date.parse("2026-11-10T11:59:00.000Z");

const envelope = (
	event: string,
	data: Record<string, unknown>,
	sessionId = SESSION,
) => ({ event, sessionId, data, timestamp: "2026-11-10T12:00:00.000Z" });

const received = (overrides: Record<string, unknown> = {}) =>
	envelope("messages.received", {
		id: "MSG-1",
		type: "text",
		message: "Oi, tem picanha?",
		fromMe: false,
		is_group: false,
		timestamp: SENT_AT,
		from: { jid: JID },
		to: { jid: "5511999990000@s.whatsapp.net" },
		...overrides,
	});

async function setup() {
	const t = createTestCommunication();
	await connectWhatsapp(t);
	const ana = t.contacts.add(ORG_A, {
		storeId: STORE_A,
		name: "Ana",
		whatsapp: NUMBER,
	});
	return { t, ana };
}

const post = (
	t: TestCommunication,
	body: unknown,
	token = WHATSAPP_WEBHOOK_TOKEN,
) => t.whatsappWebhooks.handle(token, body);

const stored = (t: TestCommunication) => [...t.uow.state.messages.values()];

describe("webhook: token and envelope", () => {
	it("404 for an unknown token, doing nothing", async () => {
		const { t } = await setup();
		await expect(post(t, received(), "wrong")).rejects.toMatchObject({
			code: "not_found",
		});
		expect(stored(t)).toEqual([]);
	});

	it("400 for a body that is not an envelope", async () => {
		const { t } = await setup();
		await expect(post(t, { nothing: true })).rejects.toMatchObject({
			code: "invalid_input",
		});
	});

	it("ignores another session posting to this organization's URL", async () => {
		const { t } = await setup();
		expect(await post(t, { ...received(), sessionId: "cloud-other" })).toEqual({
			handled: false,
			reason: "session_mismatch",
		});
		expect(stored(t)).toEqual([]);
	});

	it("ignores events it does not handle", async () => {
		const { t } = await setup();
		expect(await post(t, envelope("chats.update", {}))).toEqual({
			handled: false,
			reason: "event_not_handled",
		});
	});
});

describe("webhook: session.created", () => {
	async function pending() {
		const t = createTestCommunication();
		const { webhookUrl } = await t.whatsappConnection.startConnect(ORG_A, {
			mode: "coexistence",
		});
		const token = webhookUrl.split("/").at(-1) ?? "";
		return { t, token };
	}

	it("connects the organization with the id and number D-API reports", async () => {
		const { t, token } = await pending();
		t.clock.advance(1000);
		const result = await post(
			t,
			envelope(
				"session.created",
				{
					connectionId: "conn-9",
					phoneNumber: "+5511988887777",
					metadata: { organizationId: ORG_A },
				},
				"cloud-conn-9",
			),
			token,
		);
		expect(result).toEqual({ handled: true });
		expect(await t.uow.repos.whatsappConnections.find(ORG_A)).toMatchObject({
			status: "connected",
			mode: "coexistence",
			connectionId: "conn-9",
			phoneNumber: "+5511988887777",
			connectedAt: t.clock.now(),
		});
		expect(t.events.events).toEqual([
			{
				type: "whatsapp.connected",
				organizationId: ORG_A,
				payload: { mode: "coexistence" },
			},
		]);
	});

	it("is idempotent: a retry keeps the first connection time and announces nothing", async () => {
		const { t, token } = await pending();
		const body = envelope("session.created", { connectionId: "conn-9" }, "x");
		await post(t, body, token);
		const first = await t.uow.repos.whatsappConnections.find(ORG_A);
		t.clock.advance(5000);
		expect(await post(t, body, token)).toEqual({ handled: true });
		expect(await t.uow.repos.whatsappConnections.find(ORG_A)).toMatchObject({
			status: "connected",
			connectionId: "conn-9",
			connectedAt: first?.connectedAt,
			updatedAt: t.clock.now(),
		});
		expect(t.events.events).toHaveLength(1);
	});

	it("refuses metadata that names another organization", async () => {
		const { t, token } = await pending();
		const result = await post(
			t,
			envelope(
				"session.created",
				{ connectionId: "conn-9", metadata: { organizationId: "other" } },
				"x",
			),
			token,
		);
		expect(result).toEqual({ handled: false, reason: "organization_mismatch" });
		expect((await t.uow.repos.whatsappConnections.find(ORG_A))?.status).toBe(
			"pending",
		);
	});

	it("400 without a connection id", async () => {
		const { t, token } = await pending();
		await expect(
			post(t, envelope("session.created", {}, "x"), token),
		).rejects.toMatchObject({ code: "invalid_input" });
	});
});

describe("webhook: connection.status", () => {
	it("marks the connection disconnected and connected again", async () => {
		const { t } = await setup();
		for (const status of ["logged_out", "connected"] as const) {
			expect(await post(t, envelope("connection.status", { status }))).toEqual({
				handled: true,
			});
			expect((await t.uow.repos.whatsappConnections.find(ORG_A))?.status).toBe(
				status === "connected" ? "connected" : "disconnected",
			);
		}
	});

	it("does nothing when the status is already the reported one", async () => {
		const { t } = await setup();
		const before = await t.uow.repos.whatsappConnections.find(ORG_A);
		t.clock.advance(1000);
		await post(t, envelope("connection.status", { status: "connected" }));
		expect(await t.uow.repos.whatsappConnections.find(ORG_A)).toEqual(before);
	});

	it("keeps the first connection time when reconnecting", async () => {
		const { t } = await setup();
		const first = await t.uow.repos.whatsappConnections.find(ORG_A);
		await post(t, envelope("connection.status", { status: "disconnected" }));
		t.clock.advance(1000);
		await post(t, envelope("connection.status", { status: "connected" }));
		expect(
			(await t.uow.repos.whatsappConnections.find(ORG_A))?.connectedAt,
		).toEqual(first?.connectedAt ?? null);
	});

	it("stamps the connection time when it never had one", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t, ORG_A, {
			status: "disconnected",
			connectedAt: null,
		});
		await post(t, envelope("connection.status", { status: "connected" }));
		expect(
			(await t.uow.repos.whatsappConnections.find(ORG_A))?.connectedAt,
		).toEqual(t.clock.now());
	});

	it("ignores intermediate statuses like connecting", async () => {
		const { t } = await setup();
		expect(
			await post(t, envelope("connection.status", { status: "connecting" })),
		).toEqual({ handled: false, reason: "status_not_handled" });
		expect((await t.uow.repos.whatsappConnections.find(ORG_A))?.status).toBe(
			"connected",
		);
	});
});

describe("webhook: messages.received", () => {
	it("stores the customer's message in their conversation and touches the contact", async () => {
		const { t, ana } = await setup();
		expect(await post(t, received())).toEqual({ handled: true });
		expect(stored(t)).toEqual([
			expect.objectContaining({
				organizationId: ORG_A,
				contactId: ana.contactId,
				storeId: STORE_A,
				direction: "inbound",
				kind: "manual",
				campaignId: null,
				body: "Oi, tem picanha?",
				status: "received",
				aiGenerated: false,
				externalId: "MSG-1",
				createdAt: new Date(SENT_AT),
			}),
		]);
		expect(ana.lastMessageAt).toEqual(new Date(SENT_AT));
		expect(t.events.events).toEqual([
			{
				type: "message.received",
				organizationId: ORG_A,
				payload: {
					messageId: stored(t)[0]?.id as string,
					contactId: ana.contactId,
				},
			},
		]);
		expect(await t.conversations.messages(ORG_A, ana.contactId)).toHaveLength(
			1,
		);
	});

	it("opens the 24h window for the contact", async () => {
		const { t, ana } = await setup();
		await post(t, received({ timestamp: t.clock.now().getTime() - 1000 }));
		await t.conversations.send(ORG_A, ana.contactId, { body: "Temos sim!" });
		expect(t.channel.sentBodies()).toEqual(["Temos sim!"]);
	});

	it("is idempotent: D-API retrying the same message stores it once", async () => {
		const { t } = await setup();
		await post(t, received());
		expect(await post(t, received())).toEqual({
			handled: false,
			reason: "duplicate",
		});
		expect(stored(t)).toHaveLength(1);
		expect(t.events.events).toHaveLength(1);
	});

	it("treats the loser of a concurrent delivery as a duplicate", async () => {
		const { t, ana } = await setup();
		const run = t.uow.run.bind(t.uow);
		let first = true;
		t.uow.run = async (work) => {
			if (first) {
				first = false;
				await t.uow.repos.messages.insert({
					organizationId: ORG_A,
					contactId: ana.contactId,
					storeId: STORE_A,
					direction: "inbound",
					kind: "manual",
					campaignId: null,
					body: "Oi, tem picanha?",
					status: "received",
					aiGenerated: false,
					externalId: "MSG-1",
					createdAt: new Date(SENT_AT),
				});
				throw new Error("unique violation");
			}
			return run(work);
		};
		expect(await post(t, received())).toEqual({
			handled: false,
			reason: "duplicate",
		});
		expect(stored(t)).toHaveLength(1);
	});

	it("rethrows a failure that is not a duplicate", async () => {
		const { t } = await setup();
		t.uow.run = async () => {
			throw new Error("disk full");
		};
		await expect(post(t, received())).rejects.toThrow("disk full");
	});

	it("stores what the owner typed on the phone (coexistence) as ours", async () => {
		const { t, ana } = await setup();
		const result = await post(
			t,
			received({
				id: "MSG-2",
				fromMe: true,
				message: "Chegou, pode vir buscar",
				from: { jid: "5511999990000@s.whatsapp.net" },
				to: { jid: JID },
			}),
		);
		expect(result).toEqual({ handled: true });
		expect(stored(t)[0]).toMatchObject({
			contactId: ana.contactId,
			direction: "outbound",
			status: "sent",
			body: "Chegou, pode vir buscar",
			externalId: "MSG-2",
		});
	});

	it("shows a placeholder for media without a caption, and caps huge texts", async () => {
		const { t } = await setup();
		await post(t, received({ id: "A", type: "image", message: "  " }));
		await post(t, received({ id: "B", message: "x".repeat(5000) }));
		const bodies = stored(t).map((m) => m.body);
		expect(bodies[0]).toBe("[image]");
		expect(bodies[1]).toHaveLength(4096);
	});

	it("uses the arrival time when D-API sends no timestamp", async () => {
		const { t } = await setup();
		await post(t, received({ timestamp: undefined }));
		expect(stored(t)[0]?.createdAt).toEqual(t.clock.now());
	});

	it.each([
		["a group", { is_group: true }, "not_a_conversation_message"],
		["a reaction", { type: "reaction" }, "not_a_conversation_message"],
		["a LID sender", { from: { jid: "123@lid" } }, "unknown_number"],
		["no sender", { from: undefined }, "unknown_number"],
		[
			"a landline",
			{ from: { jid: "554833334444@s.whatsapp.net" } },
			"unknown_number",
		],
		[
			"a stranger",
			{ from: { jid: "5511911112222@s.whatsapp.net" } },
			"unknown_contact",
		],
	])("ignores %s", async (_name, overrides, reason) => {
		const { t } = await setup();
		expect(await post(t, received(overrides))).toEqual({
			handled: false,
			reason,
		});
		expect(stored(t)).toEqual([]);
		expect(t.events.events).toEqual([]);
	});

	it("never reaches a contact of another organization", async () => {
		const { t } = await setup();
		t.contacts.contacts.length = 0;
		t.contacts.add("0190a000-0000-7000-8000-00000000000b", {
			storeId: STORE_A,
			name: "Intruso",
			whatsapp: NUMBER,
		});
		expect(await post(t, received())).toEqual({
			handled: false,
			reason: "unknown_contact",
		});
	});
});

describe("webhook: delivery and read receipts", () => {
	async function sentMessage() {
		const { t, ana } = await setup();
		await post(t, received({ timestamp: t.clock.now().getTime() }));
		const message = await t.conversations.send(ORG_A, ana.contactId, {
			body: "Tem sim",
		});
		return { t, message };
	}
	const receipt = (event: string, id: string) =>
		envelope(event, { message_id: id });

	it("moves a sent message to delivered, then read", async () => {
		const { t, message } = await sentMessage();
		expect(message.status).toBe("sent");
		const id = message.externalId ?? "";
		expect(await post(t, receipt("message.delivered", id))).toEqual({
			handled: true,
		});
		expect(t.uow.state.messages.get(message.id)?.status).toBe("delivered");
		expect(await post(t, receipt("message.read", id))).toEqual({
			handled: true,
		});
		expect(t.uow.state.messages.get(message.id)?.status).toBe("read");
	});

	it("never moves a message backwards (late or repeated receipts)", async () => {
		const { t, message } = await sentMessage();
		const id = message.externalId ?? "";
		await post(t, receipt("message.read", id));
		for (const event of ["message.delivered", "message.read"])
			expect(await post(t, receipt(event, id))).toEqual({
				handled: false,
				reason: "status_not_newer",
			});
		expect(t.uow.state.messages.get(message.id)?.status).toBe("read");
	});

	it("does not touch messages that cannot be delivered or read", async () => {
		const { t, message } = await sentMessage();
		t.uow.state.messages.set(message.id, { ...message, status: "failed" });
		expect(
			await post(t, receipt("message.read", message.externalId ?? "")),
		).toEqual({ handled: false, reason: "status_not_newer" });
		expect(t.uow.state.messages.get(message.id)?.status).toBe("failed");
	});

	it("ignores a receipt for a message it never sent", async () => {
		const { t } = await sentMessage();
		expect(await post(t, receipt("message.read", "NOPE"))).toEqual({
			handled: false,
			reason: "unknown_message",
		});
	});
});
