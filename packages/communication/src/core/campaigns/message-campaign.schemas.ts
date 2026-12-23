import { z } from "zod";

const REQUIRED = "Informe nome e mensagem da campanha.";

export const CAMPAIGN_NAME_MAX = 120;
export const CAMPAIGN_BODY_MAX = 4096;

const name = z
	.string(REQUIRED)
	.trim()
	.min(1, REQUIRED)
	.max(CAMPAIGN_NAME_MAX, "Use até 120 caracteres no nome da campanha.");
const body = z
	.string(REQUIRED)
	.trim()
	.min(1, REQUIRED)
	.max(CAMPAIGN_BODY_MAX, "Use até 4.096 caracteres na mensagem.");

export const messageCampaignInputSchema = z
	.object({
		name,
		storeId: z.uuid().nullish().describe("null or absent = every store"),
		listId: z.uuid().nullish().describe("crm list; null = every contact"),
		body,
		templateId: z
			.uuid()
			.nullish()
			.describe("WhatsApp template (required to send on WhatsApp)"),
		aiGenerated: z
			.boolean()
			.optional()
			.describe("The body was written with AI (default false)"),
	})
	.meta({ id: "MessageCampaignInput" });

export const messageCampaignPatchSchema = z
	.object({
		name: name.optional(),
		storeId: z.uuid().nullish(),
		listId: z.uuid().nullish(),
		body: body.optional(),
		templateId: z.uuid().nullish(),
		aiGenerated: z.boolean().optional(),
	})
	.meta({ id: "MessageCampaignPatch" });

export const SCHEDULE_REQUIRED = "Escolha data e horário para o agendamento.";

export const messageCampaignScheduleSchema = z
	.object({
		scheduledAt: z.iso
			.datetime({ offset: true, error: SCHEDULE_REQUIRED })
			.describe("ISO date-time in the future"),
	})
	.meta({ id: "MessageCampaignSchedule" });

export type MessageCampaignInput = z.infer<typeof messageCampaignInputSchema>;
export type MessageCampaignPatchInput = z.infer<
	typeof messageCampaignPatchSchema
>;
export type MessageCampaignScheduleInput = z.infer<
	typeof messageCampaignScheduleSchema
>;
