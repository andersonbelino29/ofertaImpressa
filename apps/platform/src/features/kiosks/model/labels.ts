import {
	KIOSK_ORIENTATIONS,
	KIOSK_STATUSES,
	LAYOUT_STYLES,
	LICENSE_PLANS,
	PAYMENT_METHODS,
	PRINTER_MODELS,
} from "@offer-hub/kiosks";
import type { KioskStatus } from "./types";

export {
	KIOSK_ORIENTATIONS,
	KIOSK_STATUSES,
	LAYOUT_STYLES,
	LICENSE_PLANS,
	PAYMENT_METHODS,
	PRINTER_MODELS,
};

/** Badge variant of each status (Habilitado / Aguardando ativação / Inativo). */
export const STATUS_BADGE: Record<
	KioskStatus,
	"success" | "warning" | "secondary"
> = {
	active: "success",
	pending_activation: "warning",
	inactive: "secondary",
};

export const PAPER_WIDTH_OPTIONS = [80, 58] as const;
