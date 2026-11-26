import type { Database } from "@offer-hub/db";
import { span } from "@offer-hub/telemetry";
import type { KiosksRepositories, UnitOfWork } from "../core/ports";
import { createJourneyRepository } from "./repositories/journey.repository";
import { createKioskRepository } from "./repositories/kiosk.repository";
import { createLayoutRepository } from "./repositories/layout.repository";
import {
	createInstallationRepository,
	createPairingCodeRepository,
} from "./repositories/station.repository";

export function createRepositories(db: Database): KiosksRepositories {
	return {
		kiosks: createKioskRepository(db),
		layouts: createLayoutRepository(db),
		pairingCodes: createPairingCodeRepository(db),
		installations: createInstallationRepository(db),
		journeys: createJourneyRepository(db),
	};
}

export const UOW_SPAN = "kiosks.uow";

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
