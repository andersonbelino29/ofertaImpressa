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
import type { MessageCampaign } from "../core/campaigns/message-campaign";
import type { Message } from "../core/conversations/message";
import type {
	AudienceMember,
	CampaignSort,
	CommunicationRepositories,
	ContactDirectory,
	DeliveryStatus,
	MessageCampaignRepository,
	MessageChannel,
	MessageRepository,
	OutgoingMessage,
	StoreLookup,
	StoreRef,
	UnitOfWork,
	WelcomeMessageRepository,
} from "../core/ports";
import type { WelcomeMessage } from "../core/welcome/welcome-message";

export type InMemoryState = {
	welcome: Map<string, WelcomeMessage>;
	campaigns: Map<string, MessageCampaign>;
	messages: Map<string, Message>;
};

export const emptyState = (): InMemoryState => ({
	welcome: new Map(),
	campaigns: new Map(),
	messages: new Map(),
});

const compare = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1);

function paginate<T extends { id: string }>(
	rows: T[],
	sort: { field: string; direction: SortDirection },
	page: Page,
	sortValueOf: (row: T) => string,
): PageResult<T> {
	const sign = sort.direction === "asc" ? 1 : -1;
	const order = (a: T, b: T) =>
		sign * (compare(sortValueOf(a), sortValueOf(b)) || compare(a.id, b.id));
	let sorted = [...rows].sort(order);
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

const welcomeKey = (organizationId: string, storeId: string) =>
	`${organizationId}:${storeId}`;

function welcomeRepository(state: InMemoryState): WelcomeMessageRepository {
	return {
		async find(organizationId, storeId) {
			return state.welcome.get(welcomeKey(organizationId, storeId)) ?? null;
		},
		async save(message) {
			state.welcome.set(welcomeKey(message.organizationId, message.storeId), {
				...message,
			});
			return { ...message };
		},
	};
}

const CAMPAIGN_SORT_VALUE: Record<
	CampaignSort["field"],
	(c: MessageCampaign) => string
> = {
	createdAt: (c) => c.createdAt.toISOString(),
	name: (c) => c.name,
};

function campaignRepository(state: InMemoryState): MessageCampaignRepository {
	const ofOrg = (organizationId: string) =>
		[...state.campaigns.values()].filter(
			(c) => c.organizationId === organizationId,
		);
	const find = (organizationId: string, id: string) => {
		const campaign = state.campaigns.get(id);
		return campaign?.organizationId === organizationId ? campaign : null;
	};
	return {
		async findById(organizationId, id) {
			const campaign = find(organizationId, id);
			return campaign ? { ...campaign } : null;
		},
		async list(organizationId, filter, sort, page) {
			const search = filter.search?.trim().toLowerCase();
			const rows = ofOrg(organizationId).filter(
				(c) =>
					(!search || c.name.toLowerCase().includes(search)) &&
					(!filter.status?.length || filter.status.includes(c.status)) &&
					(!filter.storeIds?.length ||
						(c.storeId !== null && filter.storeIds.includes(c.storeId))),
			);
			return paginate(rows, sort, page, CAMPAIGN_SORT_VALUE[sort.field]);
		},
		async counts(organizationId) {
			const counts = {
				draft: 0,
				scheduled: 0,
				sent: 0,
				canceled: 0,
				messagesSent: 0,
			};
			for (const c of ofOrg(organizationId)) {
				counts[c.status] += 1;
				if (c.status === "sent") counts.messagesSent += c.recipientsCount;
			}
			return counts;
		},
		async insert(campaign) {
			const row = { ...campaign, id: randomUUIDv7() };
			state.campaigns.set(row.id, row);
			return { ...row };
		},
		async update(organizationId, id, patch) {
			const current = find(organizationId, id);
			if (!current) throw DomainError.notFound("message_campaign", id);
			const next = { ...current, ...patch };
			state.campaigns.set(id, next);
			return { ...next };
		},
		async updateIfStatus(organizationId, id, from, patch) {
			const current = find(organizationId, id);
			if (!current || !from.includes(current.status)) return null;
			const next = { ...current, ...patch };
			state.campaigns.set(id, next);
			return { ...next };
		},
		async delete(organizationId, id) {
			if (find(organizationId, id)) state.campaigns.delete(id);
		},
		async listDue(now, limit) {
			return [...state.campaigns.values()]
				.filter(
					(c) =>
						c.status === "scheduled" &&
						c.scheduledAt !== null &&
						c.scheduledAt.getTime() <= now.getTime(),
				)
				.sort(
					(a, b) =>
						(a.scheduledAt?.getTime() ?? 0) - (b.scheduledAt?.getTime() ?? 0) ||
						compare(a.id, b.id),
				)
				.slice(0, limit)
				.map((c) => ({ ...c }));
		},
	};
}

function messageRepository(state: InMemoryState): MessageRepository {
	const add = (message: Omit<Message, "id">) => {
		const row = { ...message, id: randomUUIDv7() };
		state.messages.set(row.id, row);
		return row;
	};
	return {
		async insertMany(messages) {
			for (const message of messages) add(message);
			return messages.length;
		},
		async insert(message) {
			return { ...add(message) };
		},
		async listByContact(organizationId, contactId, limit) {
			return [...state.messages.values()]
				.filter(
					(m) =>
						m.organizationId === organizationId && m.contactId === contactId,
				)
				.sort(
					(a, b) =>
						a.createdAt.getTime() - b.createdAt.getTime() ||
						compare(a.id, b.id),
				)
				.slice(-limit)
				.map((m) => ({ ...m }));
		},
	};
}

export function createInMemoryRepositories(
	state: InMemoryState,
): CommunicationRepositories {
	return {
		welcome: welcomeRepository(state),
		campaigns: campaignRepository(state),
		messages: messageRepository(state),
	};
}

/** UoW over maps: a failing `run` restores the state it started from. */
export class InMemoryUnitOfWork implements UnitOfWork {
	readonly repos: CommunicationRepositories;

	constructor(readonly state: InMemoryState = emptyState()) {
		this.repos = createInMemoryRepositories(state);
	}

	async run<T>(
		work: (repos: CommunicationRepositories) => Promise<T>,
	): Promise<T> {
		const snapshot = structuredClone(this.state);
		try {
			return await work(this.repos);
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
}

type FakeContact = AudienceMember & {
	organizationId: string;
	active: boolean;
	consent: boolean;
	listIds: string[];
	lastMessageAt: Date | null;
};

/** crm's ContactDirectory, as communication uses it. */
export class FakeContactDirectory implements ContactDirectory {
	readonly contacts: FakeContact[] = [];
	readonly audienceQueries: {
		storeId?: string | null;
		listId?: string | null;
	}[] = [];

	add(
		organizationId: string,
		contact: Partial<FakeContact> & { storeId: string; name: string },
	): FakeContact {
		const row: FakeContact = {
			contactId: randomUUIDv7(),
			whatsapp: "11987654321",
			active: true,
			consent: true,
			listIds: [],
			lastMessageAt: null,
			...contact,
			organizationId,
		};
		this.contacts.push(row);
		return row;
	}

	async audience(
		organizationId: string,
		query: { storeId?: string | null; listId?: string | null },
	) {
		this.audienceQueries.push(query);
		return this.contacts
			.filter(
				(c) =>
					c.organizationId === organizationId &&
					c.active &&
					c.consent &&
					(!query.storeId || c.storeId === query.storeId) &&
					(!query.listId || c.listIds.includes(query.listId)),
			)
			.map(member);
	}

	async findContacts(organizationId: string, ids: string[]) {
		return this.contacts
			.filter(
				(c) => c.organizationId === organizationId && ids.includes(c.contactId),
			)
			.map(member);
	}

	async touchLastMessage(
		organizationId: string,
		contactIds: string[],
		at: Date,
	) {
		for (const c of this.contacts)
			if (
				c.organizationId === organizationId &&
				contactIds.includes(c.contactId)
			)
				c.lastMessageAt = at;
	}
}

const member = (c: FakeContact): AudienceMember => ({
	contactId: c.contactId,
	storeId: c.storeId,
	name: c.name,
	whatsapp: c.whatsapp,
});

/** store-network's directory, as communication uses it. */
export class FakeStoreLookup implements StoreLookup {
	private readonly stores = new Map<
		string,
		StoreRef & { organizationId: string }
	>();

	add(
		organizationId: string,
		name: string,
		id: string = randomUUIDv7(),
	): StoreRef {
		this.stores.set(id, { id, name, organizationId });
		return { id, name };
	}

	async findStore(organizationId: string, storeId: string) {
		const store = this.stores.get(storeId);
		return store && store.organizationId === organizationId
			? { id: store.id, name: store.name }
			: null;
	}
}

/** Records every delivery; answers `status` (default `sent`). */
export class FakeMessageChannel implements MessageChannel {
	readonly name = "fake";
	readonly deliveries: {
		organizationId: string;
		messages: OutgoingMessage[];
	}[] = [];
	status: DeliveryStatus = "sent";
	failWith: Error | null = null;

	async deliver(organizationId: string, messages: OutgoingMessage[]) {
		if (this.failWith) throw this.failWith;
		this.deliveries.push({ organizationId, messages });
		return messages.map(() => this.status);
	}

	sentBodies() {
		return this.deliveries.flatMap((d) => d.messages.map((m) => m.body));
	}
}
