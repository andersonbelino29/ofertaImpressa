import {
	DomainError,
	decodeKeyset,
	encodeKeyset,
	type Page,
	type PageResult,
	type SortDirection,
	sortKey,
} from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import type { Contact } from "../core/contacts/contact";
import { CONTACT_MESSAGES } from "../core/contacts/contact.schemas";
import type { ContactList, ContactListView } from "../core/lists/contact-list";
import { CONTACT_LIST_MESSAGES } from "../core/lists/contact-list.schemas";
import type {
	ContactFilter,
	ContactListRepository,
	ContactRepository,
	ContactSheetReader,
	CrmRepositories,
	Sheet,
	SheetFile,
	StoreLookup,
	StoreRef,
	UnitOfWork,
} from "../core/ports";

type Member = {
	listId: string;
	contactId: string;
	organizationId: string;
	addedAt: Date;
};

export type InMemoryState = {
	contacts: Map<string, Contact>;
	lists: Map<string, ContactList>;
	members: Map<string, Member>;
};

export const emptyState = (): InMemoryState => ({
	contacts: new Map(),
	lists: new Map(),
	members: new Map(),
});

const compare = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1);

function paginate<T extends { id: string }>(
	rows: T[],
	sort: { field: string; direction: SortDirection },
	page: Page,
	sortValueOf: (row: T) => string,
): PageResult<T> {
	const sign = sort.direction === "asc" ? 1 : -1;
	let sorted = [...rows].sort(
		(a, b) =>
			sign * (compare(sortValueOf(a), sortValueOf(b)) || compare(a.id, b.id)),
	);
	const key = sortKey(sort);
	if (page.cursor) {
		const after = decodeKeyset(page.cursor, key);
		sorted = sorted.filter(
			(row) =>
				sign *
					(compare(sortValueOf(row), after.value) ||
						compare(row.id, after.id)) >
				0,
		);
	}
	const items = sorted.slice(0, page.limit);
	const last = items.at(-1);
	return {
		items,
		nextCursor:
			sorted.length > page.limit && last
				? encodeKeyset({ sort: key, value: sortValueOf(last), id: last.id })
				: null,
	};
}

const clone = <T>(value: T): T => structuredClone(value);
const lower = (value: string) => value.toLowerCase();

