import type {
	AnalyticsEvents,
	JourneyFact,
	KioskRef,
	NewContactFact,
	StoreRef,
} from "../core/ports";
import { createAnalyticsModule } from "../module";
import {
	FakeContactDirectory,
	FakeKioskDirectory,
	FakeOfferCatalog,
	FakeStoreLookup,
	FixedClock,
	InMemoryUnitOfWork,
	RecordingEventPublisher,
} from "./in-memory";

export const ORG_A = "0190a000-0000-7000-8000-00000000000a";
export const ORG_B = "0190a000-0000-7000-8000-00000000000b";

/** 12:00 in Brasília on 2026-11-10 (a Tuesday). */
export const NOW = "2026-11-10T15:00:00.000Z";
export const TODAY = "2026-11-10";

/** Deterministic uuid v7-shaped ids: `id(1)`, `id(2)`… */
export function id(n: number, prefix = "0190b000"): string {
	return `${prefix}-0000-7000-8000-${String(n).padStart(12, "0")}`;
}

/** Instant at `HH:MM` Brasília time of a `YYYY-MM-DD` day. */
export function at(day: string, time = "12:00"): Date {
	return new Date(`${day}T${time}:00.000-03:00`);
}

export function storeRef(
	n: number,
	overrides: Partial<StoreRef> = {},
): StoreRef {
	return {
		id: id(n, "0190c000"),
		name: `Loja ${n}`,
		status: "active",
		primaryColor: "#078738",
		logoUrl: null,
		city: "São Paulo",
		state: "SP",
		...overrides,
	};
}

export function kioskRef(
	n: number,
	storeId: string,
	overrides: Partial<KioskRef> = {},
): KioskRef {
	return {
		id: id(n, "0190d000"),
		storeId,
		name: `Totem ${n}`,
		code: null,
		status: "active",
		lastSeenAt: null,
		...overrides,
	};
}

let journeySeq = 0;
export function journey(
	storeId: string,
	requestedAt: Date,
	overrides: Partial<JourneyFact> = {},
): JourneyFact {
	journeySeq += 1;
	return {
		id: id(journeySeq, "0190e000"),
		storeId,
		kioskId: null,
		origin: "station",
		requestedAt,
		choice: null,
		contactId: null,
		newContact: false,
		...overrides,
	};
}

let contactSeq = 0;
export function contact(
	storeId: string,
	createdAt: Date,
	overrides: Partial<NewContactFact> = {},
): NewContactFact {
	contactSeq += 1;
	return {
		id: id(contactSeq, "0190f000"),
		storeId,
		source: "kiosk",
		createdAt,
		...overrides,
	};
}

/** A `yes` journey that created `contact` (same store/time). */
export function acceptedJourney(
	created: NewContactFact,
	overrides: Partial<JourneyFact> = {},
): JourneyFact {
	return journey(created.storeId, created.createdAt, {
		choice: "yes",
		contactId: created.id,
		newContact: true,
		...overrides,
	});
}

/** The analytics module on in-memory storage and fake neighbours. */
export function createTestAnalytics(now: string = NOW) {
	const clock = new FixedClock(now);
	const events = new RecordingEventPublisher<AnalyticsEvents>();
	const uow = new InMemoryUnitOfWork();
	const stores = new FakeStoreLookup();
	const kiosks = new FakeKioskDirectory();
	const contacts = new FakeContactDirectory();
	const offers = new FakeOfferCatalog();
	const module = createAnalyticsModule({
		uow,
		events,
		clock,
		stores,
		kiosks,
		contacts,
		offers,
	});
	return { ...module, clock, events, uow, stores, kiosks, contacts, offers };
}

export type TestAnalytics = ReturnType<typeof createTestAnalytics>;
