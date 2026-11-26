import { DomainError, parse } from "@offer-hub/kernel";
import { z } from "zod";
import type { ContactList } from "../lists/contact-list";
import { contactListNameSchema } from "../lists/contact-list.schemas";
import {
	assertContactsAvailable,
	assertListNameFree,
} from "../lists/contact-list.service";
import type {
	Clock,
	ContactFilter,
	ContactSort,
	CrmRepositories,
	EventPublisher,
	Page,
	PageResult,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import {
	type Contact,
	type ContactPatch,
	type ContactStatus,
	isNewContact,
	newContactsSince,
} from "./contact";
import {
	CONTACT_MESSAGES,
	contactBulkInputSchema,
	contactInputSchema,
	contactPatchSchema,
	contactStatusInputSchema,
} from "./contact.schemas";

export type ContactServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
};

export type ContactsSummary = {
	total: number;
	new72h: number;
	active: number;
	consent: number;
	inactive: number;
	tabs: { all: number; new: number; active: number; inactive: number };
};

export type ContactExportRow = Contact & { storeName: string | null };

export type BulkResult = {
	action: "inactivate" | "delete" | "add_to_list";
	affected: number;
	listId: string | null;
};

const PATCH_FIELDS = [
	"name",
	"whatsapp",
	"consent",
	"status",
	"tags",
	"notes",
] as const;

const same = (a: unknown, b: unknown) =>
	JSON.stringify(a) === JSON.stringify(b);

export const whatsappTaken = () =>
	DomainError.conflict(CONTACT_MESSAGES.whatsappTaken, {
		field: "whatsapp",
		fix: "Edite o contato existente desta loja em vez de cadastrar outro.",
	});

export class ContactService {
	constructor(private readonly deps: ContactServiceDeps) {}

	/** Manual registration from the panel (source `manual`). */
	async create(organizationId: string, raw: unknown): Promise<Contact> {
		const input = parse(contactInputSchema, raw);
		await this.assertActiveStore(organizationId, input.storeId);
		const now = this.deps.clock.now();
		const contact = await this.deps.uow.run(async (repos) => {
			await this.assertWhatsappFree(
				repos,
				organizationId,
				input.storeId,
				input.whatsapp,
			);
			return repos.contacts.insert({
				organizationId,
				storeId: input.storeId,
				name: input.name,
				whatsapp: input.whatsapp,
				consent: input.consent,
				consentAt: input.consent ? now : null,
				source: "manual",
				status: input.status,
				tags: input.tags,
				notes: input.notes,
				lastMessageAt: null,
				deletedAt: null,
				createdAt: now,
				updatedAt: now,
			});
		});
		await this.deps.events.publish("contact.registered", organizationId, {
			contactId: contact.id,
			storeId: contact.storeId,
			source: contact.source,
		});
		return contact;
	}

	async get(organizationId: string, id: string): Promise<Contact> {
		const contact = await this.deps.uow.repos.contacts.findById(
			organizationId,
			id,
		);
		if (!contact) throw DomainError.notFound("contact", id);
		return contact;
	}

