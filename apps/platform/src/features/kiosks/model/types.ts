import type {
	KioskOrientation,
	KioskStatus,
	LayoutStyle,
	LicensePlan,
	PaymentMethod,
	PrinterModel,
} from "@offer-hub/kiosks";

export type {
	KioskOrientation,
	KioskStatus,
	LayoutStyle,
	LicensePlan,
	PaymentMethod,
	PrinterModel,
};

/** `GET /v1/kiosks/:id` (dates as ISO strings). */
export type Kiosk = {
	id: string;
	storeId: string;
	name: string;
	code: string | null;
	status: KioskStatus;
	licensePlan: LicensePlan | null;
	paymentMethod: PaymentMethod | null;
	activatedAt: string | null;
	printerModel: PrinterModel;
	screenInches: number;
	orientation: KioskOrientation;
	paperWidth: 58 | 80;
	lastSeenAt: string | null;
	createdAt: string;
	updatedAt: string;
};

export type KiosksSummary = {
	total: number;
	active: number;
	pendingActivation: number;
	inactive: number;
};

export type Page<T> = { items: T[]; nextCursor: string | null };

export type PairingCode = { code: string; expiresAt: string };

export type Installation = {
	activatedAt: string;
	lastSeenAt: string | null;
	appVersion: string | null;
} | null;

export type ResolvedLayout = {
	style: LayoutStyle;
	title: string;
	message: string;
	buttonLabel: string;
	primaryColor: string;
	secondaryColor: string;
	logoUrl: string | null;
	source: "kiosk" | "store" | "default";
};

/** `GET /v1/kiosk-layouts?storeId&kioskId`. */
export type LayoutView = {
	storeId: string;
	kioskId: string | null;
	layout: ResolvedLayout;
	updatedAt: string | null;
};

/** `PUT /v1/kiosk-layouts` body. */
export type LayoutSaveInput = {
	storeId: string;
	kioskId?: string | null;
	style: LayoutStyle;
	title: string;
	message: string;
	buttonLabel: string;
	primaryColor: string;
	secondaryColor: string;
	logoUrl?: string | null;
};

/** `GET /v1/station/snapshot` and `GET /v1/kiosks/simulation/snapshot`. */
export type StationSnapshot = {
	kiosk: {
		id: string;
		name: string;
		code: string | null;
		paperWidth: 58 | 80;
		orientation: KioskOrientation;
	} | null;
	store: {
		id: string;
		name: string;
		logoUrl: string | null;
		primaryColor: string;
		secondaryColor: string;
	};
	layout: ResolvedLayout;
	offers: {
		promotions: number;
		items: number;
		categories: { name: string; items: number }[];
		fingerprint: string;
	};
	serverTime: string;
};

export type JourneyChoice = "yes" | "no" | "registered";
export type PrintStatus = "submitted" | "failed" | "unknown";

/** `POST /v1/station/journeys` and `POST /v1/kiosks/simulation/journeys`. */
export type RecordedJourney = {
	journeyId: string;
	choice: JourneyChoice;
	newContact: boolean;
	receipt: { html: string; paperWidth: 58 | 80 };
};

export type JourneyInput = {
	id: string;
	choice: JourneyChoice;
	name?: string;
	whatsapp?: string;
	consent?: boolean;
	fingerprint?: string;
};
