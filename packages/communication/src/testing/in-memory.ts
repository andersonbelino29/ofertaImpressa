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
	DeliveryResult,
	DeliveryStatus,
	MessageCampaignRepository,
	MessageChannel,
	MessageRepository,
	NewRemoteTemplate,
	OutgoingMessage,
	RemoteTemplate,
	StoreLookup,
	StoreRef,
	UnitOfWork,
	WelcomeMessageRepository,
	WhatsappConnectionRepository,
	WhatsappGateway,
	WhatsappTemplateRepository,
} from "../core/ports";
import type { WelcomeMessage } from "../core/welcome/welcome-message";
import type { WhatsappConnection } from "../core/whatsapp/whatsapp-connection";
import type { WhatsappTemplate } from "../core/whatsapp/whatsapp-template";

export type InMemoryState = {
	welcome: Map<string, WelcomeMessage>;
	campaigns: Map<string, MessageCampaign>;
	messages: Map<string, Message>;
	whatsappConnections: Map<string, WhatsappConnection>;
	whatsappTemplates: Map<string, WhatsappTemplate>;
};

export const emptyState = (): InMemoryState => ({
	welcome: new Map(),
	campaigns: new Map(),
	messages: new Map(),
	whatsappConnections: new Map(),
	whatsappTemplates: new Map(),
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
		// Mirrors the partial unique index on (organization, externalId).
		const duplicated =
			message.externalId !== null &&
			[...state.messages.values()].some(
				(m) =>
					m.organizationId === message.organizationId &&
					m.externalId === message.externalId,
			);
		if (duplicated) throw new Error("duplicate message externalId");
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
		async findByExternalId(organizationId, externalId) {
			const found = [...state.messages.values()].find(
				(m) =>
					m.organizationId === organizationId && m.externalId === externalId,
			);
			return found ? { ...found } : null;
		},
		async updateStatus(organizationId, id, status) {
			const current = state.messages.get(id);
			if (!current || current.organizationId !== organizationId) return null;
			const next = { ...current, status };
			state.messages.set(id, next);
			return { ...next };
		},
		async lastInboundAt(organizationId, contactId) {
			const times = [...state.messages.values()]
				.filter(
					(m) =>
						m.organizationId === organizationId &&
						m.contactId === contactId &&
						m.direction === "inbound",
				)
				.map((m) => m.createdAt.getTime());
			return times.length ? new Date(Math.max(...times)) : null;
		},
	};
}

function whatsappConnectionRepository(
	state: InMemoryState,
): WhatsappConnectionRepository {
	return {
		async find(organizationId) {
			const found = state.whatsappConnections.get(organizationId);
			return found ? { ...found } : null;
		},
		async findByTokenHash(tokenHash) {
			const found = [...state.whatsappConnections.values()].find(
				(c) => c.webhookTokenHash === tokenHash,
			);
			return found ? { ...found } : null;
		},
		async save(connection) {
			const current = state.whatsappConnections.get(connection.organizationId);
			const row = {
				...connection,
				createdAt: current?.createdAt ?? connection.createdAt,
			};
			state.whatsappConnections.set(connection.organizationId, row);
			return { ...row };
		},
	};
}

