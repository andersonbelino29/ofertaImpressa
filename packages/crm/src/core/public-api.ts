import { DomainError, parse } from "@offer-hub/kernel";
import { z } from "zod";
import type { ContactSource } from "./contacts/contact";
import { contactNameSchema, whatsappSchema } from "./contacts/contact.schemas";
import type { Clock, EventPublisher, UnitOfWork } from "./ports";

export type RegisterFromKioskInput = {
	storeId: string;
	name: string;
	/** 11 digits (the kiosk already validated). */
	whatsapp: string;
	consent: true;
	source: "kiosk" | "simulation";
};

export type AudienceMember = {
	contactId: string;
	storeId: string;
	name: string;
	whatsapp: string;
};

export type NewContactFact = {
	id: string;
	storeId: string;
	source: ContactSource;
	createdAt: Date;
};

/** What crm offers the other areas (kiosks, communication, analytics, store-network). */
export interface ContactDirectory {
	/** Existing non-deleted contact of the same store → `created: false`. */
	registerFromKiosk(
		organizationId: string,
		input: RegisterFromKioskInput,
	): Promise<{ contactId: string; created: boolean }>;
	/** Active, with consent, not deleted. `storeId` null = all stores. */
	audience(
		organizationId: string,
		query: { storeId?: string | null; listId?: string | null },
	): Promise<AudienceMember[]>;
	findContacts(
		organizationId: string,
		ids: string[],
	): Promise<AudienceMember[]>;
	touchLastMessage(
		organizationId: string,
		contactIds: string[],
		at: Date,
	): Promise<void>;
	/** The contact with this national number (DDD + 9 digits) in any store. */
	findByWhatsapp(
		organizationId: string,
		whatsapp: string,
	): Promise<AudienceMember | null>;
	/** Not deleted, created in [from, to]. */
	newContacts(
		organizationId: string,
		query: { storeIds?: string[]; from: Date; to: Date },
	): Promise<NewContactFact[]>;
	/** Not deleted, created up to `until`. */
	baseCount(
		organizationId: string,
		query: { storeIds?: string[]; until: Date },
	): Promise<number>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
}

const registerSchema = z.object({
	storeId: z.uuid(),
	name: contactNameSchema,
	whatsapp: whatsappSchema,
	consent: z.literal(true),
	source: z.enum(["kiosk", "simulation"]),
});

const toMember = (contact: {
	id: string;
	storeId: string;
	name: string;
	whatsapp: string;
}): AudienceMember => ({
	contactId: contact.id,
	storeId: contact.storeId,
	name: contact.name,
	whatsapp: contact.whatsapp,
});

const isConflict = (error: unknown) =>
	error instanceof DomainError && error.code === "conflict";

export function createContactDirectory(deps: {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
}): ContactDirectory {
	const contacts = deps.uow.repos.contacts;
	return {
		async registerFromKiosk(organizationId, raw) {
			const input = parse(registerSchema, raw);
			const existing = await contacts.findByWhatsapp(
				organizationId,
				input.storeId,
				input.whatsapp,
			);
			if (existing) return { contactId: existing.id, created: false };
			const now = deps.clock.now();
			let contactId: string;
			try {
				contactId = await deps.uow.run(
					async (repos) =>
						(
							await repos.contacts.insert({
								organizationId,
								storeId: input.storeId,
								name: input.name,
								whatsapp: input.whatsapp,
								consent: true,
								consentAt: now,
								source: input.source,
								status: "active",
								tags: [],
								notes: null,
								lastMessageAt: null,
								deletedAt: null,
								createdAt: now,
								updatedAt: now,
							})
						).id,
				);
			} catch (error) {
				// Two taps at the same time: the other one registered first.
				const winner = isConflict(error)
					? await contacts.findByWhatsapp(
							organizationId,
							input.storeId,
							input.whatsapp,
						)
					: null;
				if (!winner) throw error;
				return { contactId: winner.id, created: false };
			}
			await deps.events.publish("contact.registered", organizationId, {
				contactId,
				storeId: input.storeId,
				source: input.source,
			});
			return { contactId, created: true };
		},

		async audience(organizationId, query) {
			return (await contacts.audience(organizationId, query)).map(toMember);
		},

		async findContacts(organizationId, ids) {
			if (ids.length === 0) return [];
			return (await contacts.findManyByIds(organizationId, ids)).map(toMember);
		},

		async findByWhatsapp(organizationId, whatsapp) {
			const contact = await contacts.findAnyByWhatsapp(
				organizationId,
				whatsapp,
			);
			return contact ? toMember(contact) : null;
		},

		async touchLastMessage(organizationId, contactIds, at) {
			if (contactIds.length === 0) return;
			await contacts.updateMany(organizationId, contactIds, {
				lastMessageAt: at,
			});
		},

		newContacts: (organizationId, query) =>
			contacts.createdBetween(organizationId, query),

		baseCount: (organizationId, query) =>
			contacts.countCreatedUntil(organizationId, query),

		countByStore: (organizationId, storeId) =>
			contacts.countByStore(organizationId, storeId),
	};
}
