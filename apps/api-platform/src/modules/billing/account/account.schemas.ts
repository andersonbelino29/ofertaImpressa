import {
	ACCOUNT_STATUSES,
	type AccountView,
	SUBSCRIPTION_PLANS,
} from "@offer-hub/billing";
import { z } from "zod";

export const accountSchema = z
	.object({
		status: z
			.enum(ACCOUNT_STATUSES)
			.describe("`trial_expired` = trialing past `trialEndsAt`"),
		plan: z.enum(SUBSCRIPTION_PLANS),
		trialEndsAt: z.iso.datetime().nullable(),
		daysLeft: z
			.number()
			.int()
			.nullable()
			.describe("Whole days left of the trial (rounded up); null outside it"),
		hasAccess: z.boolean().describe("Trialing in time or active"),
		trialDays: z.number().int().describe("Length of the free trial"),
	})
	.meta({ id: "Account" });

export function toAccountResponse(
	account: AccountView,
): z.infer<typeof accountSchema> {
	return {
		...account,
		trialEndsAt: account.trialEndsAt?.toISOString() ?? null,
	};
}
