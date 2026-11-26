import { JourneyService } from "./core/journeys/journey.service";
import { KioskService } from "./core/kiosks/kiosk.service";
import { LayoutService } from "./core/layouts/layout.service";
import type {
	AccountAccess,
	Clock,
	ContactRegistrar,
	EventPublisher,
	OfferSource,
	StoreLookup,
	UnitOfWork,
} from "./core/ports";
import { createKioskDirectory } from "./core/public-api";
import { StationService } from "./core/stations/station.service";

export type KiosksDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	/** store-network directory (`findStore`). */
	stores: StoreLookup;
	/** promotions catalog (`printableOffers`). */
	offers: OfferSource;
	/** crm contacts (`registerFromKiosk`). */
	contacts: ContactRegistrar;
	/** billing (`hasAccess`). */
	access: AccountAccess;
	/** Deterministic generators for tests. */
	generateKioskCode?: () => string;
	generatePairingCode?: () => string;
};

export function createKiosksModule(deps: KiosksDeps) {
	const layouts = new LayoutService(deps);
	return {
		kiosks: new KioskService({ ...deps, generateCode: deps.generateKioskCode }),
		layouts,
		stations: new StationService({ ...deps, layouts }),
		journeys: new JourneyService(deps),
		directory: createKioskDirectory(deps.uow),
	};
}

export type KiosksModule = ReturnType<typeof createKiosksModule>;
