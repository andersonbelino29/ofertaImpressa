import type {
	Clock,
	FieldChanges,
	EventPublisher as KernelEventPublisher,
	Page,
	PageResult,
	SortDirection,
} from "@offer-hub/kernel";
import type {
	Journey,
	JourneyChoice,
	JourneyOrigin,
	JourneyPatch,
} from "./journeys/journey";
import type {
	Kiosk,
	KioskPatch,
	KioskStatus,
	LicensePlan,
	NewKiosk,
	PaymentMethod,
} from "./kiosks/kiosk";
import type { KioskLayout, NewKioskLayout } from "./layouts/layout";
import type { Installation, PairingCode } from "./stations/station";

export type { Clock, FieldChanges, Page, PageResult, SortDirection };

// ── Repositories ────────────────────────────────────────────────────────────

export const KIOSK_SORT_FIELDS = ["name", "createdAt", "status"] as const;
export type KioskSortField = (typeof KIOSK_SORT_FIELDS)[number];
export type KioskSort = { field: KioskSortField; direction: SortDirection };

export type KioskFilter = {
	search?: string;
	status?: KioskStatus[];
	storeIds?: string[];
};

export type KioskStatusCounts = Record<KioskStatus, number>;

export interface KioskRepository {
	findById(organizationId: string, id: string): Promise<Kiosk | null>;
	/** License codes are unique across every organization. */
	codeExists(code: string): Promise<boolean>;
	list(
		organizationId: string,
		filter: KioskFilter,
		sort: KioskSort,
		page: Page,
	): Promise<PageResult<Kiosk>>;
	/** Every kiosk (by name), optionally of some stores. */
	listAll(organizationId: string, storeIds?: string[]): Promise<Kiosk[]>;
	countByStatus(organizationId: string): Promise<KioskStatusCounts>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
	insert(kiosk: NewKiosk): Promise<Kiosk>;
	update(organizationId: string, id: string, patch: KioskPatch): Promise<Kiosk>;
	delete(organizationId: string, id: string): Promise<void>;
}

export interface LayoutRepository {
	/** `kioskId = null` → the store default row. */
	find(
		organizationId: string,
		storeId: string,
		kioskId: string | null,
	): Promise<KioskLayout | null>;
	upsert(layout: NewKioskLayout): Promise<KioskLayout>;
}

export interface PairingCodeRepository {
	/** Global lookup: the device knows only the code. */
	findByHash(codeHash: string): Promise<PairingCode | null>;
	/** One per kiosk: replaces the previous code (and clears `usedAt`). */
	upsert(code: PairingCode): Promise<PairingCode>;
	markUsed(organizationId: string, kioskId: string, at: Date): Promise<void>;
	delete(organizationId: string, kioskId: string): Promise<void>;
}

export interface InstallationRepository {
	findByKiosk(
		organizationId: string,
		kioskId: string,
	): Promise<Installation | null>;
	/** Global lookup: station calls carry only the installation id and secret. */
	findByInstallationId(installationId: string): Promise<Installation | null>;
	insert(installation: Installation): Promise<Installation>;
	touch(
		organizationId: string,
		kioskId: string,
		at: Date,
		appVersion: string,
	): Promise<void>;
	delete(organizationId: string, kioskId: string): Promise<void>;
}

export type JourneyFactsQuery = {
	from: Date;
	to: Date;
	storeIds?: string[];
	origin?: JourneyOrigin;
};

export interface JourneyRepository {
	findById(organizationId: string, id: string): Promise<Journey | null>;
	insert(journey: Journey): Promise<Journey>;
	update(
		organizationId: string,
		id: string,
		patch: JourneyPatch,
	): Promise<Journey>;
	/** `requestedAt` in [from, to], oldest first. */
	facts(organizationId: string, query: JourneyFactsQuery): Promise<Journey[]>;
	countByStore(organizationId: string, storeId: string): Promise<number>;
}

export type KiosksRepositories = {
	kiosks: KioskRepository;
	layouts: LayoutRepository;
	pairingCodes: PairingCodeRepository;
	installations: InstallationRepository;
	journeys: JourneyRepository;
};

export interface UnitOfWork {
	readonly repos: KiosksRepositories;
	run<T>(work: (repos: KiosksRepositories) => Promise<T>): Promise<T>;
}

// ── Events ──────────────────────────────────────────────────────────────────

export type KiosksEvents = {
	"kiosk.created": { kioskId: string; storeId: string };
	"kiosk.updated": { kioskId: string; changes: FieldChanges };
	"kiosk.activated": {
		kioskId: string;
		storeId: string;
		plan: LicensePlan;
		paymentMethod: PaymentMethod;
	};
	"kiosk.status_changed": {
		kioskId: string;
		from: KioskStatus;
		to: KioskStatus;
	};
	"kiosk.deleted": { kioskId: string };
	"kiosk.installation_activated": { kioskId: string; installationId: string };
	"kiosk.installation_released": { kioskId: string };
	"journey.recorded": {
		journeyId: string;
		storeId: string;
		kioskId: string | null;
		origin: JourneyOrigin;
	};
	"journey.answered": {
		journeyId: string;
		storeId: string;
		kioskId: string | null;
		origin: JourneyOrigin;
		choice: JourneyChoice;
		contactId: string | null;
		newContact: boolean;
	};
};

export type KiosksEventType = keyof KiosksEvents;
export type EventPublisher = KernelEventPublisher<KiosksEvents>;

// ── Other areas (only what kiosks uses, structurally compatible) ────────────

/** store-network `StoreSummary` (area-contracts.md). */
export type StoreSummary = {
	id: string;
	companyId: string;
	name: string;
	legalName: string;
	slug: string;
	status: "active" | "inactive";
	primaryColor: string;
	secondaryColor: string;
	logoUrl: string | null;
	timezone: string;
	city: string | null;
	state: string | null;
};

/** store-network directory. */
export interface StoreLookup {
	findStore(
		organizationId: string,
		storeId: string,
	): Promise<StoreSummary | null>;
}

/** promotions `PrintableItem`. */
export type PrintableItem = {
	description: string;
	category: string;
	priceCents: number;
	unit: string;
};

/** promotions `PrintableOffers`. */
export type PrintableOffers = {
	promotions: number;
	items: PrintableItem[];
	categories: { name: string; items: number }[];
	receiptHtml: string;
	fingerprint: string;
};

/** promotions catalog. */
export interface OfferSource {
	printableOffers(
		organizationId: string,
		storeId: string,
		date: string,
		paperWidth: 58 | 80,
	): Promise<PrintableOffers>;
}

/** crm `RegisterFromKioskInput`. */
export type RegisterFromKioskInput = {
	storeId: string;
	name: string;
	whatsapp: string;
	consent: true;
	source: "kiosk" | "simulation";
};

/** crm contacts. */
export interface ContactRegistrar {
	/** Existing non-deleted contact of the same store → `created: false`. */
	registerFromKiosk(
		organizationId: string,
		input: RegisterFromKioskInput,
	): Promise<{ contactId: string; created: boolean }>;
}

/** billing: may the account operate (trial or plan in good standing)? */
export interface AccountAccess {
	hasAccess(organizationId: string): Promise<boolean>;
}
