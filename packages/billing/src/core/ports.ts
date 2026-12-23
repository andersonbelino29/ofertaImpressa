import type {
	Clock,
	EventPublisher as KernelEventPublisher,
} from "@offer-hub/kernel";
import type {
	Subscription,
	SubscriptionPlan,
} from "./subscriptions/subscription";

export type { Clock };

export interface SubscriptionRepository {
	find(organizationId: string): Promise<Subscription | null>;
	/** Every subscription (ops / internal admin). */
	list(): Promise<Subscription[]>;
	/**
	 * Inserts unless the organization already has one (concurrent first
	 * accesses): returns the row that is stored and whether it was created.
	 */
	insertIfAbsent(
		subscription: Subscription,
	): Promise<{ subscription: Subscription; created: boolean }>;
	/** Replaces the row; creates it when the organization had none. */
	save(subscription: Subscription): Promise<Subscription>;
}

export type BillingRepositories = { subscriptions: SubscriptionRepository };

export interface UnitOfWork {
	readonly repos: BillingRepositories;
	run<T>(work: (repos: BillingRepositories) => Promise<T>): Promise<T>;
}

export type BillingEvents = {
	"subscription.trial_started": {
		plan: SubscriptionPlan;
		trialEndsAt: string | null;
	};
};

export type EventPublisher = KernelEventPublisher<BillingEvents>;
