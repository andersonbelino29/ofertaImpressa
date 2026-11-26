import { DashboardService } from "./core/dashboard/dashboard.service";
import { PerformanceService } from "./core/performance/performance.service";
import type {
	Clock,
	ContactDirectory,
	EventPublisher,
	KioskDirectory,
	OfferCatalog,
	StoreLookup,
	UnitOfWork,
} from "./core/ports";
import { StoreFlowService } from "./core/store-flow/store-flow.service";

export type AnalyticsDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** store-network `StoreDirectory`. */
	stores: StoreLookup;
	/** kiosks `KioskDirectory` (`listKiosks`, `journeyFacts`). */
	kiosks: KioskDirectory;
	/** crm `ContactDirectory` (`newContacts`, `baseCount`). */
	contacts: ContactDirectory;
	/** promotions `OfferCatalog` (`activeSummary`). */
	offers: OfferCatalog;
};

export function createAnalyticsModule(deps: AnalyticsDeps) {
	return {
		storeFlows: new StoreFlowService(deps),
		dashboard: new DashboardService(deps),
		performance: new PerformanceService(deps),
	};
}

export type AnalyticsModule = ReturnType<typeof createAnalyticsModule>;