function contactRepository(state: InMemoryState): ContactRepository {
	const alive = (organizationId: string) =>
		[...state.contacts.values()].filter(
			(c) => c.organizationId === organizationId && c.deletedAt === null,
		);
	const isMember = (
		organizationId: string,
		listId: string,
		contactId: string,
	) =>
		state.members.get(`${listId}:${contactId}`)?.organizationId ===
		organizationId;
	const byStores = (storeIds?: string[]) => (c: Contact) =>
		!storeIds?.length || storeIds.includes(c.storeId);

	const matches = (organizationId: string, filter: ContactFilter) => {
		const term = filter.search?.trim().toLowerCase();
		const digits = term?.replace(/\D/g, "") ?? "";
		const since = (filter.newSince ?? new Date(0)).getTime();
		return (c: Contact) => {
			if (!byStores(filter.storeIds)(c)) return false;
			if (
				term &&
				!lower(c.name).includes(term) &&
				!(digits.length >= 2 && c.whatsapp.includes(digits)) &&
				!c.tags.some((tag) => lower(tag).includes(term))
			)
				return false;
			const created = c.createdAt.getTime();
			if (filter.tab === "new" && created < since) return false;
			if (
				filter.tab === "active" &&
				(c.status !== "active" || created >= since)
			)
				return false;
			if (filter.tab === "inactive" && c.status !== "inactive") return false;
			if (filter.listId && !isMember(organizationId, filter.listId, c.id))
				return false;
			if (
				filter.excludeListId &&
				isMember(organizationId, filter.excludeListId, c.id)
			)
				return false;
			return true;
		};
	};

	const assertUnique = (contact: Contact) => {
		const taken = [...state.contacts.values()].some(
			(c) =>
				c.id !== contact.id &&
				c.deletedAt === null &&
				contact.deletedAt === null &&
				c.organizationId === contact.organizationId &&
				c.storeId === contact.storeId &&
				c.whatsapp === contact.whatsapp,
		);
		if (taken)
			throw DomainError.conflict(CONTACT_MESSAGES.whatsappTaken, {
				field: "whatsapp",
			});
	};

	return {
		async findById(organizationId, id) {
			const c = state.contacts.get(id);
			return c && c.organizationId === organizationId && c.deletedAt === null
				? clone(c)
				: null;
		},
		async findByWhatsapp(organizationId, storeId, whatsapp) {
			const c = alive(organizationId).find(
				(c) => c.storeId === storeId && c.whatsapp === whatsapp,
			);
			return c ? clone(c) : null;
		},
		async findAnyByWhatsapp(organizationId, whatsapp) {
			const c = alive(organizationId)
				.filter((c) => c.whatsapp === whatsapp)
				.sort(
					(a, b) =>
						a.createdAt.getTime() - b.createdAt.getTime() ||
						(a.id < b.id ? -1 : 1),
				)[0];
			return c ? clone(c) : null;
		},
		async findManyByWhatsapp(organizationId, storeId, whatsapps) {
			return alive(organizationId)
				.filter((c) => c.storeId === storeId && whatsapps.includes(c.whatsapp))
				.map(clone);
		},
		async findManyByIds(organizationId, ids) {
			return alive(organizationId)
				.filter((c) => ids.includes(c.id))
				.map(clone);
		},
		async list(organizationId, filter, sort, page) {
			const rows = alive(organizationId).filter(
				matches(organizationId, filter),
			);
			const result = paginate(rows, sort, page, (c) =>
				sort.field === "name" ? c.name : c.createdAt.toISOString(),
			);
			return { ...result, items: result.items.map(clone) };
		},
		async counts(organizationId, query) {
			const rows = alive(organizationId).filter(byStores(query.storeIds));
			const since = query.newSince.getTime();
			const isNew = (c: Contact) => c.createdAt.getTime() >= since;
			return {
				total: rows.length,
				new72h: rows.filter(isNew).length,
				active: rows.filter((c) => c.status === "active").length,
				consent: rows.filter((c) => c.consent).length,
				inactive: rows.filter((c) => c.status === "inactive").length,
				activeNotNew: rows.filter((c) => c.status === "active" && !isNew(c))
					.length,
			};
		},
		async audience(organizationId, query) {
			return alive(organizationId)
				.filter(
					(c) =>
						c.status === "active" &&
						c.consent &&
						(!query.storeId || c.storeId === query.storeId) &&
						(!query.listId || isMember(organizationId, query.listId, c.id)),
				)
				.sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id))
				.map(({ id, storeId, name, whatsapp }) => ({
					id,
					storeId,
					name,
					whatsapp,
				}));
		},
		async createdBetween(organizationId, query) {
			return alive(organizationId)
				.filter(byStores(query.storeIds))
				.filter(
					(c) =>
						c.createdAt.getTime() >= query.from.getTime() &&
						c.createdAt.getTime() <= query.to.getTime(),
				)
				.sort(
					(a, b) =>
						a.createdAt.getTime() - b.createdAt.getTime() ||
						compare(a.id, b.id),
				)
				.map(({ id, storeId, source, createdAt }) => ({
					id,
					storeId,
					source,
					createdAt: new Date(createdAt),
				}));
		},
		async countCreatedUntil(organizationId, query) {
			return alive(organizationId)
				.filter(byStores(query.storeIds))
				.filter((c) => c.createdAt.getTime() <= query.until.getTime()).length;
		},
		async countByStore(organizationId, storeId) {
			return alive(organizationId).filter((c) => c.storeId === storeId).length;
		},
		async insert(contact) {
			const created: Contact = { ...clone(contact), id: randomUUIDv7() };
			assertUnique(created);
			state.contacts.set(created.id, created);
			return clone(created);
		},
		async update(organizationId, id, patch) {
			const current = state.contacts.get(id);
			if (
				!current ||
				current.organizationId !== organizationId ||
				current.deletedAt !== null
			)
				throw DomainError.notFound("contact", id);
			const next = { ...current, ...clone(patch) };
			assertUnique(next);
			state.contacts.set(id, next);
			return clone(next);
		},
		async updateMany(organizationId, ids, patch) {
			const rows = alive(organizationId).filter((c) => ids.includes(c.id));
			for (const c of rows) state.contacts.set(c.id, { ...c, ...clone(patch) });
			return rows.length;
		},
	};
}

function contactListRepository(state: InMemoryState): ContactListRepository {
	const open = (organizationId: string) =>
		[...state.lists.values()].filter(
			(l) => l.organizationId === organizationId && l.archivedAt === null,
		);
	const view = (list: ContactList): ContactListView => ({
		...clone(list),
		memberCount: [...state.members.values()].filter(
			(m) =>
				m.listId === list.id &&
				state.contacts.get(m.contactId)?.deletedAt === null,
		).length,
	});
	const assertUnique = (list: ContactList) => {
		if (list.archivedAt !== null) return;
		const taken = open(list.organizationId).some(
			(l) => l.id !== list.id && lower(l.name) === lower(list.name),
		);
		if (taken)
			throw DomainError.conflict(CONTACT_LIST_MESSAGES.nameTaken, {
				field: "name",
			});
	};

	return {
		async findById(organizationId, id) {
			const list = open(organizationId).find((l) => l.id === id);
			return list ? view(list) : null;
		},
		async findByName(organizationId, name) {
			const list = open(organizationId).find(
				(l) => lower(l.name) === lower(name),
			);
			return list ? clone(list) : null;
		},
		async list(organizationId, filter, sort, page) {
			const term = filter.search?.trim().toLowerCase();
			const rows = open(organizationId)
				.filter((l) => !term || lower(l.name).includes(term))
				.map(view);
			return paginate(rows, sort, page, (l) =>
				sort.field === "name" ? l.name : l.createdAt.toISOString(),
			);
		},
		async countActive(organizationId) {
			return open(organizationId).length;
		},
		async listsOfContact(organizationId, contactId) {
			return open(organizationId)
				.filter((l) => state.members.has(`${l.id}:${contactId}`))
				.sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id))
				.map(({ id, name }) => ({ id, name }));
		},
		async insert(list) {
			const created: ContactList = { ...clone(list), id: randomUUIDv7() };
			assertUnique(created);
			state.lists.set(created.id, created);
			return clone(created);
		},
		async update(organizationId, id, patch) {
			const current = state.lists.get(id);
			if (
				!current ||
				current.organizationId !== organizationId ||
				current.archivedAt !== null
			)
				throw DomainError.notFound("contact_list", id);
			const next = { ...current, ...clone(patch) };
			assertUnique(next);
			state.lists.set(id, next);
			return clone(next);
		},
		async addMembers(organizationId, listId, contactIds, at) {
			let added = 0;
			for (const contactId of new Set(contactIds)) {
				const key = `${listId}:${contactId}`;
				if (state.members.has(key)) continue;
				state.members.set(key, {
					listId,
					contactId,
					organizationId,
					addedAt: new Date(at),
				});
				added++;
			}
			return added;
		},
		async removeMember(organizationId, listId, contactId) {
			const key = `${listId}:${contactId}`;
			if (state.members.get(key)?.organizationId !== organizationId)
				return false;
			return state.members.delete(key);
		},
	};
}

export function createInMemoryRepositories(
	state: InMemoryState = emptyState(),
): CrmRepositories {
	return {
		contacts: contactRepository(state),
		lists: contactListRepository(state),
	};
}

export class InMemoryUnitOfWork implements UnitOfWork {
	readonly repos: CrmRepositories;
	private readonly faults = new Set<string>();

	constructor(readonly state: InMemoryState = emptyState()) {
		this.repos = createInMemoryRepositories(state);
	}

	/** The next call of `repo.method` inside `run` throws (rollback tests). */
	failNext(method: `${keyof CrmRepositories}.${string}`) {
		this.faults.add(method);
	}

	async run<T>(work: (repos: CrmRepositories) => Promise<T>): Promise<T> {
		const snapshot = structuredClone(this.state);
		try {
			return await work(this.withFaults(this.repos));
		} catch (error) {
			for (const key of Object.keys(snapshot) as (keyof InMemoryState)[]) {
				const live = this.state[key] as Map<string, unknown>;
				live.clear();
				for (const [k, v] of snapshot[key] as Map<string, unknown>)
					live.set(k, v);
			}
			throw error;
		}
	}

	private withFaults(repos: CrmRepositories): CrmRepositories {
		if (this.faults.size === 0) return repos;
		const faults = this.faults;
		const wrap = <R extends object>(name: string, repo: R): R =>
			new Proxy(repo, {
				get(target, prop, receiver) {
					const value = Reflect.get(target, prop, receiver);
					const key = `${name}.${String(prop)}`;
					if (typeof value !== "function" || !faults.has(key)) return value;
					return async () => {
						faults.delete(key);
						throw new Error(`Injected failure in ${key}`);
					};
				},
			});
		return {
			contacts: wrap("contacts", repos.contacts),
			lists: wrap("lists", repos.lists),
		};
	}
}

/** store-network directory fake: `add` stores per organization. */
export class FakeStoreLookup implements StoreLookup {
	private readonly stores = new Map<string, StoreRef>();

	add(organizationId: string, store: StoreRef) {
		this.stores.set(`${organizationId}:${store.id}`, store);
		return store;
	}

	async findStore(organizationId: string, storeId: string) {
		return this.stores.get(`${organizationId}:${storeId}`) ?? null;
	}
}

/** Returns the sheet given to `next` (or rows built from a CSV-like matrix). */
export class FakeSheetReader implements ContactSheetReader {
	sheet: Sheet = { headers: [], rows: [] };
	readonly files: SheetFile[] = [];

	next(headers: string[], rows: (string | number)[][]) {
		this.sheet = {
			headers,
			rows: rows.map((cells) =>
				Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""])),
			),
		};
	}

	async read(file: SheetFile) {
		this.files.push(file);
		return this.sheet;
	}
}

export {
	FixedClock,
	RecordingEventPublisher,
} from "@offer-hub/kernel/testing";
