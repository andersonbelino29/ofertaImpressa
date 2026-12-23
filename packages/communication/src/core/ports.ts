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
import type {
	Message,
	MessageStatus,
	NewMessage,
} from "./conversations/message";
import type { WelcomeMessage } from "./welcome/welcome-message";
import type { WhatsappConnection } from "./whatsapp/whatsapp-connection";
import type {
	NewWhatsappTemplate,
	WhatsappTemplate,
	WhatsappTemplatePatch,
} from "./whatsapp/whatsapp-template";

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
	findByExternalId(
		organizationId: string,
		externalId: string,
	): Promise<Message | null>;
	updateStatus(
		organizationId: string,
		id: string,
		status: MessageStatus,
	): Promise<Message | null>;
	/** When the contact last wrote to us (opens the 24h free-text window). */
	lastInboundAt(
		organizationId: string,
		contactId: string,
	): Promise<Date | null>;
}

export interface WhatsappConnectionRepository {
	find(organizationId: string): Promise<WhatsappConnection | null>;
	/** By the SHA-256 of the webhook URL secret. */
	findByTokenHash(tokenHash: string): Promise<WhatsappConnection | null>;
	/** Insert or replace the organization's connection. */
	save(connection: WhatsappConnection): Promise<WhatsappConnection>;
}

export interface WhatsappTemplateRepository {
	/** Newest first. */
	list(organizationId: string): Promise<WhatsappTemplate[]>;
	findById(
		organizationId: string,
		id: string,
	): Promise<WhatsappTemplate | null>;
	findByName(
		organizationId: string,
		name: string,
		language: string,
	): Promise<WhatsappTemplate | null>;
	insert(template: NewWhatsappTemplate): Promise<WhatsappTemplate>;
	update(
		organizationId: string,
		id: string,
		patch: WhatsappTemplatePatch,
	): Promise<WhatsappTemplate>;
	delete(organizationId: string, id: string): Promise<void>;
}

export type CommunicationRepositories = {
	welcome: WelcomeMessageRepository;
	campaigns: MessageCampaignRepository;
	messages: MessageRepository;
	whatsappConnections: WhatsappConnectionRepository;
	whatsappTemplates: WhatsappTemplateRepository;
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
	"message.received": { messageId: string; contactId: string };
	"whatsapp.connected": { mode: string };
	"whatsapp.disconnected": Record<string, never>;
	"whatsapp_template.created": { templateId: string; name: string };
	"whatsapp_template.deleted": { templateId: string; name: string };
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
	/** The contact with this national number (DDD + 9 digits) in any store. */
	findByWhatsapp(
		organizationId: string,
		whatsapp: string,
	): Promise<AudienceMember | null>;
}

export type StoreRef = { id: string; name: string };

/** What communication uses of store-network's `StoreDirectory`. */
export interface StoreLookup {
	findStore(organizationId: string, storeId: string): Promise<StoreRef | null>;
}

// ---------------------------------------------------------------- channel

export type OutgoingTemplate = {
	name: string;
	language: string;
	/** The `{{n}}` values, in order. */
	variables: string[];
};

export type OutgoingMessage = {
	contactId: string;
	/** National number: DDD + 9 digits. */
	whatsapp: string;
	body: string;
	/** Sent as this template instead of free text (outside the 24h window). */
	template?: OutgoingTemplate;
};

export type DeliveryStatus = "queued" | "sent" | "failed";

export type DeliveryResult = {
	status: DeliveryStatus;
	/** The provider's message id, to match delivery receipts. */
	externalId: string | null;
};

/**
 * Where messages leave the platform: the organization's WhatsApp number when
 * connected, otherwise a simulator (every message is `sent`, nothing leaves).
 */
export interface MessageChannel {
	readonly name: string;
	/** One result per message, same order. */
	deliver(
		organizationId: string,
		messages: OutgoingMessage[],
	): Promise<DeliveryResult[]>;
}

// ---------------------------------------------------------------- WhatsApp provider

export type RemoteTemplate = {
	name: string;
	language: string;
	/** Meta's review status, as reported. */
	status: string;
};

export type NewRemoteTemplate = {
	name: string;
	language: string;
	category: "MARKETING" | "UTILITY";
	bodyText: string;
	bodyExample: string[];
};

/** What communication uses of D-API (the official WhatsApp API provider). */
export interface WhatsappGateway {
	sendText(input: {
		connectionId: string;
		/** International digits, no `+`. */
		to: string;
		text: string;
	}): Promise<{ externalId: string | null }>;
	sendTemplate(input: {
		connectionId: string;
		to: string;
		name: string;
		language: string;
		variables: string[];
	}): Promise<{ externalId: string | null }>;
	listTemplates(connectionId: string): Promise<RemoteTemplate[]>;
	/** Submits to Meta's review; answers the initial status. */
	createTemplate(
		connectionId: string,
		template: NewRemoteTemplate,
	): Promise<{ status: string }>;
	deleteTemplate(connectionId: string, name: string): Promise<void>;
	/** Removes the connection on D-API's side. */
	disconnect(connectionId: string): Promise<void>;
}
