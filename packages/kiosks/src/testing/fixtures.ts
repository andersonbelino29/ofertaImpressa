import { FixedClock, RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { randomUUIDv7 } from "bun";
import type { Journey } from "../core/journeys/journey";
import type { Kiosk, NewKiosk } from "../core/kiosks/kiosk";
import type { NewKioskLayout } from "../core/layouts/layout";
import type { KiosksEvents, UnitOfWork } from "../core/ports";
import { createKiosksModule, type KiosksDeps } from "../module";
import {
	FakeAccountAccess,
	FakeContactRegistrar,
	FakeOfferSource,
	FakeStoreLookup,
} from "./fakes";
import { InMemoryUnitOfWork } from "./in-memory";

export const BASE_TIME = Date.parse("2025-08-01T12:00:00.000Z");

export function newKiosk(
	organizationId: string,
	overrides: Partial<NewKiosk> = {},
): NewKiosk {
	const at = new Date(BASE_TIME);
	return {
		organizationId,
		storeId: randomUUIDv7(),
		name: "Totem Entrada",
		code: null,
		status: "pending_activation",
		licensePlan: null,
		paymentMethod: null,
		activatedAt: null,
		printerModel: "Epson TM-T20X",
		screenInches: 15.6,
		orientation: "vertical",
		paperWidth: 80,
		lastSeenAt: null,
		createdAt: at,
		updatedAt: at,
		...overrides,
	};
}

export function newLayout(
	organizationId: string,
	storeId: string,
	overrides: Partial<NewKioskLayout> = {},
): NewKioskLayout {
	return {
		organizationId,
		storeId,
		kioskId: null,
		style: "classic",
		title: "OFERTAS DO DIA",
		message: "Confira as ofertas que preparamos para você.",
		buttonLabel: "IMPRIMIR OFERTAS",
		primaryColor: "#078738",
		secondaryColor: "#0bb34b",
		logoUrl: null,
		updatedAt: new Date(BASE_TIME),
		...overrides,
	};
}

export function newJourney(
	organizationId: string,
	overrides: Partial<Journey> = {},
): Journey {
	return {
		id: randomUUIDv7(),
		organizationId,
		storeId: randomUUIDv7(),
		kioskId: null,
		origin: "station",
		requestedAt: new Date(BASE_TIME),
		choice: null,
		answeredAt: null,
		contactId: null,
		newContact: false,
		categories: [{ name: "Açougue", items: 2 }],
		printStatus: null,
		printStatusAt: null,
		...overrides,
	};
}

/** 64 lowercase hex chars, as the device generates. */
export function stationSecret(seed = "a"): string {
	return seed.repeat(64).slice(0, 64);
}

/** Sequential generators: `codes("A1B2C3D4E5", …)` returns them in order. */
export function sequence(...values: string[]): () => string {
	let i = 0;
	return () => {
		const value = values[Math.min(i, values.length - 1)];
		i += 1;
		return value as string;
	};
}

export type KiosksTestbed = ReturnType<typeof createKiosksTestbed>;

/** The whole area on fakes: services, ports and an active store. */
export function createKiosksTestbed(
	options: { uow?: UnitOfWork } & Partial<
		Pick<KiosksDeps, "generateKioskCode" | "generatePairingCode">
	> = {},
) {
	const uow = options.uow ?? new InMemoryUnitOfWork();
	const events = new RecordingEventPublisher<KiosksEvents>();
	const clock = new FixedClock("2025-08-01T15:00:00.000Z");
	const stores = new FakeStoreLookup();
	const offers = new FakeOfferSource();
	const contacts = new FakeContactRegistrar();
	const access = new FakeAccountAccess();
	const module = createKiosksModule({
		uow,
		events,
		clock,
		stores,
		offers,
		contacts,
		access,
		generateKioskCode: options.generateKioskCode,
		generatePairingCode: options.generatePairingCode,
	});
	const organizationId = randomUUIDv7();
	const store = stores.add(organizationId);

	/** Creates a kiosk and activates it (license), returning the active kiosk. */
	async function activeKiosk(
		overrides: Record<string, unknown> = {},
	): Promise<Kiosk> {
		const kiosk = await module.kiosks.create(organizationId, {
			storeId: store.id,
			name: "Totem Entrada",
			...overrides,
		});
		return module.kiosks.activate(organizationId, kiosk.id, {
			plan: "monthly",
			paymentMethod: "pix",
		});
	}

	return {
		uow,
		events,
		clock,
		stores,
		offers,
		contacts,
		access,
		module,
		organizationId,
		store,
		activeKiosk,
	};
}
