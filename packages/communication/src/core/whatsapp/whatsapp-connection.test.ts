import { describe, expect, it } from "bun:test";
import {
	connectionView,
	generateWebhookToken,
	hashWebhookToken,
	isActive,
	matchesSession,
	type WhatsappConnection,
} from "./whatsapp-connection";

const at = new Date("2026-11-10T12:00:00.000Z");
const connection = (
	overrides: Partial<WhatsappConnection> = {},
): WhatsappConnection => ({
	organizationId: "org",
	mode: "coexistence",
	status: "connected",
	connectionId: "abc",
	phoneNumber: "+5511999990000",
	webhookTokenHash: "hash",
	connectedAt: at,
	createdAt: at,
	updatedAt: at,
	...overrides,
});

describe("webhook token", () => {
	it("is long, URL-safe and different every time", () => {
		const a = generateWebhookToken();
		expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/);
		expect(generateWebhookToken()).not.toBe(a);
	});

	it("is stored only as a stable sha-256 hash", () => {
		expect(hashWebhookToken("x")).toBe(hashWebhookToken("x"));
		expect(hashWebhookToken("x")).toMatch(/^[0-9a-f]{64}$/);
		expect(hashWebhookToken("x")).not.toBe(hashWebhookToken("y"));
	});
});

describe("matchesSession", () => {
	it("accepts the connection id, plain or with the cloud- prefix", () => {
		expect(matchesSession(connection(), "abc")).toBe(true);
		expect(matchesSession(connection(), "cloud-abc")).toBe(true);
	});

	it("refuses another session and a connection that has no id yet", () => {
		expect(matchesSession(connection(), "cloud-other")).toBe(false);
		expect(matchesSession(connection({ connectionId: null }), "abc")).toBe(
			false,
		);
	});
});

describe("isActive", () => {
	it("needs a connected status and a connection id", () => {
		expect(isActive(connection())).toBe(true);
		expect(isActive(null)).toBe(false);
		expect(isActive(connection({ status: "pending" }))).toBe(false);
		expect(isActive(connection({ connectionId: null }))).toBe(false);
	});
});

describe("connectionView", () => {
	it("shows what the screens need and never the token hash", () => {
		expect(connectionView(connection(), true)).toEqual({
			configured: true,
			status: "connected",
			mode: "coexistence",
			phoneNumber: "+5511999990000",
			connectedAt: at,
		});
	});

	it("is `not_connected` without a connection", () => {
		expect(connectionView(null, false)).toEqual({
			configured: false,
			status: "not_connected",
			mode: null,
			phoneNumber: null,
			connectedAt: null,
		});
	});
});
