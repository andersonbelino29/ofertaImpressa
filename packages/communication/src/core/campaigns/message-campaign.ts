import { DomainError } from "@offer-hub/kernel";

export const MESSAGE_CAMPAIGN_STATUSES = [
	"draft",
	"scheduled",
	"sent",
	"canceled",
] as const;
export type MessageCampaignStatus = (typeof MESSAGE_CAMPAIGN_STATUSES)[number];

/** Campanha: one message sent (simulated today) to the contacts of a store or list. */
export type MessageCampaign = {
	id: string;
	organizationId: string;
	name: string;
	/** null = every store of the organization. */
	storeId: string | null;
	/** crm list; null = every contact of the store (or of every store). */
	listId: string | null;
	body: string;
	/** WhatsApp template sent to every recipient; required to send on WhatsApp. */
	templateId: string | null;
	status: MessageCampaignStatus;
	/** The body was written with AI; copied to every message sent. */
	aiGenerated: boolean;
	scheduledAt: Date | null;
	sentAt: Date | null;
	recipientsCount: number;
	createdAt: Date;
	updatedAt: Date;
};

export type NewMessageCampaign = Omit<MessageCampaign, "id">;

export type MessageCampaignPatch = Partial<
	Pick<
		MessageCampaign,
		| "name"
		| "storeId"
		| "listId"
		| "body"
		| "templateId"
		| "aiGenerated"
		| "status"
		| "scheduledAt"
		| "sentAt"
		| "recipientsCount"
		| "updatedAt"
	>
>;

/**
 * Allowed status changes: `draft → scheduled → sent`, `draft → sent`,
 * `scheduled → canceled`; a scheduled campaign can be rescheduled.
 */
export const CAMPAIGN_TRANSITIONS: Record<
	MessageCampaignStatus,
	readonly MessageCampaignStatus[]
> = {
	draft: ["scheduled", "sent"],
	scheduled: ["scheduled", "sent", "canceled"],
	sent: [],
	canceled: [],
};

export function canTransition(
	from: MessageCampaignStatus,
	to: MessageCampaignStatus,
): boolean {
	return CAMPAIGN_TRANSITIONS[from].includes(to);
}

/** Statuses a campaign can be sent from (`processDue` only sends `scheduled`). */
export const SENDABLE_STATUSES = [
	"draft",
	"scheduled",
] as const satisfies readonly MessageCampaignStatus[];

/** Name, store, list and body can change until the campaign is sent or canceled. */
export function isEditable(status: MessageCampaignStatus): boolean {
	return status === "draft" || status === "scheduled";
}

/** Only drafts and canceled campaigns can be deleted (sent ones are history). */
export function isDeletable(status: MessageCampaignStatus): boolean {
	return status === "draft" || status === "canceled";
}

const TRANSITION_MESSAGES: Record<MessageCampaignStatus, string> = {
	draft: "Esta campanha não pode voltar para rascunho.",
	scheduled: "Só é possível agendar campanhas em rascunho ou agendadas.",
	sent: "Esta campanha não pode ser enviada: ela já foi enviada ou cancelada.",
	canceled: "Só é possível cancelar campanhas agendadas.",
};

/** `invalid_transition` (409) with the Portuguese text the screen shows. */
export function transitionError(
	from: MessageCampaignStatus,
	to: MessageCampaignStatus,
): DomainError {
	return new DomainError("invalid_transition", TRANSITION_MESSAGES[to], {
		details: { entity: "message_campaign", from, to },
		fix: TRANSITION_MESSAGES[to],
	});
}