	async update(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<Contact> {
		const input = parse(contactPatchSchema, raw);
		const current = await this.get(organizationId, id);
		const fields = PATCH_FIELDS.filter(
			(field) =>
				input[field] !== undefined && !same(input[field], current[field]),
		);
		if (fields.length === 0) return current;

		const now = this.deps.clock.now();
		const patch: ContactPatch = { updatedAt: now };
		for (const field of fields) Object.assign(patch, { [field]: input[field] });
		if (patch.consent !== undefined)
			patch.consentAt = patch.consent ? now : null;

		const contact = await this.deps.uow.run(async (repos) => {
			if (patch.whatsapp)
				await this.assertWhatsappFree(
					repos,
					organizationId,
					current.storeId,
					patch.whatsapp,
					id,
				);
			return repos.contacts.update(organizationId, id, patch);
		});
		await this.deps.events.publish("contact.updated", organizationId, {
			contactId: id,
			fields: [...fields],
		});
		if (patch.status)
			await this.publishStatusChanged(
				organizationId,
				id,
				current.status,
				patch.status,
			);
		return contact;
	}

	async changeStatus(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<Contact> {
		const { status } = parse(contactStatusInputSchema, raw);
		const current = await this.get(organizationId, id);
		if (current.status === status)
			throw DomainError.invalidTransition("contact", current.status, status);
		const contact = await this.deps.uow.run((repos) =>
			repos.contacts.update(organizationId, id, {
				status,
				updatedAt: this.deps.clock.now(),
			}),
		);
		await this.publishStatusChanged(organizationId, id, current.status, status);
		return contact;
	}

	/** Soft delete: the contact disappears from every list and count. */
	async delete(organizationId: string, id: string): Promise<void> {
		await this.get(organizationId, id);
		const now = this.deps.clock.now();
		await this.deps.uow.run((repos) =>
			repos.contacts.update(organizationId, id, {
				deletedAt: now,
				status: "inactive",
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("contact.deleted", organizationId, {
			contactId: id,
		});
	}

	list(
		organizationId: string,
		filter: Omit<ContactFilter, "newSince">,
		sort: ContactSort,
		page: Page,
	): Promise<PageResult<Contact>> {
		return this.deps.uow.repos.contacts.list(
			organizationId,
			{ ...filter, newSince: newContactsSince(this.deps.clock.now()) },
			sort,
			page,
		);
	}

	/** Whether the contact is in the "Novos" window now (clock time). */
	isNew(contact: Pick<Contact, "createdAt">): boolean {
		return isNewContact(contact, this.deps.clock.now());
	}

	/** Every contact of the filter, page by page, with its store name (CSV export). */
	async *exportRows(
		organizationId: string,
		filter: Omit<ContactFilter, "newSince">,
		sort: ContactSort,
	): AsyncGenerator<ContactExportRow> {
		const storeNames = new Map<string, string | null>();
		let cursor: string | undefined;
		do {
			const page = await this.list(organizationId, filter, sort, {
				limit: 500,
				cursor,
			});
			for (const contact of page.items) {
				if (!storeNames.has(contact.storeId)) {
					const store = await this.deps.stores.findStore(
						organizationId,
						contact.storeId,
					);
					storeNames.set(contact.storeId, store?.name ?? null);
				}
				yield {
					...contact,
					storeName: storeNames.get(contact.storeId) ?? null,
				};
			}
			cursor = page.nextCursor ?? undefined;
		} while (cursor);
	}

	async summary(
		organizationId: string,
		query: { storeIds?: string[] } = {},
	): Promise<ContactsSummary> {
		const counts = await this.deps.uow.repos.contacts.counts(organizationId, {
			storeIds: query.storeIds,
			newSince: newContactsSince(this.deps.clock.now()),
		});
		return {
			total: counts.total,
			new72h: counts.new72h,
			active: counts.active,
			consent: counts.consent,
			inactive: counts.inactive,
			tabs: {
				all: counts.total,
				new: counts.new72h,
				active: counts.activeNotNew,
				inactive: counts.inactive,
			},
		};
	}

	/** Lists (not archived) the contact belongs to. */
	async listsOf(
		organizationId: string,
		id: string,
	): Promise<Pick<ContactList, "id" | "name">[]> {
		await this.get(organizationId, id);
		return this.deps.uow.repos.lists.listsOfContact(organizationId, id);
	}

	/** Ações em massa: inativar, excluir ou inserir em lista (existente ou nova). */
	async bulk(organizationId: string, raw: unknown): Promise<BulkResult> {
		const input = parse(contactBulkInputSchema, raw);
		const now = this.deps.clock.now();
		const events: (() => Promise<void> | void)[] = [];
		const publish = this.deps.events;

		const result = await this.deps.uow.run(
			async (repos): Promise<BulkResult> => {
				const contacts = await assertContactsAvailable(
					repos,
					organizationId,
					input.contactIds,
				);
				if (input.action === "inactivate") {
					const active = contacts.filter((c) => c.status === "active");
					const affected = await repos.contacts.updateMany(
						organizationId,
						active.map((c) => c.id),
						{ status: "inactive", updatedAt: now },
					);
					for (const contact of active)
						events.push(() =>
							publish.publish("contact.status_changed", organizationId, {
								contactId: contact.id,
								from: "active",
								to: "inactive",
							}),
						);
					return { action: input.action, affected, listId: null };
				}
				if (input.action === "delete") {
					const affected = await repos.contacts.updateMany(
						organizationId,
						input.contactIds,
						{ deletedAt: now, status: "inactive", updatedAt: now },
					);
					for (const contactId of input.contactIds)
						events.push(() =>
							publish.publish("contact.deleted", organizationId, { contactId }),
						);
					return { action: input.action, affected, listId: null };
				}
				const listId = await this.targetList(
					repos,
					organizationId,
					input,
					now,
					events,
				);
				const added = await repos.lists.addMembers(
					organizationId,
					listId,
					input.contactIds,
					now,
				);
				events.push(() =>
					publish.publish("contact_list.members_added", organizationId, {
						listId,
						added,
					}),
				);
				return { action: input.action, affected: added, listId };
			},
		);
		for (const event of events) await event();
		return result;
	}

	private async targetList(
		repos: CrmRepositories,
		organizationId: string,
		input: { listId?: string; newListName?: string },
		now: Date,
		events: (() => Promise<void> | void)[],
	): Promise<string> {
		if (input.listId) {
			const list = await repos.lists.findById(organizationId, input.listId);
			if (!list) throw DomainError.notFound("contact_list", input.listId);
			return list.id;
		}
		const name = parse(
			z.object({ newListName: contactListNameSchema }),
			input,
		).newListName;
		await assertListNameFree(repos.lists, organizationId, name, "newListName");
		const list = await repos.lists.insert({
			organizationId,
			name,
			description: null,
			archivedAt: null,
			createdAt: now,
			updatedAt: now,
		});
		events.push(() =>
			this.deps.events.publish("contact_list.created", organizationId, {
				listId: list.id,
				members: 0,
			}),
		);
		return list.id;
	}

	private async publishStatusChanged(
		organizationId: string,
		contactId: string,
		from: ContactStatus,
		to: ContactStatus,
	) {
		await this.deps.events.publish("contact.status_changed", organizationId, {
			contactId,
			from,
			to,
		});
	}

	async assertActiveStore(organizationId: string, storeId: string) {
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (store?.status !== "active") {
			throw DomainError.invalidInput([
				{ path: "storeId", message: CONTACT_MESSAGES.store, code: "inactive" },
			]);
		}
		return store;
	}

	private async assertWhatsappFree(
		repos: CrmRepositories,
		organizationId: string,
		storeId: string,
		whatsapp: string,
		exceptId?: string,
	) {
		const taken = await repos.contacts.findByWhatsapp(
			organizationId,
			storeId,
			whatsapp,
		);
		if (taken && taken.id !== exceptId) throw whatsappTaken();
	}
}
