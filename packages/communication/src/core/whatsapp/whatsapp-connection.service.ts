import { DomainError, parse } from "@offer-hub/kernel";
import type {
	Clock,
	EventPublisher,
	UnitOfWork,
	WhatsappGateway,
} from "../ports";
import {
	connectionView,
	generateWebhookToken,
	hashWebhookToken,
	isActive,
	type WhatsappConnectionView,
	type WhatsappMode,
} from "./whatsapp-connection";
import { whatsappConnectInputSchema } from "./whatsapp-template.schemas";

export type WhatsappSettings = {
	/** D-API publishable key (`pk_live_…`): public, only starts the onboarding. */
	publishableKey: string | null;
	/** Public HTTPS base of this API, where D-API posts the webhooks. */
	webhookBaseUrl: string | null;
};

export type WhatsappConnectionServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	gateway: WhatsappGateway;
	settings: WhatsappSettings;
};

/** What the browser needs to open D-API's connect popup. */
export type ConnectSession = {
	publishableKey: string;
	mode: WhatsappMode;
	/** Secret URL D-API posts this connection's events to. */
	webhookUrl: string;
	/** Echoed back in the `session.created` webhook. */
	metadata: { organizationId: string };
};

export const WEBHOOK_PATH = "/v1/webhooks/dapi";
export const NOT_CONFIGURED =
	"O WhatsApp ainda não está habilitado neste ambiente.";

/** The organization's WhatsApp number: connect, status, disconnect. */
export class WhatsappConnectionService {
	constructor(private readonly deps: WhatsappConnectionServiceDeps) {}

	private get configured(): boolean {
		const { publishableKey, webhookBaseUrl } = this.deps.settings;
		return Boolean(publishableKey && webhookBaseUrl);
	}

	async status(organizationId: string): Promise<WhatsappConnectionView> {
		const connection =
			await this.deps.uow.repos.whatsappConnections.find(organizationId);
		return connectionView(connection, this.configured);
	}

	/**
	 * Starts (or restarts) the onboarding: stores a `pending` connection with a
	 * new webhook secret. The connection becomes `connected` when D-API posts
	 * `session.created` to that URL.
	 */
	async startConnect(
		organizationId: string,
		raw: unknown,
	): Promise<ConnectSession> {
		const { mode } = parse(whatsappConnectInputSchema, raw);
		const { publishableKey, webhookBaseUrl } = this.deps.settings;
		if (!publishableKey || !webhookBaseUrl)
			throw new DomainError("whatsapp_not_configured", NOT_CONFIGURED, {
				status: 503,
				fix: "Peça ao suporte para configurar as credenciais da D-API.",
			});
		const existing =
			await this.deps.uow.repos.whatsappConnections.find(organizationId);
		if (isActive(existing))
			throw DomainError.conflict("O WhatsApp já está conectado.", {
				reason: "already_connected",
				fix: "Desconecte o número atual antes de conectar outro.",
			});
		const token = generateWebhookToken();
		const now = this.deps.clock.now();
		await this.deps.uow.run((repos) =>
			repos.whatsappConnections.save({
				organizationId,
				mode,
				status: "pending",
				connectionId: null,
				phoneNumber: null,
				webhookTokenHash: hashWebhookToken(token),
				connectedAt: null,
				createdAt: existing?.createdAt ?? now,
				updatedAt: now,
			}),
		);
		return {
			publishableKey,
			mode,
			webhookUrl: `${webhookBaseUrl.replace(/\/+$/, "")}${WEBHOOK_PATH}/${token}`,
			metadata: { organizationId },
		};
	}

	/** Removes the number on D-API and forgets the connection (history stays). */
	async disconnect(organizationId: string): Promise<WhatsappConnectionView> {
		const existing =
			await this.deps.uow.repos.whatsappConnections.find(organizationId);
		if (!existing)
			throw DomainError.notFound(
				"whatsapp_connection",
				organizationId,
				"Nenhum WhatsApp conectado.",
			);
		if (existing.connectionId)
			await this.deps.gateway.disconnect(existing.connectionId);
		const now = this.deps.clock.now();
		const saved = await this.deps.uow.run((repos) =>
			repos.whatsappConnections.save({
				...existing,
				status: "disconnected",
				connectionId: null,
				phoneNumber: null,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("whatsapp.disconnected", organizationId, {});
		return connectionView(saved, this.configured);
	}
}
