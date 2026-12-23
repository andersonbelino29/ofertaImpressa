import { describe, expect, it } from "bun:test";
import type { WhatsappConnection } from "../core/whatsapp/whatsapp-connection";
import { FakeMessageChannel, FakeWhatsappGateway } from "../testing/in-memory";
import { createWhatsappMessageChannel } from "./whatsapp-channel";

const at = new Date("2026-11-01T12:00:00.000Z");
const connection = (
	overrides: Partial<WhatsappConnection> = {},
): WhatsappConnection => ({
	organizationId: "org",
	mode: "normal",
	status: "connected",
	connectionId: "conn-1",
	phoneNumber: "+5511999999999",
	webhookTokenHash: "h",
	connectedAt: at,
	createdAt: at,
	updatedAt: at,
	...overrides,
});

function setup(current: WhatsappConnection | null) {
	const gateway = new FakeWhatsappGateway();
	const fallback = new FakeMessageChannel();
	const channel = createWhatsappMessageChannel({
		connections: { find: async () => current },
		gateway,
		fallback,
	});
	return { channel, gateway, fallback };
}

const text = { contactId: "a", whatsapp: "11987654321", body: "Oi" };

describe("whatsapp message channel", () => {
	it("is named after its provider", () => {
		expect(setup(null).channel.name).toBe("whatsapp");
	});

	it("falls back to the simulator without a connected number", async () => {
		for (const current of [
			null,
			connection({ status: "pending", connectionId: null }),
		]) {
			const { channel, gateway, fallback } = setup(current);
			const results = await channel.deliver("org", [text]);
			expect(results).toEqual([{ status: "sent", externalId: "fake-1" }]);
			expect(fallback.sentBodies()).toEqual(["Oi"]);
			expect(gateway.texts).toEqual([]);
		}
	});

	it("sends text with the country code through the connection", async () => {
		const { channel, gateway } = setup(connection());
		expect(await channel.deliver("org", [text])).toEqual([
			{ status: "sent", externalId: "wamid-1" },
		]);
		expect(gateway.texts).toEqual([
			{ connectionId: "conn-1", to: "5511987654321", text: "Oi" },
		]);
	});

	it("sends a template when the message carries one", async () => {
		const { channel, gateway } = setup(connection());
		await channel.deliver("org", [
			{
				...text,
				template: { name: "oferta", language: "pt_BR", variables: ["Ana"] },
			},
		]);
		expect(gateway.templatesSent).toEqual([
			{
				connectionId: "conn-1",
				to: "5511987654321",
				name: "oferta",
				language: "pt_BR",
				variables: ["Ana"],
			},
		]);
		expect(gateway.texts).toEqual([]);
	});

	it("marks only the failing message as failed", async () => {
		const { channel, gateway } = setup(connection());
		const original = gateway.sendText.bind(gateway);
		let calls = 0;
		gateway.sendText = async (input) => {
			if (++calls === 1) throw new Error("boom");
			return original(input);
		};
		expect(
			await channel.deliver("org", [text, { ...text, contactId: "b" }]),
		).toEqual([
			{ status: "failed", externalId: null },
			{ status: "sent", externalId: "wamid-1" },
		]);
	});
});
