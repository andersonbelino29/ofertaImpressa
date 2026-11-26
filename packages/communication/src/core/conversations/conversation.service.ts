import { DomainError, parse } from "@offer-hub/kernel";
import type {
	AudienceMember,
	Clock,
	ContactDirectory,
	EventPublisher,
	UnitOfWork,
} from "../ports";
import type { Message } from "./message";
import { manualMessageInputSchema } from "./message.schemas";

/** Most recent messages a conversation shows. */
export const CONVERSATION_LIMIT = 200;

export type ConversationServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	contacts: ContactDirectory;
};

/** Messages of one contact (simulated channel: manual messages stay `queued`). */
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

	/** Manual outbound message from the conversation panel → `queued`. */
	async send(
		organizationId: string,
		contactId: string,
		raw: unknown,
	): Promise<Message> {
		const { body } = parse(manualMessageInputSchema, raw);
		const contact = await this.contact(organizationId, contactId);
		const now = this.deps.clock.now();
		const message = await this.deps.uow.run((repos) =>
			repos.messages.insert({
				organizationId,
				contactId,
				storeId: contact.storeId,
				direction: "outbound",
				kind: "manual",
				campaignId: null,
				body,
				status: "queued",
				aiGenerated: false,
				createdAt: now,
			}),
		);
		await this.deps.contacts.touchLastMessage(organizationId, [contactId], now);
		await this.deps.events.publish("message.queued", organizationId, {
			messageId: message.id,
			contactId,
		});
		return message;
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
