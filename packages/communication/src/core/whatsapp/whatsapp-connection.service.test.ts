import { describe, expect, it } from "bun:test";
import { createCommunicationModule } from "../../module";
import {
	connectWhatsapp,
	createTestCommunication,
	ORG_A,
	ORG_B,
	WHATSAPP_PUBLISHABLE_KEY,
	WHATSAPP_WEBHOOK_BASE_URL,
} from "../../testing/fixtures";
import {
	FakeMessageChannel,
	FakeWhatsappGateway,
} from "../../testing/in-memory";
import { hashWebhookToken } from "./whatsapp-connection";
import { NOT_CONFIGURED } from "./whatsapp-connection.service";

describe("WhatsappConnectionService.status", () => {
	it("is not connected before the onboarding", async () => {
		const t = createTestCommunication();
		expect(await t.whatsappConnection.status(ORG_A)).toEqual({
			configured: true,
			status: "not_connected",
			mode: null,
			phoneNumber: null,
			connectedAt: null,
		});
	});

	it("shows the connected number and its mode", async () => {
		const t = createTestCommunication();
		const saved = await connectWhatsapp(t, ORG_A, { mode: "coexistence" });
		expect(await t.whatsappConnection.status(ORG_A)).toEqual({
			configured: true,
			status: "connected",
			mode: "coexistence",
			phoneNumber: saved.phoneNumber,
			connectedAt: saved.connectedAt,
		});
		expect((await t.whatsappConnection.status(ORG_B)).status).toBe(
			"not_connected",
		);
	});

	it("says when D-API is not configured in this environment", async () => {
		const t = createTestCommunication();
		const unconfigured = createCommunicationModule({
			uow: t.uow,
			clock: t.clock,
			events: t.events,
			contacts: t.contacts,
			stores: t.stores,
			channel: new FakeMessageChannel(),
			gateway: new FakeWhatsappGateway(),
			whatsapp: { publishableKey: null, webhookBaseUrl: null },
			model: t.model,
		});
		expect(
			(await unconfigured.whatsappConnection.status(ORG_A)).configured,
		).toBe(false);
	});
});

