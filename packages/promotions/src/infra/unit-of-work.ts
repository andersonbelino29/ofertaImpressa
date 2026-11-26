import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { PromotionsRepositories, UnitOfWork } from "../core/ports";
import { createPromotionRepository } from "./repositories/promotion.repository";

export function createRepositories(db: Database): PromotionsRepositories {
	return { promotions: createPromotionRepository(db) };
}

export const UOW_SPAN = "promotions.uow";

export function createUnitOfWork(db: Database): UnitOfWork {
	return {
		repos: createRepositories(db),
		run(work) {
			return span(UOW_SPAN, () =>
				db.transaction((tx) => work(createRepositories(tx as Database))),
			);
		},
	};
}
