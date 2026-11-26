import type { SubscriptionService } from "./subscriptions/subscription.service";

/** billing → kiosks: may the account operate (panel and stations)? */
export interface AccountAccess {
	hasAccess(organizationId: string): Promise<boolean>;
}

export function createAccountAccess(
	subscriptions: SubscriptionService,
): AccountAccess {
	return {
		hasAccess: (organizationId) => subscriptions.hasAccess(organizationId),
	};
}
