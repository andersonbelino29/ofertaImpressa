import {
	CAMPAIGN_SORT_FIELDS,
	type CampaignFilter,
	MESSAGE_CAMPAIGN_STATUSES,
	type MessageCampaign,
} from "@offer-hub/communication";
import {
	csvEnumQuery,
	csvUuidQuery,
	pageQuerySchema,
	sortQuery,
	textQuery,
} from "@offer-hub/http";
import { z } from "zod";

export const idParamsSchema = z.object({ id: z.uuid() });

export const campaignSort = sortQuery(CAMPAIGN_SORT_FIELDS, "createdAt:desc");

export const campaignListQuerySchema = pageQuerySchema.extend({
	search: textQuery().describe("Name (contains, case-insensitive)"),
	status: csvEnumQuery(MESSAGE_CAMPAIGN_STATUSES),
	storeId: csvUuidQuery,
	sort: campaignSort.schema,
});

export function campaignFilterOf(
	query: z.infer<typeof campaignListQuerySchema>,
): CampaignFilter {
	return {
		search: query.search || undefined,
		status: query.status,
		storeIds: query.storeId,
	};
}

export const campaignSchema = z
	.object({
		id: z.uuid(),
		name: z.string(),
		storeId: z.uuid().nullable().describe("null = every store"),
		listId: z
			.uuid()
			.nullable()
			.describe("null = every contact of the store(s)"),
		body: z.string(),
		templateId: z
			.uuid()
			.nullable()
			.describe(
				"WhatsApp template sent to every recipient when a number is connected",
			),
		status: z.enum(MESSAGE_CAMPAIGN_STATUSES),
		aiGenerated: z.boolean(),
		scheduledAt: z.iso.datetime().nullable(),
		sentAt: z.iso.datetime().nullable(),
		recipientsCount: z.number().int(),
		createdAt: z.iso.datetime(),
		updatedAt: z.iso.datetime(),
	})
	.meta({ id: "MessageCampaign" });

export const campaignsSummarySchema = z
	.object({
		draft: z.number().int(),
		scheduled: z.number().int(),
		sent: z.number().int(),
		canceled: z.number().int(),
		messagesSent: z.number().int().describe("Σ recipients of sent campaigns"),
	})
	.meta({ id: "MessageCampaignsSummary" });

export const copyResultSchema = z
	.object({ body: z.string() })
	.meta({ id: "CopyResult" });

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function toCampaignResponse(
	campaign: MessageCampaign,
): z.infer<typeof campaignSchema> {
	return {
		id: campaign.id,
		name: campaign.name,
		storeId: campaign.storeId,
		listId: campaign.listId,
		body: campaign.body,
		templateId: campaign.templateId,
		status: campaign.status,
		aiGenerated: campaign.aiGenerated,
		scheduledAt: iso(campaign.scheduledAt),
		sentAt: iso(campaign.sentAt),
		recipientsCount: campaign.recipientsCount,
		createdAt: campaign.createdAt.toISOString(),
		updatedAt: campaign.updatedAt.toISOString(),
	};
}
