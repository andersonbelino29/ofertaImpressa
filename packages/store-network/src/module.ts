import { CompanyService } from "./core/companies/company.service";
import type {
	Clock,
	EventPublisher,
	StoreReferences,
	UnitOfWork,
} from "./core/ports";
import { createStoreDirectory } from "./core/public-api";
import { StoreService } from "./core/stores/store.service";

export type StoreNetworkDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	references: StoreReferences;
};

export function createStoreNetworkModule(deps: StoreNetworkDeps) {
	return {
		companies: new CompanyService(deps),
		stores: new StoreService(deps),
		directory: createStoreDirectory(deps.uow),
	};
}

export type StoreNetworkModule = ReturnType<typeof createStoreNetworkModule>;
