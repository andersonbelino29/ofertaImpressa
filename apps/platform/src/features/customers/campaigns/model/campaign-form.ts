import { z } from "zod";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import { isoToLocalInput, localInputToIso } from "./format";
import { BODY_MAX, NAME_MAX } from "./labels";
import type { CampaignInputBody, MessageCampaign } from "./types";

/** "Todos os contatos da loja/filtro". */
export const ALL_CONTACTS = "all";

/** "Sem modelo" in the template select. */
export const NO_TEMPLATE = "none";

export const CAMPAIGN_FORM_FIELDS = [
	"name",
	"storeId",
	"listId",
	"body",
	"templateId",
	"scheduledAt",
] as const;

export type CampaignFormMessages = {
	required: string;
	nameMax: string;
	bodyMax: string;
};

export function campaignFormSchema(messages: CampaignFormMessages) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, messages.required)
			.max(NAME_MAX, messages.nameMax),
		storeId: z.string(),
		listId: z.string(),
		body: z
			.string()
			.trim()
			.min(1, messages.required)
			.max(BODY_MAX, messages.bodyMax),
		templateId: z.string(),
		scheduledAt: z.string(),
		aiGenerated: z.boolean(),
	});
}

export type CampaignFormValues = z.infer<ReturnType<typeof campaignFormSchema>>;

export function emptyCampaignForm(
	storeId: string = ALL_STORES,
): CampaignFormValues {
	return {
		name: "",
		storeId,
		listId: ALL_CONTACTS,
		body: "",
		templateId: NO_TEMPLATE,
		scheduledAt: "",
		aiGenerated: false,
	};
}

export function campaignFormOf(campaign: MessageCampaign): CampaignFormValues {
	return {
		name: campaign.name,
		storeId: campaign.storeId ?? ALL_STORES,
		listId: campaign.listId ?? ALL_CONTACTS,
		body: campaign.body,
		templateId: campaign.templateId ?? NO_TEMPLATE,
		scheduledAt: isoToLocalInput(campaign.scheduledAt),
		aiGenerated: campaign.aiGenerated,
	};
}

export function toCampaignInput(values: CampaignFormValues): CampaignInputBody {
	return {
		name: values.name.trim(),
		storeId: values.storeId === ALL_STORES ? null : values.storeId,
		listId: values.listId === ALL_CONTACTS ? null : values.listId,
		body: values.body.trim(),
		templateId: values.templateId === NO_TEMPLATE ? null : values.templateId,
		aiGenerated: values.aiGenerated,
	};
}

/** ISO of the "Data e hora para agendar" field, `null` when empty or invalid. */
export function scheduledAtOf(values: Pick<CampaignFormValues, "scheduledAt">) {
	return localInputToIso(values.scheduledAt);
}