function whatsappTemplateRepository(
	state: InMemoryState,
): WhatsappTemplateRepository {
	const find = (organizationId: string, id: string) => {
		const found = state.whatsappTemplates.get(id);
		return found?.organizationId === organizationId ? found : null;
	};
	return {
		async list(organizationId) {
			return [...state.whatsappTemplates.values()]
				.filter((t) => t.organizationId === organizationId)
				.sort(
					(a, b) =>
						b.createdAt.getTime() - a.createdAt.getTime() ||
						compare(b.id, a.id),
				)
				.map((t) => ({ ...t, variables: [...t.variables] }));
		},
		async findById(organizationId, id) {
			const found = find(organizationId, id);
			return found ? { ...found, variables: [...found.variables] } : null;
		},
		async findByName(organizationId, name, language) {
			const found = [...state.whatsappTemplates.values()].find(
				(t) =>
					t.organizationId === organizationId &&
					t.name === name &&
					t.language === language,
			);
			return found ? { ...found, variables: [...found.variables] } : null;
		},
		async insert(template) {
			// Mirrors the unique index on (organization, name, language).
			const duplicated = [...state.whatsappTemplates.values()].some(
				(t) =>
					t.organizationId === template.organizationId &&
					t.name === template.name &&
					t.language === template.language,
			);
			if (duplicated) throw new Error("duplicate whatsapp template");
			const row = { ...template, id: randomUUIDv7() };
			state.whatsappTemplates.set(row.id, row);
			return { ...row, variables: [...row.variables] };
		},
		async update(organizationId, id, patch) {
			const current = find(organizationId, id);
			if (!current) throw DomainError.notFound("whatsapp_template", id);
			const next = { ...current, ...patch };
			state.whatsappTemplates.set(id, next);
			return { ...next, variables: [...next.variables] };
		},
		async delete(organizationId, id) {
			if (find(organizationId, id)) state.whatsappTemplates.delete(id);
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
		whatsappConnections: whatsappConnectionRepository(state),
		whatsappTemplates: whatsappTemplateRepository(state),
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

	async findByWhatsapp(organizationId: string, whatsapp: string) {
		const found = this.contacts.find(
			(c) => c.organizationId === organizationId && c.whatsapp === whatsapp,
		);
		return found ? member(found) : null;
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
	private sequence = 0;

	async deliver(
		organizationId: string,
		messages: OutgoingMessage[],
	): Promise<DeliveryResult[]> {
		if (this.failWith) throw this.failWith;
		this.deliveries.push({ organizationId, messages });
		return messages.map(() => ({
			status: this.status,
			externalId: `fake-${++this.sequence}`,
		}));
	}

	sentBodies() {
		return this.deliveries.flatMap((d) => d.messages.map((m) => m.body));
	}
}

type SentTemplate = { connectionId: string; to: string } & NonNullable<
	OutgoingMessage["template"]
>;

/** D-API as communication uses it: records calls, answers what the test sets. */
export class FakeWhatsappGateway implements WhatsappGateway {
	readonly texts: { connectionId: string; to: string; text: string }[] = [];
	readonly templatesSent: SentTemplate[] = [];
	readonly created: ({ connectionId: string } & NewRemoteTemplate)[] = [];
	readonly deleted: { connectionId: string; name: string }[] = [];
	readonly disconnected: string[] = [];
	remoteTemplates: RemoteTemplate[] = [];
	createStatus = "PENDING";
	failWith: Error | null = null;
	private sequence = 0;

	private check() {
		if (this.failWith) throw this.failWith;
	}

	async sendText(input: { connectionId: string; to: string; text: string }) {
		this.check();
		this.texts.push(input);
		return { externalId: `wamid-${++this.sequence}` };
	}

	async sendTemplate(input: {
		connectionId: string;
		to: string;
		name: string;
		language: string;
		variables: string[];
	}) {
		this.check();
		this.templatesSent.push({
			connectionId: input.connectionId,
			to: input.to,
			name: input.name,
			language: input.language,
			variables: input.variables,
		});
		return { externalId: `wamid-${++this.sequence}` };
	}

	async listTemplates() {
		this.check();
		return this.remoteTemplates;
	}

	async createTemplate(connectionId: string, template: NewRemoteTemplate) {
		this.check();
		this.created.push({ connectionId, ...template });
		return { status: this.createStatus };
	}

	async deleteTemplate(connectionId: string, name: string) {
		this.check();
		this.deleted.push({ connectionId, name });
	}

	async disconnect(connectionId: string) {
		this.check();
		this.disconnected.push(connectionId);
	}
}
