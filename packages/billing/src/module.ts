import type { Clock, EventPublisher, UnitOfWork } from "./core/ports";
import { createAccountAccess } from "./core/public-api";
import { SubscriptionService } from "./core/subscriptions/subscription.service";

export type BillingDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** Free trial length in days (`TRIAL_DAYS`, 30 by default). */
	trialDays: number;
};

export function createBillingModule(deps: BillingDeps) {
	const subscriptions = new SubscriptionService(deps);
	return { subscriptions, access: createAccountAccess(subscriptions) };
}

export type BillingModule = ReturnType<typeof createBillingModule>;
