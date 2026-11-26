import { addDays } from "@offer-hub/kernel";
import { ApiError } from "@/lib/api/api-error";
import type { SysmoPromotion } from "./types";

/** A Sysmo promotion with its review state. */
export type SysmoEntry = SysmoPromotion & { key: string; selected: boolean };

export function sysmoEntries(
	promotions: readonly SysmoPromotion[],
): SysmoEntry[] {
	return promotions.map((promotion, index) => ({
		...promotion,
		key: `sysmo-${promotion.externalCode}-${index}`,
		selected: true,
	}));
}

/** Today and the next 7 days. */
export const defaultSysmoPeriod = (today: string) => ({
	from: today,
	to: addDays(today, 7),
});

const NOT_CONFIGURED = new Set([
	"erp_not_configured",
	"erp_disabled",
	"erp_no_stores",
]);

/** The import failed because Configurações › Integrações is incomplete. */
export function needsSysmoSetup(error: unknown): boolean {
	return error instanceof ApiError && NOT_CONFIGURED.has(error.code);
}
