export const SUBSCRIPTION_PLANS = ["trial", "monthly", "annual"] as const;
export type SubscriptionPlan = (typeof SUBSCRIPTION_PLANS)[number];

export const SUBSCRIPTION_STATUSES = [
	"trialing",
	"active",
	"suspended",
	"canceled",
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/** Stored statuses plus `trial_expired` (trialing past `trialEndsAt`). */
export const ACCOUNT_STATUSES = [
	...SUBSCRIPTION_STATUSES,
	"trial_expired",
] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** Default length of the free trial (`TRIAL_DAYS`). */
export const DEFAULT_TRIAL_DAYS = 30;

const DAY_MS = 86_400_000;

/** The account's plan (one per organization). */
export type Subscription = {
	organizationId: string;
	plan: SubscriptionPlan;
	status: SubscriptionStatus;
	trialEndsAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

export type SubscriptionPatch = Partial<
	Pick<Subscription, "plan" | "status" | "trialEndsAt">
>;

/** What the account gate and Planos show (`GET /v1/account`). */
export type AccountView = {
	status: AccountStatus;
	plan: SubscriptionPlan;
	trialEndsAt: Date | null;
	/** Whole days left of the trial (rounded up), null outside the trial. */
	daysLeft: number | null;
	hasAccess: boolean;
	trialDays: number;
};

/** First access: the free trial starts now. */
export function startTrial(
	organizationId: string,
	now: Date,
	trialDays: number,
): Subscription {
	return {
		organizationId,
		plan: "trial",
		status: "trialing",
		trialEndsAt: new Date(now.getTime() + trialDays * DAY_MS),
		createdAt: now,
		updatedAt: now,
	};
}

/** `trial_expired` when the trial is over; otherwise the stored status. */
export function effectiveStatus(sub: Subscription, now: Date): AccountStatus {
	if (
		sub.status === "trialing" &&
		(sub.trialEndsAt === null || now >= sub.trialEndsAt)
	)
		return "trial_expired";
	return sub.status;
}

/** Trialing in time or active: the panel and the stations may operate. */
export function hasAccess(sub: Subscription, now: Date): boolean {
	const status = effectiveStatus(sub, now);
	return status === "trialing" || status === "active";
}

export function daysLeft(sub: Subscription, now: Date): number | null {
	if (effectiveStatus(sub, now) !== "trialing" || sub.trialEndsAt === null)
		return null;
	return Math.ceil((sub.trialEndsAt.getTime() - now.getTime()) / DAY_MS);
}

export function accountView(
	sub: Subscription,
	now: Date,
	trialDays: number,
): AccountView {
	return {
		status: effectiveStatus(sub, now),
		plan: sub.plan,
		trialEndsAt: sub.trialEndsAt,
		daysLeft: daysLeft(sub, now),
		hasAccess: hasAccess(sub, now),
		trialDays,
	};
}
