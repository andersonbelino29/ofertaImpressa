import { createHash, randomBytes } from "node:crypto";

/**
 * `normal`: a number onboarded to the official API only. `coexistence`: the
 * number keeps the WhatsApp Business app and the API at the same time (the
 * customer scans a QR in the app; history syncs in the background).
 */
export const WHATSAPP_MODES = ["normal", "coexistence"] as const;
export type WhatsappMode = (typeof WHATSAPP_MODES)[number];

export const WHATSAPP_CONNECTION_STATUSES = [
	"pending",
	"connected",
	"disconnected",
	"error",
] as const;
export type WhatsappConnectionStatus =
	(typeof WHATSAPP_CONNECTION_STATUSES)[number];

/**
 * The organization's WhatsApp number connected through D-API (one per
 * organization). `webhookTokenHash` is the SHA-256 of the secret in the
 * webhook URL; the Meta access token D-API hands over is never kept.
 */
export type WhatsappConnection = {
	organizationId: string;
	mode: WhatsappMode;
	status: WhatsappConnectionStatus;
	/** D-API connection id: the `sessionId` of every send. Null until connected. */
	connectionId: string | null;
	phoneNumber: string | null;
	webhookTokenHash: string;
	connectedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

/** What the screens see (never the token hash). */
export type WhatsappConnectionView = {
	/** D-API credentials are set on the server. */
	configured: boolean;
	status: "not_connected" | WhatsappConnectionStatus;
	mode: WhatsappMode | null;
	phoneNumber: string | null;
	connectedAt: Date | null;
};

/** Secret of the webhook URL: 192 random bits, URL-safe. */
export function generateWebhookToken(): string {
	return randomBytes(24).toString("base64url");
}

export function hashWebhookToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

/** The webhook's `sessionId` of an official connection is `cloud-<connectionId>`. */
export function matchesSession(
	connection: Pick<WhatsappConnection, "connectionId">,
	sessionId: string,
): boolean {
	const id = connection.connectionId;
	return id !== null && (sessionId === id || sessionId === `cloud-${id}`);
}

export function connectionView(
	connection: WhatsappConnection | null,
	configured: boolean,
): WhatsappConnectionView {
	return {
		configured,
		status: connection?.status ?? "not_connected",
		mode: connection?.mode ?? null,
		phoneNumber: connection?.phoneNumber ?? null,
		connectedAt: connection?.connectedAt ?? null,
	};
}

/** Messages leave through WhatsApp only while the connection is `connected`. */
export function isActive(
	connection: WhatsappConnection | null,
): connection is WhatsappConnection & { connectionId: string } {
	return connection?.status === "connected" && connection.connectionId !== null;
}
