import type { MessageCampaign } from "./types";

export type TimelineStep = {
	key: "created" | "scheduled" | "waiting" | "sent" | "canceled" | "pending";
	at: string | null;
	state: "done" | "current" | "pending" | "stopped";
};

/** The steps a campaign went through, and the next one while it is open. */
export function campaignTimeline(campaign: MessageCampaign): TimelineStep[] {
	const steps: TimelineStep[] = [
		{ key: "created", at: campaign.createdAt, state: "done" },
	];
	if (campaign.scheduledAt)
		steps.push({
			key: "scheduled",
			at: campaign.scheduledAt,
			state: campaign.status === "scheduled" ? "current" : "done",
		});
	else if (campaign.status === "draft")
		steps.push({ key: "waiting", at: null, state: "current" });

	if (campaign.status === "sent")
		steps.push({ key: "sent", at: campaign.sentAt, state: "done" });
	else if (campaign.status === "canceled")
		steps.push({ key: "canceled", at: campaign.updatedAt, state: "stopped" });
	else steps.push({ key: "pending", at: null, state: "pending" });
	return steps;
}
