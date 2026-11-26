import type {
	Clock,
	EventPublisher as KernelEventPublisher,
	Page,
	PageResult,
	SortDirection,
} from "@offer-hub/kernel";
import type {
	MessageCampaign,
	MessageCampaignPatch,
	MessageCampaignStatus,
	NewMessageCampaign,
} from "./campaigns/message-campaign";
import type { Message, NewMessage } from "./conversations/message";
import type { WelcomeMessage } from "./welcome/welcome-message";

export type { Clock, Page, PageResult, SortDirection };

// ---------------------------------------------------------------- repositories

export interface WelcomeMessageRepository {
	find(organizationId: string, storeId: string): Promise<WelcomeMessage | null>;
	/** Insert or replace the store's text. */
	save(message: WelcomeMessage): Promise<WelcomeMessage>;
}

export const CAMPAIGN_SORT_FIELDS = ["createdAt", "name"] as const;
export type CampaignSortField = (typeof CAMPAIGN_SORT_FIELDS)[number];
export type CampaignSort = {
	field: CampaignSortField;
	direction: SortDirection;
};

export type CampaignFilter = {
	/** Name contains (case-insensitive). */
	search?: string;
	status?: MessageCampaignStatus[];
	storeIds?: string[];
};

export type CampaignCounts = Record<MessageCampaignStatus, number> & {
	/** Σ recipients of sent campaigns. */
	messagesSent: number;
};

export interface MessageCampaignRepository {
	findById(organizationId: string, id: string): Promise<MessageCampaign | null>;
	list(
		organizationId: string,
		filter: CampaignFilter,
		sort: CampaignSort,
		page: Page,
	): Promise<PageResult<MessageCampaign>>;
	counts(organizationId: string): Promise<CampaignCounts>;
	insert(campaign: NewMessageCampaign): Promise<MessageCampaign>;
	update(
		organizationId: string,
		id: string,
		patch: MessageCampaignPatch,
	): Promise<MessageCampaign>;
	/**
	 * Applies `patch` only while the campaign is in one of `from` (atomic
	 * compare-and-set); `null` when it no longer is (someone else changed it).
	 */
	updateIfStatus(
		organizationId: string,
		id: string,
		from: readonly MessageCampaignStatus[],
		patch: MessageCampaignPatch,
	): Promise<MessageCampaign | null>;
	delete(organizationId: string, id: string): Promise<void>;
	/**
	 * Scheduled campaigns with `scheduledAt <= now` of **every** organization,
	 * oldest first (the scheduler job is the only cross-tenant read).
	 */
	listDue(now: Date, limit: number): Promise<MessageCampaign[]>;
}

export interface MessageRepository {
	insertMany(messages: NewMessage[]): Promise<number>;
	insert(message: NewMessage): Promise<Message>;
	/** Oldest first; the most recent `limit` messages. */
	listByContact(
		organizationId: string,
		contactId: string,
		limit: number,
	): Promise<Message[]>;
}

export type CommunicationRepositories = {
	welcome: WelcomeMessageRepository;
	campaigns: MessageCampaignRepository;
	messages: MessageRepository;
};

export interface UnitOfWork {
	readonly repos: CommunicationRepositories;
	run<T>(work: (repos: CommunicationRepositories) => Promise<T>): Promise<T>;
}

// ---------------------------------------------------------------- events

export type CommunicationEvents = {
	"welcome_message.updated": { storeId: string };
	"message_campaign.created": { campaignId: string; storeId: string | null };
	"message_campaign.updated": { campaignId: string; fields: string[] };
	"message_campaign.scheduled": { campaignId: string; scheduledAt: string };
	"message_campaign.canceled": { campaignId: string };
	"message_campaign.sent": { campaignId: string; recipientsCount: number };
	"message_campaign.deleted": { campaignId: string };
	"message.queued": { messageId: string; contactId: string };
};

export type CommunicationEventType = keyof CommunicationEvents;
export type EventPublisher = KernelEventPublisher<CommunicationEvents>;

// ---------------------------------------------------------------- other areas

/** A contact as crm shows it to other areas. */
export type AudienceMember = {
	contactId: string;
	storeId: string;
	name: string;
	whatsapp: string;
};

/** What communication uses of crm's `ContactDirectory`. */
export interface ContactDirectory {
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
}

export type StoreRef = { id: string; name: string };

/** What communication uses of store-network's `StoreDirectory`. */
export interface StoreLookup {
	findStore(organizationId: string, storeId: string): Promise<StoreRef | null>;
}

// ---------------------------------------------------------------- channel

export type OutgoingMessage = {
	contactId: string;
	whatsapp: string;
	body: string;
};

export type DeliveryStatus = "queued" | "sent" | "failed";

/**
 * Where messages leave the platform. Today a simulator (every message is
 * `sent`, nothing leaves); a WhatsApp provider later.
 */
export interface MessageChannel {
	readonly name: string;
	/** One status per message, same order. */
	deliver(
		organizationId: string,
		messages: OutgoingMessage[],
	): Promise<DeliveryStatus[]>;
}
