import type { JourneyChoice, JourneyOrigin } from "./journeys/journey";
import type { KioskStatus } from "./kiosks/kiosk";
import type { UnitOfWork } from "./ports";

export type KioskSummary = {
	id: string;
	storeId: string;
	name: string;
	code: string | null;
	status: KioskStatus;
	lastSeenAt: Date | null;
};

export type JourneyFact = {
	id: string;
	storeId: string;
	kioskId: string | null;
	origin: JourneyOrigin;
	requestedAt: Date;
	choice: JourneyChoice | null;
	contactId: string | null;
	newContact: boolean;
};

/** What kiosks offers to analytics and store-network (area-contracts.md). */
export interface KioskDirectory {
	listKiosks(
		organizationId: string,
		storeIds?: string[],
	): Promise<KioskSummary[]>;
	journeyFacts(
		organizationId: string,
		query: {
			from: Date;
			to: Date;
			storeIds?: string[];
			origin?: "station" | "simulation";
		},
	): Promise<JourneyFact[]>;
	/** Kiosks plus journeys of the store: anything > 0 blocks deleting the store. */
	countByStore(organizationId: string, storeId: string): Promise<number>;
}

export function createKioskDirectory(uow: UnitOfWork): KioskDirectory {
	const repos = uow.repos;
	return {
		async listKiosks(organizationId, storeIds) {
			if (storeIds && storeIds.length === 0) return [];
			const kiosks = await repos.kiosks.listAll(organizationId, storeIds);
			return kiosks.map((kiosk) => ({
				id: kiosk.id,
				storeId: kiosk.storeId,
				name: kiosk.name,
				code: kiosk.code,
				status: kiosk.status,
				lastSeenAt: kiosk.lastSeenAt,
			}));
		},
		async journeyFacts(organizationId, query) {
			if (query.storeIds && query.storeIds.length === 0) return [];
			const journeys = await repos.journeys.facts(organizationId, query);
			return journeys.map((journey) => ({
				id: journey.id,
				storeId: journey.storeId,
				kioskId: journey.kioskId,
				origin: journey.origin,
				requestedAt: journey.requestedAt,
				choice: journey.choice,
				contactId: journey.contactId,
				newContact: journey.newContact,
			}));
		},
		async countByStore(organizationId, storeId) {
			const [kiosks, journeys] = await Promise.all([
				repos.kiosks.countByStore(organizationId, storeId),
				repos.journeys.countByStore(organizationId, storeId),
			]);
			return kiosks + journeys;
		},
	};
}
