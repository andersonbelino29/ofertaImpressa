import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { BillingRepositories, UnitOfWork } from "../core/ports";
import { createSubscriptionRepository } from "./repositories/subscription.repository";

export function createRepositories(db: Database): BillingRepositories {
	return { subscriptions: createSubscriptionRepository(db) };
}

export const UOW_SPAN = "billing.uow";

export function createUnitOfWork(db: Database): UnitOfWork {
	return {
		repos: createRepositories(db),
		run(work) {
			return span(UOW_SPAN, () =>
				db.transaction((tx) => work(createRepositories(tx))),
			);
		},
	};
}
