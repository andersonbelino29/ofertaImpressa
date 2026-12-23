import {
	TEMPLATE_CATEGORIES,
	TEMPLATE_STATUSES,
	WHATSAPP_CONNECTION_STATUSES,
	WHATSAPP_MODES,
	type WhatsappConnectionView,
	type WhatsappTemplate,
} from "@offer-hub/communication";
import { z } from "zod";

export const templateParamsSchema = z.object({ id: z.uuid() });
export const webhookParamsSchema = z.object({ token: z.string().min(16) });

export const whatsappStatusSchema = z
	.object({
		configured: z
			.boolean()
			.describe("D-API credentials are set on the server of this environment"),
		status: z.enum(["not_connected", ...WHATSAPP_CONNECTION_STATUSES]),
		mode: z.enum(WHATSAPP_MODES).nullable(),
		phoneNumber: z.string().nullable(),
		connectedAt: z.iso.datetime().nullable(),
	})
	.meta({ id: "WhatsappStatus" });

export function toStatusResponse(
	view: WhatsappConnectionView,
): z.infer<typeof whatsappStatusSchema> {
	return {
		configured: view.configured,
		status: view.status,
		mode: view.mode,
		phoneNumber: view.phoneNumber,
		connectedAt: view.connectedAt ? view.connectedAt.toISOString() : null,
	};
}

export const connectSessionSchema = z
	.object({
		publishableKey: z.string().describe("Public key that opens D-API's popup"),
		mode: z.enum(WHATSAPP_MODES),
		webhookUrl: z
			.string()
			.describe("Secret URL D-API posts this connection's events to"),
		metadata: z.object({ organizationId: z.uuid() }),
	})
	.meta({ id: "WhatsappConnectSession" });

export const whatsappTemplateSchema = z
	.object({
		id: z.uuid(),
		name: z.string(),
		language: z.string(),
		category: z.enum(TEMPLATE_CATEGORIES),
		status: z.enum(TEMPLATE_STATUSES),
		body: z.string().describe("As written, with `[NOME]` and `[LOJA]`"),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "WhatsappTemplate" });

export function toTemplateResponse(
	template: WhatsappTemplate,
): z.infer<typeof whatsappTemplateSchema> {
	return {
		id: template.id,
		name: template.name,
		language: template.language,
		category: template.category,
		status: template.status,
		body: template.body,
		createdAt: template.createdAt.toISOString(),
		updatedAt: template.updatedAt.toISOString(),
	};
}

export const webhookResultSchema = z
	.object({ handled: z.boolean(), reason: z.string().optional() })
	.meta({ id: "WhatsappWebhookResult" });
