import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { AnalyticsRepositories, UnitOfWork } from "../core/ports";
import { createStoreFlowRepository } from "./repositories/store-flow.repository";

export function createRepositories(db: Database): AnalyticsRepositories {
	return { flows: createStoreFlowRepository(db) };
}

export const UOW_SPAN = "analytics.uow";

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
