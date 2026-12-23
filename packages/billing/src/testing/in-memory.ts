import type {
	BillingRepositories,
	SubscriptionRepository,
	UnitOfWork,
} from "../core/ports";
import type { Subscription } from "../core/subscriptions/subscription";

export { FixedClock, RecordingEventPublisher } from "@offer-hub/kernel/testing";

export function createInMemorySubscriptionRepository(
	rows = new Map<string, Subscription>(),
): SubscriptionRepository {
	return {
		async find(organizationId) {
			const row = rows.get(organizationId);
			return row ? { ...row } : null;
		},
		async list() {
			return [...rows.values()].map((row) => ({ ...row }));
		},
		async insertIfAbsent(subscription) {
			const stored = rows.get(subscription.organizationId);
			if (stored) return { subscription: { ...stored }, created: false };
			rows.set(subscription.organizationId, { ...subscription });
			return { subscription: { ...subscription }, created: true };
		},
		async save(subscription) {
			const next = { ...subscription };
			rows.set(subscription.organizationId, next);
			return { ...next };
		},
	};
}

export class InMemoryUnitOfWork implements UnitOfWork {
	readonly rows = new Map<string, Subscription>();
	readonly repos: BillingRepositories = {
		subscriptions: createInMemorySubscriptionRepository(this.rows),
	};

	async run<T>(work: (repos: BillingRepositories) => Promise<T>) {
		const draft = new Map(this.rows);
		const result = await work({
			subscriptions: createInMemorySubscriptionRepository(draft),
		});
		this.rows.clear();
		for (const [k, v] of draft) this.rows.set(k, v);
		return result;
	}

	/** Test helper: stores a subscription as-is (status changes have no API yet). */
	put(subscription: Subscription) {
		this.rows.set(subscription.organizationId, { ...subscription });
	}
}