describe("WhatsappConnectionService.startConnect", () => {
	it("stores a pending connection and hands the browser a secret webhook URL", async () => {
		const t = createTestCommunication();
		const session = await t.whatsappConnection.startConnect(ORG_A, {
			mode: "coexistence",
		});
		expect(session).toMatchObject({
			publishableKey: WHATSAPP_PUBLISHABLE_KEY,
			mode: "coexistence",
			metadata: { organizationId: ORG_A },
		});
		const prefix = `${WHATSAPP_WEBHOOK_BASE_URL}/v1/webhooks/dapi/`;
		expect(session.webhookUrl.startsWith(prefix)).toBe(true);
		const token = session.webhookUrl.slice(prefix.length);
		const stored = await t.uow.repos.whatsappConnections.find(ORG_A);
		expect(stored).toMatchObject({
			mode: "coexistence",
			status: "pending",
			connectionId: null,
			webhookTokenHash: hashWebhookToken(token),
			createdAt: t.clock.now(),
		});
		expect(
			JSON.stringify(await t.whatsappConnection.status(ORG_A)),
		).not.toContain(stored?.webhookTokenHash ?? "never");
	});

	it("restarting rotates the secret and keeps the first creation time", async () => {
		const t = createTestCommunication();
		const first = await t.whatsappConnection.startConnect(ORG_A, {
			mode: "normal",
		});
		t.clock.advance(60_000);
		const second = await t.whatsappConnection.startConnect(ORG_A, {
			mode: "coexistence",
		});
		expect(second.webhookUrl).not.toBe(first.webhookUrl);
		const stored = await t.uow.repos.whatsappConnections.find(ORG_A);
		expect(stored).toMatchObject({ mode: "coexistence", status: "pending" });
		expect(stored?.createdAt.getTime()).toBe(t.clock.now().getTime() - 60_000);
	});

	it("allows reconnecting after a disconnection", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t, ORG_A, {
			status: "disconnected",
			connectionId: null,
		});
		await t.whatsappConnection.startConnect(ORG_A, { mode: "normal" });
		expect((await t.whatsappConnection.status(ORG_A)).status).toBe("pending");
	});

	it("409 while a number is already connected", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		await expect(
			t.whatsappConnection.startConnect(ORG_A, { mode: "normal" }),
		).rejects.toMatchObject({
			code: "conflict",
			message: "O WhatsApp já está conectado.",
		});
	});

	it("validates the mode", async () => {
		const t = createTestCommunication();
		await expect(
			t.whatsappConnection.startConnect(ORG_A, { mode: "other" }),
		).rejects.toMatchObject({ code: "invalid_input" });
		expect(t.uow.state.whatsappConnections.size).toBe(0);
	});

	it("503 when D-API is not configured, writing nothing", async () => {
		const t = createTestCommunication();
		for (const whatsapp of [
			{ publishableKey: null, webhookBaseUrl: WHATSAPP_WEBHOOK_BASE_URL },
			{ publishableKey: WHATSAPP_PUBLISHABLE_KEY, webhookBaseUrl: null },
		]) {
			const module = createCommunicationModule({
				uow: t.uow,
				clock: t.clock,
				events: t.events,
				contacts: t.contacts,
				stores: t.stores,
				channel: t.channel,
				gateway: t.gateway,
				whatsapp,
				model: t.model,
			});
			await expect(
				module.whatsappConnection.startConnect(ORG_A, { mode: "normal" }),
			).rejects.toMatchObject({
				code: "whatsapp_not_configured",
				status: 503,
				message: NOT_CONFIGURED,
			});
		}
		expect(t.uow.state.whatsappConnections.size).toBe(0);
	});

	it("tolerates a trailing slash in the public base URL", async () => {
		const t = createTestCommunication();
		const module = createCommunicationModule({
			uow: t.uow,
			clock: t.clock,
			events: t.events,
			contacts: t.contacts,
			stores: t.stores,
			channel: t.channel,
			gateway: t.gateway,
			whatsapp: {
				publishableKey: WHATSAPP_PUBLISHABLE_KEY,
				webhookBaseUrl: `${WHATSAPP_WEBHOOK_BASE_URL}//`,
			},
			model: t.model,
		});
		const { webhookUrl } = await module.whatsappConnection.startConnect(ORG_A, {
			mode: "normal",
		});
		expect(webhookUrl).toStartWith(
			`${WHATSAPP_WEBHOOK_BASE_URL}/v1/webhooks/dapi/`,
		);
	});
});

describe("WhatsappConnectionService.disconnect", () => {
	it("removes the number on D-API and forgets the connection", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		const view = await t.whatsappConnection.disconnect(ORG_A);
		expect(t.gateway.disconnected).toEqual(["conn-1"]);
		expect(view).toMatchObject({
			status: "disconnected",
			phoneNumber: null,
			configured: true,
		});
		expect(await t.uow.repos.whatsappConnections.find(ORG_A)).toMatchObject({
			status: "disconnected",
			connectionId: null,
			phoneNumber: null,
		});
		expect(t.events.events).toEqual([
			{ type: "whatsapp.disconnected", organizationId: ORG_A, payload: {} },
		]);
	});

	it("cancels a pending onboarding without calling D-API", async () => {
		const t = createTestCommunication();
		await t.whatsappConnection.startConnect(ORG_A, { mode: "normal" });
		await t.whatsappConnection.disconnect(ORG_A);
		expect(t.gateway.disconnected).toEqual([]);
		expect((await t.whatsappConnection.status(ORG_A)).status).toBe(
			"disconnected",
		);
	});

	it("404 without a connection", async () => {
		const t = createTestCommunication();
		await expect(t.whatsappConnection.disconnect(ORG_A)).rejects.toMatchObject({
			code: "not_found",
		});
	});

	it("keeps the connection when D-API fails", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		t.gateway.failWith = new Error("down");
		await expect(t.whatsappConnection.disconnect(ORG_A)).rejects.toThrow(
			"down",
		);
		expect((await t.whatsappConnection.status(ORG_A)).status).toBe("connected");
		expect(t.events.events).toEqual([]);
	});
});
