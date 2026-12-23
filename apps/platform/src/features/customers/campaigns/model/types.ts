export const CAMPAIGN_STATUSES = [
	"draft",
	"scheduled",
	"sent",
	"canceled",
] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

/** `GET /v1/message-campaigns` item (API shape, ISO dates). */
export type MessageCampaign = {
	id: string;
	name: string;
	/** null = every store. */
	storeId: string | null;
	/** null = every contact of the store(s). */
	listId: string | null;
	body: string;
	status: CampaignStatus;
	aiGenerated: boolean;
	scheduledAt: string | null;
	sentAt: string | null;
	recipientsCount: number;
	/** Approved WhatsApp template every contact receives; null = none. */
	templateId: string | null;
	createdAt: string;
	updatedAt: string;
};

export type CampaignSummary = Record<CampaignStatus, number> & {
	messagesSent: number;
};

export type CampaignInputBody = {
	name: string;
	storeId: string | null;
	listId: string | null;
	body: string;
	templateId: string | null;
	aiGenerated: boolean;
};

/** What the list select needs from crm (`GET /v1/contact-lists`). */
export type ContactListOption = {
	id: string;
	name: string;
	memberCount: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };
