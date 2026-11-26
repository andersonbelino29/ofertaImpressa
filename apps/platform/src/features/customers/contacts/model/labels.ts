import type { ContactStatus } from "@offer-hub/crm";
import type { MessageStatus } from "./types";

export const STATUS_DOT: Record<ContactStatus, string> = {
	active: "bg-primary",
	inactive: "bg-destructive",
};

export const STATUS_BADGE_CLASS: Record<ContactStatus, string> = {
	active: "bg-primary/10 text-primary ring-1 ring-primary/20",
	inactive: "bg-destructive/10 text-destructive ring-1 ring-destructive/20",
};

export const MESSAGE_STATUSES: readonly MessageStatus[] = [
	"draft",
	"queued",
	"sent",
	"delivered",
	"read",
	"failed",
	"received",
];

export function nextContactStatus(status: ContactStatus): ContactStatus {
	return status === "active" ? "inactive" : "active";
}

/** First `max` tags plus how many are hidden. */
export function visibleTags(tags: readonly string[], max = 2) {
	return { shown: tags.slice(0, max), hidden: Math.max(0, tags.length - max) };
}
