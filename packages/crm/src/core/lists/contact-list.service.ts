import { DomainError, parse } from "@offer-hub/kernel";
import type { Contact } from "../contacts/contact";
import { newContactsSince } from "../contacts/contact";
import { CONTACT_MESSAGES } from "../contacts/contact.schemas";
import type {
	Clock,
	ContactFilter,
	ContactListFilter,
	ContactListRepository,
	ContactListSort,
	ContactSort,
	CrmRepositories,
	EventPublisher,
	Page,
	PageResult,
	UnitOfWork,
} from "../ports";
import type { ContactListView } from "./contact-list";
import {
	CONTACT_LIST_MESSAGES,
	contactListInputSchema,
	contactListMembersInputSchema,
	contactListPatchSchema,
} from "./contact-list.schemas";

export type ContactListServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
};

/** Every id must be a not deleted contact of the organization. */
export async function assertContactsAvailable(
	repos: CrmRepositories,
	organizationId: string,
	ids: string[],
): Promise<Contact[]> {
	if (ids.length === 0) return [];
	const found = await repos.contacts.findManyByIds(organizationId, ids);
	if (found.length !== new Set(ids).size) {
		throw DomainError.invalidInput([
			{
				path: "contactIds",
				message: CONTACT_MESSAGES.unavailable,
				code: "unavailable",
			},
		]);
	}
	return found;
}

export async function assertListNameFree(
	lists: ContactListRepository,
	organizationId: string,
	name: string,
	field = "name",
	exceptId?: string,
) {
	const taken = await lists.findByName(organizationId, name);
	if (taken && taken.id !== exceptId) {
		throw DomainError.conflict(CONTACT_LIST_MESSAGES.nameTaken, {
			field,
			fix: "Escolha outro nome ou use a lista existente.",
		});
	}
}

export class ContactListService {
	constructor(private readonly deps: ContactListServiceDeps) {}

	async create(organizationId: string, raw: unknown): Promise<ContactListView> {
		const input = parse(contactListInputSchema, raw);
		const now = this.deps.clock.now();
		const { list, members } = await this.deps.uow.run(async (repos) => {
			await assertListNameFree(repos.lists, organizationId, input.name);
			await assertContactsAvailable(repos, organizationId, input.contactIds);
			const list = await repos.lists.insert({
				organizationId,
				name: input.name,
				description: input.description,
				archivedAt: null,
				createdAt: now,
				updatedAt: now,
			});
			const members = await repos.lists.addMembers(
				organizationId,
				list.id,
				input.contactIds,
				now,
			);
			return { list, members };
		});
		await this.deps.events.publish("contact_list.created", organizationId, {
			listId: list.id,
			members,
		});
		return { ...list, memberCount: members };
	}

	async get(organizationId: string, id: string): Promise<ContactListView> {
		const list = await this.deps.uow.repos.lists.findById(organizationId, id);
		if (!list) throw DomainError.notFound("contact_list", id);
		return list;
	}

	async update(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<ContactListView> {
		const input = parse(contactListPatchSchema, raw);
		const current = await this.get(organizationId, id);
		const fields = (["name", "description"] as const).filter(
			(field) => input[field] !== undefined && input[field] !== current[field],
		);
		if (fields.length === 0) return current;
		const list = await this.deps.uow.run(async (repos) => {
			if (input.name !== undefined && fields.includes("name"))
				await assertListNameFree(
					repos.lists,
					organizationId,
					input.name,
					"name",
					id,
				);
			return repos.lists.update(organizationId, id, {
				...Object.fromEntries(fields.map((field) => [field, input[field]])),
				updatedAt: this.deps.clock.now(),
			});
		});
		await this.deps.events.publish("contact_list.updated", organizationId, {
			listId: id,
			fields: [...fields],
		});
		return { ...list, memberCount: current.memberCount };
	}

	/** Deleting a list archives it: hidden, name free again, members kept. */
	async archive(organizationId: string, id: string): Promise<void> {
		await this.get(organizationId, id);
		const now = this.deps.clock.now();
		await this.deps.uow.run((repos) =>
			repos.lists.update(organizationId, id, {
				archivedAt: now,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("contact_list.archived", organizationId, {
			listId: id,
		});
	}

	list(
		organizationId: string,
		filter: ContactListFilter,
		sort: ContactListSort,
		page: Page,
	): Promise<PageResult<ContactListView>> {
		return this.deps.uow.repos.lists.list(organizationId, filter, sort, page);
	}

	async summary(organizationId: string): Promise<{ total: number }> {
		return {
			total: await this.deps.uow.repos.lists.countActive(organizationId),
		};
	}

	async members(
		organizationId: string,
		id: string,
		filter: Pick<ContactFilter, "search" | "storeIds">,
		sort: ContactSort,
		page: Page,
	): Promise<PageResult<Contact>> {
		await this.get(organizationId, id);
		return this.deps.uow.repos.contacts.list(
			organizationId,
			{
				...filter,
				listId: id,
				newSince: newContactsSince(this.deps.clock.now()),
			},
			sort,
			page,
		);
	}

	async addMembers(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<{ added: number }> {
		const { contactIds } = parse(contactListMembersInputSchema, raw);
		await this.get(organizationId, id);
		const added = await this.deps.uow.run(async (repos) => {
			await assertContactsAvailable(repos, organizationId, contactIds);
			return repos.lists.addMembers(
				organizationId,
				id,
				contactIds,
				this.deps.clock.now(),
			);
		});
		await this.deps.events.publish(
			"contact_list.members_added",
			organizationId,
			{
				listId: id,
				added,
			},
		);
		return { added };
	}

	async removeMember(
		organizationId: string,
		id: string,
		contactId: string,
	): Promise<void> {
		await this.get(organizationId, id);
		const removed = await this.deps.uow.run((repos) =>
			repos.lists.removeMember(organizationId, id, contactId),
		);
		if (!removed) throw DomainError.notFound("contact_list_member", contactId);
		await this.deps.events.publish(
			"contact_list.member_removed",
			organizationId,
			{
				listId: id,
				contactId,
			},
		);
	}
}
