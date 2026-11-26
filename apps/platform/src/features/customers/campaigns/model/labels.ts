import type { CampaignStatus } from "./types";

export const STATUS_BADGE: Record<
	CampaignStatus,
	"secondary" | "info" | "success" | "destructive"
> = {
	draft: "secondary",
	scheduled: "info",
	sent: "success",
	canceled: "destructive",
};

/** What a campaign in each status allows (the API enforces the same rules). */
export function campaignAbilities(status: CampaignStatus) {
	const open = status === "draft" || status === "scheduled";
	return {
		edit: open,
		send: open,
		schedule: open,
		cancel: status === "scheduled",
		delete: status === "draft" || status === "canceled",
	};
}

export const BODY_MAX = 4096;
export const CONTEXT_MAX = 6000;
export const NAME_MAX = 120;
