import { normalizeMobile } from "@offer-hub/kernel";

export const JOURNEY_ORIGINS = ["station", "simulation"] as const;
export type JourneyOrigin = (typeof JOURNEY_ORIGINS)[number];

/** SIM / NÃO / JÁ SOU CADASTRADO */
export const JOURNEY_CHOICES = ["yes", "no", "registered"] as const;
export type JourneyChoice = (typeof JOURNEY_CHOICES)[number];

export const PRINT_STATUSES = ["submitted", "failed", "unknown"] as const;
export type PrintStatus = (typeof PRINT_STATUSES)[number];

export type JourneyCategory = { name: string; items: number };

/** One tap on the Totem that ends in a print request, with the answer. */
export type Journey = {
	id: string;
	organizationId: string;
	storeId: string;
	kioskId: string | null;
	origin: JourneyOrigin;
	requestedAt: Date;
	choice: JourneyChoice | null;
	answeredAt: Date | null;
	contactId: string | null;
	newContact: boolean;
	categories: JourneyCategory[];
	printStatus: PrintStatus | null;
	printStatusAt: Date | null;
};

export type JourneyPatch = Partial<
	Pick<
		Journey,
		| "choice"
		| "answeredAt"
		| "contactId"
		| "newContact"
		| "printStatus"
		| "printStatusAt"
	>
>;

export const CONTACT_DATA_INVALID = "Confira nome, WhatsApp e consentimento.";

export type ContactData = { name: string; whatsapp: string };

/**
 * `yes` needs a name (3–80 chars), a mobile WhatsApp (11 digits) and consent.
 * Returns the clean data, or `null` when any of them is missing.
 */
export function contactDataOf(input: {
	name?: string | null;
	whatsapp?: string | null;
	consent?: boolean | null;
}): ContactData | null {
	const name = (input.name ?? "").trim().replace(/\s+/g, " ");
	const whatsapp = normalizeMobile(input.whatsapp ?? "");
	if (input.consent !== true) return null;
	if (name.length < 3 || name.length > 80) return null;
	if (!whatsapp) return null;
	return { name, whatsapp };
}

/** The print status only moves forward: once `submitted`, it never goes back. */
export function nextPrintStatus(
	current: PrintStatus | null,
	incoming: PrintStatus,
): PrintStatus {
	if (current === "submitted") return "submitted";
	return incoming;
}

/** The journey belongs to the station (or simulation) that asks about it. */
export function journeyMatches(
	journey: Journey,
	scope: { storeId: string; kioskId: string | null; origin: JourneyOrigin },
): boolean {
	return (
		journey.storeId === scope.storeId &&
		journey.kioskId === scope.kioskId &&
		journey.origin === scope.origin
	);
}
