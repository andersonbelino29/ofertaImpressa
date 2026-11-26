import type { Clock, EventPublisher, UnitOfWork } from "../ports";
import {
	type AccountView,
	accountView,
	hasAccess,
	type Subscription,
	startTrial,
} from "./subscription";

export type SubscriptionServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** Free trial length in days (`TRIAL_DAYS`). */
	trialDays: number;
};

export class SubscriptionService {
	constructor(private readonly deps: SubscriptionServiceDeps) {}

	/** The organization's subscription, starting the free trial on first access. */
	async ensure(organizationId: string): Promise<Subscription> {
		const existing =
			await this.deps.uow.repos.subscriptions.find(organizationId);
		if (existing) return existing;
		const { subscription, created } = await this.deps.uow.run((repos) =>
			repos.subscriptions.insertIfAbsent(
				startTrial(organizationId, this.deps.clock.now(), this.deps.trialDays),
			),
		);
		if (created)
			await this.deps.events.publish(
				"subscription.trial_started",
				organizationId,
				{
					plan: subscription.plan,
					trialEndsAt: subscription.trialEndsAt?.toISOString() ?? null,
				},
			);
		return subscription;
	}

	/** `GET /v1/account`: effective status, plan, trial end and access. */
	async account(organizationId: string): Promise<AccountView> {
		const subscription = await this.ensure(organizationId);
		return accountView(
			subscription,
			this.deps.clock.now(),
			this.deps.trialDays,
		);
	}

	async hasAccess(organizationId: string): Promise<boolean> {
		return hasAccess(await this.ensure(organizationId), this.deps.clock.now());
	}
}
