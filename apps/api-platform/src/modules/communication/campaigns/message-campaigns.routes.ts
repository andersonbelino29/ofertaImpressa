import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	campaignCopyInputSchema,
	type MessageCampaign,
	messageCampaignInputSchema,
	messageCampaignPatchSchema,
	messageCampaignScheduleSchema,
} from "@offer-hub/communication";
import type { CommunicationModule } from "@offer-hub/communication/module";
import {
	authErrorResponses,
	created,
	dataEnvelope,
	inputErrorResponses,
	list,
	listEnvelope,
	noContent,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { trackOperation } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import {
	campaignFilterOf,
	campaignListQuerySchema,
	campaignSchema,
	campaignSort,
	campaignsSummarySchema,
	copyResultSchema,
	idParamsSchema,
	toCampaignResponse,
} from "./message-campaigns.schemas";
import { messageCampaignsTag } from "./message-campaigns.tag";

const docs = (summary: string, description?: string) => ({
	tags: [messageCampaignsTag.name],
	summary,
	description,
	security: ANY_CREDENTIAL,
});

const describeCampaign = (campaign: MessageCampaign) => ({
	campaignId: campaign.id,
	campaignStatus: campaign.status,
	recipientsCount: campaign.recipientsCount,
});

const campaignResponse = {
	200: dataEnvelope(campaignSchema),
	...inputErrorResponses,
	...problemResponses(404, 409),
};

export function messageCampaignsRoutes(deps: {
	auth: Auth;
	communication: CommunicationModule;
}) {
	const { campaigns, copywriting } = deps.communication;

	return new Elysia({
		name: "message-campaigns-routes",
		prefix: "/v1/message-campaigns",
	})
		.use(authPlugin(deps.auth))
		.get(
			"",
			async ({ authContext, query }) => {
				const page = await campaigns.list(
					authContext.organizationId,
					campaignFilterOf(query),
					campaignSort.parse(query.sort),
					{ limit: query.limit, cursor: query.cursor },
				);
				return list({
					items: page.items.map(toCampaignResponse),
					page: {
						limit: query.limit,
						nextCursor: page.nextCursor,
						hasMore: page.nextCursor !== null,
					},
				});
			},
			{
				auth: { permission: "messaging:read" },
				query: campaignListQuerySchema,
				response: { 200: listEnvelope(campaignSchema), ...inputErrorResponses },
				detail: docs(
					"List campaigns",
					"Newest first by default. `status` and `storeId` take comma-separated values; `search` matches the name.",
				),
			},
		)
		.get(
			"/summary",
			async ({ authContext }) =>
				ok(await campaigns.summary(authContext.organizationId)),
			{
				auth: { permission: "messaging:read" },
				response: {
					200: dataEnvelope(campaignsSummarySchema),
					...authErrorResponses,
				},
				detail: docs(
					"Campaign totals",
					"Campaigns per status and the messages sent by them (cards).",
				),
			},
		)
		.post(
			"/copy",
			async ({ body }) =>
				ok(
					await trackOperation("message_campaign.copy", {}, () =>
						copywriting.campaignCopy(body),
					),
				),
			{
				auth: { permission: "messaging:send" },
				body: campaignCopyInputSchema,
				response: {
					200: dataEnvelope(copyResultSchema),
					...inputErrorResponses,
					...problemResponses(429, 502, 503),
				},
				detail: docs(
					"Write campaign copy with AI",
					"Short WhatsApp text from the context (≤ 6000 chars): *bold* with asterisks, few emojis, no invented prices, products or dates, ends inviting to the store. Model failures are Problems with a Portuguese `title` (429/502/503).",
				),
			},
		)
		.get(
			"/:id",
			async ({ authContext, params }) =>
				ok(
					toCampaignResponse(
						await campaigns.get(authContext.organizationId, params.id),
					),
				),
			{
				auth: { permission: "messaging:read" },
				params: idParamsSchema,
				response: {
					200: dataEnvelope(campaignSchema),
					...inputErrorResponses,
					...problemResponses(404),
				},
				detail: docs("Get a campaign"),
			},
		)
		.post(
			"",
			async ({ authContext, body }) =>
				created(
					toCampaignResponse(
						await trackOperation(
							"message_campaign.create",
							{},
							() => campaigns.create(authContext.organizationId, body),
							describeCampaign,
						),
					),
				),
			{
				auth: { permission: "messaging:send" },
				body: messageCampaignInputSchema,
				response: {
					201: dataEnvelope(campaignSchema),
					...inputErrorResponses,
				},
				detail: docs(
					"Create a campaign (draft)",
					"`storeId` absent/null = every store; `listId` narrows to a crm list. Then send it or schedule it.",
				),
			},
		)
		.patch(
			"/:id",
			async ({ authContext, params, body }) =>
				ok(
					toCampaignResponse(
						await trackOperation(
							"message_campaign.update",
							{ campaignId: params.id },
							() =>
								campaigns.update(authContext.organizationId, params.id, body),
							describeCampaign,
						),
					),
				),
			{
				auth: { permission: "messaging:send" },
				params: idParamsSchema,
				body: messageCampaignPatchSchema,
				response: campaignResponse,
				detail: docs(
					"Update a campaign",
					"Only drafts and scheduled campaigns (409 `conflict` otherwise).",
				),
			},
		)
		.post(
			"/:id/schedule",
			async ({ authContext, params, body }) =>
				ok(
					toCampaignResponse(
						await trackOperation(
							"message_campaign.schedule",
							{ campaignId: params.id },
							() =>
								campaigns.schedule(authContext.organizationId, params.id, body),
							describeCampaign,
						),
					),
				),
			{
				auth: { permission: "messaging:send" },
				params: idParamsSchema,
				body: messageCampaignScheduleSchema,
				response: campaignResponse,
				detail: docs(
					"Schedule a campaign",
					"`scheduledAt` must be in the future (400 on `scheduledAt`). A scheduled campaign can be rescheduled; it is sent by the timer when due.",
				),
			},
		)
		.post(
			"/:id/cancel",
			async ({ authContext, params }) =>
				ok(
					toCampaignResponse(
						await trackOperation(
							"message_campaign.cancel",
							{ campaignId: params.id },
							() => campaigns.cancel(authContext.organizationId, params.id),
							describeCampaign,
						),
					),
				),
			{
				auth: { permission: "messaging:send" },
				params: idParamsSchema,
				response: campaignResponse,
				detail: docs(
					"Cancel a scheduled campaign",
					"Only scheduled campaigns (409 `invalid_transition` otherwise).",
				),
			},
		)
		.post(
			"/:id/send",
			async ({ authContext, params }) =>
				ok(
					toCampaignResponse(
						await trackOperation(
							"message_campaign.send",
							{ campaignId: params.id },
							() => campaigns.sendNow(authContext.organizationId, params.id),
							describeCampaign,
						),
					),
				),
			{
				auth: { permission: "messaging:send" },
				params: idParamsSchema,
				response: campaignResponse,
				detail: docs(
					"Send a campaign now",
					"Sends to the active contacts with consent of the store/list through the organization's channel (WhatsApp template when a number is connected, else the simulator) and records one message per contact. 409 `empty_audience` when nobody would receive it; 409 `invalid_transition` when already sent or canceled.",
				),
			},
		)
		.delete(
			"/:id",
			async ({ authContext, params }) => {
				await trackOperation(
					"message_campaign.delete",
					{ campaignId: params.id },
					() => campaigns.delete(authContext.organizationId, params.id),
				);
				return noContent();
			},
			{
				auth: { permission: "messaging:manage" },
				params: idParamsSchema,
				response: { ...inputErrorResponses, ...problemResponses(404, 409) },
				detail: {
					...docs(
						"Delete a campaign",
						"Only drafts and canceled campaigns; otherwise 409 `conflict`.",
					),
					responses: { 204: { description: "Deleted" } },
				},
			},
		);
}
