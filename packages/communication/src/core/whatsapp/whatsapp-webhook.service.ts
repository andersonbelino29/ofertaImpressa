import { DomainError, normalizeMobile, parse } from "@offer-hub/kernel";
import type { Message, MessageStatus } from "../conversations/message";
import type {
	AudienceMember,
	Clock,
	ContactDirectory,
	EventPublisher,
	UnitOfWork,
} from "../ports";
import {
	hashWebhookToken,
	matchesSession,
	type WhatsappConnection,
} from "./whatsapp-connection";
import {
	connectionStatusSchema,
	dapiEnvelopeSchema,
	messageReceiptSchema,
	messageReceivedSchema,
	sessionCreatedSchema,
} from "./whatsapp-webhook.schemas";

export type WhatsappWebhookServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	contacts: ContactDirectory;
};

/** What D-API gets back: always a 2xx for a known token, so it does not retry. */
export type WebhookResult = { handled: boolean; reason?: string };

const IGNORED = (reason: string): WebhookResult => ({ handled: false, reason });
const HANDLED: WebhookResult = { handled: true };

/** Inbound message types that carry no conversation text. */
const SILENT_TYPES = new Set(["reaction", "edited_message", "poll_update"]);

const RANK: Partial<Record<MessageStatus, number>> = {
	queued: 0,
	sent: 1,
	delivered: 2,
	read: 3,
};

const BODY_MAX = 4096;

/** Events D-API posts to `/v1/webhooks/dapi/:token`. */
export class WhatsappWebhookService {
	constructor(private readonly deps: WhatsappWebhookServiceDeps) {}

	async handle(token: string, raw: unknown): Promise<WebhookResult> {
		const connection =
			await this.deps.uow.repos.whatsappConnections.findByTokenHash(
				hashWebhookToken(token),
			);
		if (!connection)
			throw DomainError.notFound("webhook", "dapi", "Webhook não encontrado.");
		const envelope = parse(dapiEnvelopeSchema, raw);
		if (envelope.event === "session.created")
			return this.sessionCreated(connection, envelope.data);
		if (!matchesSession(connection, envelope.sessionId))
			return IGNORED("session_mismatch");
		switch (envelope.event) {
			case "connection.status":
				return this.connectionStatus(connection, envelope.data);
			case "messages.received":
				return this.messageReceived(connection, envelope.data);
			case "message.delivered":
				return this.receipt(connection, envelope.data, "delivered");
			case "message.read":
				return this.receipt(connection, envelope.data, "read");
			default:
				return IGNORED("event_not_handled");
		}
	}

	private async sessionCreated(
		connection: WhatsappConnection,
		data: Record<string, unknown>,
	): Promise<WebhookResult> {
		const created = parse(sessionCreatedSchema, data);
		const claimed = created.metadata?.organizationId;
		if (claimed !== undefined && claimed !== connection.organizationId)
			return IGNORED("organization_mismatch");
		const now = this.deps.clock.now();
		await this.deps.uow.run((repos) =>
			repos.whatsappConnections.save({
				...connection,
				status: "connected",
				connectionId: created.connectionId,
				phoneNumber: created.phoneNumber ?? connection.phoneNumber,
				connectedAt: connection.connectedAt ?? now,
				updatedAt: now,
			}),
		);
		if (connection.status !== "connected")
			await this.deps.events.publish(
				"whatsapp.connected",
				connection.organizationId,
				{ mode: connection.mode },
			);
		return HANDLED;
	}

	private async connectionStatus(
		connection: WhatsappConnection,
		data: Record<string, unknown>,
	): Promise<WebhookResult> {
		const { status } = parse(connectionStatusSchema, data);
		const next =
			status === "connected"
				? "connected"
				: status === "disconnected" || status === "logged_out"
					? "disconnected"
					: null;
		if (!next) return IGNORED("status_not_handled");
		if (next === connection.status) return HANDLED;
		const now = this.deps.clock.now();
		await this.deps.uow.run((repos) =>
			repos.whatsappConnections.save({
				...connection,
				status: next,
				connectedAt:
					next === "connected"
						? (connection.connectedAt ?? now)
						: connection.connectedAt,
				updatedAt: now,
			}),
		);
		return HANDLED;
	}

	private async messageReceived(
		connection: WhatsappConnection,
		data: Record<string, unknown>,
	): Promise<WebhookResult> {
		const received = parse(messageReceivedSchema, data);
		if (received.is_group || SILENT_TYPES.has(received.type))
			return IGNORED("not_a_conversation_message");
		const { organizationId } = connection;
		const jid = received.fromMe ? received.to?.jid : received.from?.jid;
		const whatsapp = jid ? phoneOf(jid) : null;
		if (!whatsapp) return IGNORED("unknown_number");
		const contact = await this.deps.contacts.findByWhatsapp(
			organizationId,
			whatsapp,
		);
		if (!contact) return IGNORED("unknown_contact");
		const { messages } = this.deps.uow.repos;
		if (await messages.findByExternalId(organizationId, received.id))
			return IGNORED("duplicate");
		const at = new Date(received.timestamp ?? this.deps.clock.now().getTime());
		const body = received.message.trim() || `[${received.type}]`;
		let saved: Message;
		try {
			saved = await this.deps.uow.run((repos) =>
				repos.messages.insert({
					organizationId,
					contactId: contact.contactId,
					storeId: contact.storeId,
					direction: received.fromMe ? "outbound" : "inbound",
					kind: "manual",
					campaignId: null,
					body: body.slice(0, BODY_MAX),
					status: received.fromMe ? "sent" : "received",
					aiGenerated: false,
					externalId: received.id,
					createdAt: at,
				}),
			);
		} catch (error) {
			// D-API retried while the first delivery was still being saved.
			if (await messages.findByExternalId(organizationId, received.id))
				return IGNORED("duplicate");
			throw error;
		}
		await this.afterSave(organizationId, contact, saved, at);
		return HANDLED;
	}

	private async afterSave(
		organizationId: string,
		contact: AudienceMember,
		message: Message,
		at: Date,
	) {
		await this.deps.contacts.touchLastMessage(
			organizationId,
			[contact.contactId],
			at,
		);
		await this.deps.events.publish("message.received", organizationId, {
			messageId: message.id,
			contactId: contact.contactId,
		});
	}

	/** Delivery and read receipts only move a message forward. */
	private async receipt(
		connection: WhatsappConnection,
		data: Record<string, unknown>,
		status: "delivered" | "read",
	): Promise<WebhookResult> {
		const { message_id } = parse(messageReceiptSchema, data);
		const { organizationId } = connection;
		const { messages } = this.deps.uow.repos;
		const message = await messages.findByExternalId(organizationId, message_id);
		if (!message) return IGNORED("unknown_message");
		const current = RANK[message.status];
		const target = RANK[status];
		if (current === undefined || target === undefined || target <= current)
			return IGNORED("status_not_newer");
		await this.deps.uow.run((repos) =>
			repos.messages.updateStatus(organizationId, message.id, status),
		);
		return HANDLED;
	}
}

/** `5511987654321@s.whatsapp.net` → `11987654321`; LIDs and groups → null. */
function phoneOf(jid: string): string | null {
	const [user, server] = jid.split("@");
	if (server !== "s.whatsapp.net" || !user) return null;
	return normalizeMobile(user);
}
