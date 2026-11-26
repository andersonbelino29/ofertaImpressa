import type { KioskOrientation, LayoutStyle } from "@offer-hub/kiosks";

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
