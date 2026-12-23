import { DomainError, parse } from "@offer-hub/kernel";
import type {
	AudienceMember,
	Clock,
	ContactDirectory,
	EventPublisher,
	MessageChannel,
	OutgoingMessage,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import { isActive } from "../whatsapp/whatsapp-connection";
import {
	isSendable,
	renderTemplate,
	templateVariableValues,
	type WhatsappTemplate,
} from "../whatsapp/whatsapp-template";
import type { Message } from "./message";
import { manualMessageInputSchema } from "./message.schemas";
import { isWithinSession } from "./session-window";

/** Most recent messages a conversation shows. */
export const CONVERSATION_LIMIT = 200;

const STORE_FALLBACK_NAME = "nossa loja";

export type ConversationServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	contacts: ContactDirectory;
	stores: StoreLookup;
	channel: MessageChannel;
};

/** Messages of one contact; manual messages leave through the channel. */
export class ConversationService {
	constructor(private readonly deps: ConversationServiceDeps) {}

	/** Oldest first, the last `CONVERSATION_LIMIT` messages. */
	async messages(
		organizationId: string,
		contactId: string,
	): Promise<Message[]> {
		await this.contact(organizationId, contactId);
		return this.deps.uow.repos.messages.listByContact(
			organizationId,
			contactId,
			CONVERSATION_LIMIT,
		);
	}

	/**
	 * Manual outbound message from the conversation panel. On WhatsApp it needs
	 * the customer to have written in the last 24h, or an approved template.
	 */
	async send(
		organizationId: string,
		contactId: string,
		raw: unknown,
	): Promise<Message> {
		const input = parse(manualMessageInputSchema, raw);
		const contact = await this.contact(organizationId, contactId);
		const now = this.deps.clock.now();
		const { repos } = this.deps.uow;
		const whatsapp = isActive(
			await repos.whatsappConnections.find(organizationId),
		);
		const template = input.templateId
			? await this.template(organizationId, input.templateId, whatsapp)
			: null;
		if (whatsapp && !template) {
			const lastInbound = await repos.messages.lastInboundAt(
				organizationId,
				contactId,
			);
			if (!isWithinSession(lastInbound, now)) throw outsideWindow();
		}
		const outgoing = await this.outgoing(organizationId, contact, {
			body: input.body ?? "",
			template,
		});
		const [result] = await this.deps.channel.deliver(organizationId, [
			outgoing,
		]);
		const status = result?.status ?? "failed";
		const message = await this.deps.uow.run((tx) =>
			tx.messages.insert({
				organizationId,
				contactId,
				storeId: contact.storeId,
				direction: "outbound",
				kind: "manual",
				campaignId: null,
				body: outgoing.body,
				status,
				aiGenerated: false,
				externalId: result?.externalId ?? null,
				createdAt: now,
			}),
		);
		if (status !== "failed")
			await this.deps.contacts.touchLastMessage(
				organizationId,
				[contactId],
				now,
			);
		await this.deps.events.publish("message.queued", organizationId, {
			messageId: message.id,
			contactId,
		});
		return message;
	}

	private async outgoing(
		organizationId: string,
		contact: AudienceMember,
		content: { body: string; template: WhatsappTemplate | null },
	): Promise<OutgoingMessage> {
		const base = { contactId: contact.contactId, whatsapp: contact.whatsapp };
		if (!content.template) return { ...base, body: content.body };
		const store = await this.deps.stores.findStore(
			organizationId,
			contact.storeId,
		);
		const recipient = {
			name: contact.name,
			storeName: store?.name ?? STORE_FALLBACK_NAME,
		};
		return {
			...base,
			body: renderTemplate(content.template, recipient),
			template: {
				name: content.template.name,
				language: content.template.language,
				variables: templateVariableValues(
					content.template.variables,
					recipient,
				),
			},
		};
	}

	private async template(
		organizationId: string,
		templateId: string,
		whatsapp: boolean,
	): Promise<WhatsappTemplate> {
		const template = await this.deps.uow.repos.whatsappTemplates.findById(
			organizationId,
			templateId,
		);
		if (!template)
			throw DomainError.invalidInput([
				{
					path: "templateId",
					message: "Modelo não encontrado.",
					code: "not_found",
				},
			]);
		if (whatsapp && !isSendable(template))
			throw DomainError.conflict("Este modelo ainda não foi aprovado.", {
				reason: "template_not_approved",
				fix: "Aguarde a aprovação da Meta ou escolha outro modelo aprovado.",
				details: { status: template.status },
			});
		return template;
	}

	private async contact(
		organizationId: string,
		contactId: string,
	): Promise<AudienceMember> {
		const [contact] = await this.deps.contacts.findContacts(organizationId, [
			contactId,
		]);
		if (!contact)
			throw DomainError.notFound(
				"contact",
				contactId,
				"Contato não encontrado.",
			);
		return contact;
	}
}

export const OUTSIDE_WINDOW =
	"Fora da janela de 24h do WhatsApp: só é possível enviar um modelo aprovado.";

function outsideWindow(): DomainError {
	return new DomainError("outside_window", OUTSIDE_WINDOW, {
		status: 409,
		fix: "O cliente não escreveu nas últimas 24h. Escolha um modelo aprovado para iniciar a conversa.",
	});
}
