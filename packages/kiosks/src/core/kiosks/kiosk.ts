import { DomainError } from "@offer-hub/kernel";

export const KIOSK_STATUSES = [
	"pending_activation",
	"active",
	"inactive",
] as const;
export type KioskStatus = (typeof KIOSK_STATUSES)[number];

export const PRINTER_MODELS = [
	"Epson TM-T20X",
	"Elgin i9",
	"Bematech MP-4200 TH",
] as const;
export type PrinterModel = (typeof PRINTER_MODELS)[number];

export const KIOSK_ORIENTATIONS = ["vertical", "horizontal"] as const;
export type KioskOrientation = (typeof KIOSK_ORIENTATIONS)[number];

export const PAPER_WIDTHS = [58, 80] as const;
export type PaperWidth = (typeof PAPER_WIDTHS)[number];

export const LICENSE_PLANS = ["monthly", "annual"] as const;
export type LicensePlan = (typeof LICENSE_PLANS)[number];

export const PAYMENT_METHODS = ["pix", "credit_card", "debit_card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const KIOSK_DEFAULTS = {
	printerModel: "Epson TM-T20X" as PrinterModel,
	screenInches: 15.6,
	orientation: "vertical" as KioskOrientation,
	paperWidth: 80 as PaperWidth,
};

/** A Totem: the device in a store that prints the day's offers. */
export type Kiosk = {
	id: string;
	organizationId: string;
	storeId: string;
	name: string;
	/** License code (10 uppercase hex chars), only after activation. */
	code: string | null;
	status: KioskStatus;
	licensePlan: LicensePlan | null;
	paymentMethod: PaymentMethod | null;
	activatedAt: Date | null;
	printerModel: PrinterModel;
	screenInches: number;
	orientation: KioskOrientation;
	paperWidth: PaperWidth;
	lastSeenAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

export type NewKiosk = Omit<Kiosk, "id">;
export type KioskPatch = Partial<
	Omit<Kiosk, "id" | "organizationId" | "createdAt">
>;

export const KIOSK_CODE_LENGTH = 10;

/** `bytes` random bytes → uppercase hex (2 chars per byte). */
export function randomHex(bytes: number): string {
	const buffer = new Uint8Array(bytes);
	crypto.getRandomValues(buffer);
	return Array.from(buffer, (b) => b.toString(16).padStart(2, "0"))
		.join("")
		.toUpperCase();
}

/** Permanent license code of a kiosk: 10 uppercase hex chars. */
export function generateKioskCode(): string {
	return randomHex(KIOSK_CODE_LENGTH / 2);
}

/**
 * Status changes outside activation: only `active ↔ inactive`. A kiosk waiting
 * for activation becomes active only through the license (`activate`).
 */
export function canChangeKioskStatus(
	from: KioskStatus,
	to: KioskStatus,
): boolean {
	return (
		(from === "active" && to === "inactive") ||
		(from === "inactive" && to === "active")
	);
}

/** Only a kiosk that was never activated can be deleted; otherwise inactivate it. */
export function canDeleteKiosk(status: KioskStatus): boolean {
	return status === "pending_activation";
}

export function kioskNotFound(id: string): DomainError {
	return new DomainError("not_found", "Totem não encontrado.", {
		details: { entity: "kiosk", id },
		fix: "Confira o Totem selecionado.",
	});
}
