import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { StoreNetworkRepositories, UnitOfWork } from "../core/ports";
import { createCompanyRepository } from "./repositories/company.repository";
import { createStoreRepository } from "./repositories/store.repository";

export function createRepositories(db: Database): StoreNetworkRepositories {
	return {
		companies: createCompanyRepository(db),
		stores: createStoreRepository(db),
	};
}

export const UOW_SPAN = "store_network.uow";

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
