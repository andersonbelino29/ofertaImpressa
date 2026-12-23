export const MESSAGE_DIRECTIONS = ["outbound", "inbound"] as const;
export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number];

export const MESSAGE_KINDS = ["manual", "welcome", "campaign"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const MESSAGE_STATUSES = [
	"queued",
	"sent",
	"delivered",
	"read",
	"failed",
	"received",
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

/** One message of a contact's conversation. */
export type Message = {
	id: string;
	organizationId: string;
	contactId: string;
	storeId: string;
	direction: MessageDirection;
	kind: MessageKind;
	campaignId: string | null;
	body: string;
	status: MessageStatus;
	aiGenerated: boolean;
	/** The provider's id of the message (WhatsApp); null on the simulated channel. */
	externalId: string | null;
	createdAt: Date;
};

export type NewMessage = Omit<Message, "id">;
