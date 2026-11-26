"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import { Ban, CalendarClock, Check, Circle, Clock, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatDateTime } from "../model/format";
import { campaignTimeline, type TimelineStep } from "../model/timeline";
import type { MessageCampaign } from "../model/types";

const ICON: Record<TimelineStep["key"], typeof Check> = {
	created: Check,
	scheduled: CalendarClock,
	waiting: Clock,
	sent: Send,
	canceled: Ban,
	pending: Circle,
};

const WELL: Record<TimelineStep["state"], string> = {
	done: "bg-primary text-primary-foreground",
	current: "bg-primary/10 text-primary ring-2 ring-primary/30",
	pending: "bg-muted text-muted-foreground",
	stopped: "bg-destructive/10 text-destructive",
};

export function StatusTimeline({ campaign }: { campaign: MessageCampaign }) {
	const t = useTranslations("MessageCampaigns.detail");
	const steps = campaignTimeline(campaign);
	return (
		<ol className="flex flex-col">
			{steps.map((step, index) => {
				const Icon = ICON[step.key];
				const last = index === steps.length - 1;
				return (
					<li key={step.key} className="relative flex gap-3 pb-6 last:pb-0">
						{last ? null : (
							<span
								aria-hidden
								className={cn(
									"absolute top-8 bottom-0 left-4 w-px -translate-x-1/2",
									step.state === "done" ? "bg-primary/40" : "bg-border",
								)}
							/>
						)}
						<span
							className={cn(
								"relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full",
								WELL[step.state],
							)}
						>
							<Icon className="size-4" />
						</span>
						<div className="min-w-0 pt-1">
							<p
								className={cn(
									"font-medium text-sm",
									step.state === "pending" && "text-muted-foreground",
								)}
							>
								{t(`steps.${step.key}`, {
									date: step.at ? formatDateTime(step.at) : "",
									count: campaign.recipientsCount,
								})}
							</p>
							{step.at && step.key !== "scheduled" ? (
								<p className="text-muted-foreground text-xs">
									{formatDateTime(step.at)}
								</p>
							) : null}
						</div>
					</li>
				);
			})}
		</ol>
	);
}
