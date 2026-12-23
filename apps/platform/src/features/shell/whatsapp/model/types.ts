export const WHATSAPP_MODES = ["normal", "coexistence"] as const;
export type WhatsappMode = (typeof WHATSAPP_MODES)[number];

export type WhatsappConnectionStatus =
	| "not_connected"
	| "pending"
	| "connected"
	| "disconnected";

/** `GET /v1/whatsapp` (communication). */
export type WhatsappStatus = {
	/** D-API credentials exist in the server's environment. */
	configured: boolean;
	status: WhatsappConnectionStatus;
	mode: WhatsappMode | null;
	phoneNumber: string | null;
	connectedAt: string | null;
};

/** `POST /v1/whatsapp/connect-session`: what D-API's popup needs. */
export type WhatsappConnectSession = {
	publishableKey: string;
	mode: WhatsappMode;
	webhookUrl: string;
	metadata: { organizationId: string };
};

export const TEMPLATE_CATEGORIES = ["marketing", "utility"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export type TemplateStatus =
	| "pending"
	| "approved"
	| "rejected"
	| "paused"
	| "disabled";

/** `GET /v1/whatsapp/templates` item. */
export type WhatsappTemplate = {
	id: string;
	name: string;
	language: string;
	category: TemplateCategory;
	status: TemplateStatus;
	body: string;
	createdAt: string;
	updatedAt: string;
};

export type WhatsappTemplateInput = {
	name: string;
	category: TemplateCategory;
	body: string;
};
