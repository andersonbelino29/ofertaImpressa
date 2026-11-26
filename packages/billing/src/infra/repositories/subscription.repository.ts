import type { Database } from "@offer-hub/db";
import { subscriptions } from "@offer-hub/db/schema/billing";
import { eq } from "drizzle-orm";
import type { SubscriptionRepository } from "../../core/ports";
import type { Subscription } from "../../core/subscriptions/subscription";

type Row = typeof subscriptions.$inferSelect;

export function toSubscription(row: Row): Subscription {
	return {
		organizationId: row.organizationId,
		plan: row.plan,
		status: row.status,
		trialEndsAt: row.trialEndsAt,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	};
}

export function createSubscriptionRepository(
	db: Database,
): SubscriptionRepository {
	const find = async (organizationId: string) => {
		const [row] = await db
			.select()
			.from(subscriptions)
			.where(eq(subscriptions.organizationId, organizationId));
		return row ? toSubscription(row) : null;
	};
	return {
		find,
		async insertIfAbsent(subscription) {
			const [row] = await db
				.insert(subscriptions)
				.values(subscription)
				.onConflictDoNothing({ target: subscriptions.organizationId })
				.returning();
			if (row) return { subscription: toSubscription(row), created: true };
			const stored = await find(subscription.organizationId);
			return { subscription: stored as Subscription, created: false };
		},
	};
}
