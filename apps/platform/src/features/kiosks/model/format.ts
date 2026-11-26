import type { Kiosk } from "./types";

const DATE_TIME = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "America/Sao_Paulo",
});

const TIME = new Intl.DateTimeFormat("pt-BR", {
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
	timeZone: "America/Sao_Paulo",
});

/** `10/11/2026, 14:05` (Brasília); `null` when there is no date. */
export function formatDateTime(iso: string | null | undefined): string | null {
	if (!iso) return null;
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return null;
	return DATE_TIME.format(date);
}

/** `14:15:09` (Brasília) — validity of a pairing code. */
export function formatTime(iso: string): string {
	return TIME.format(new Date(iso));
}

/** `15.6` → `15,6"`. */
export function formatInches(inches: number): string {
	return `${inches.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}"`;
}

/** Share of `part` in `total`, rounded (0 when there is no total). */
export function percent(part: number, total: number): number {
	return total > 0 ? Math.round((part / total) * 100) : 0;
}

/** Search params of the simulation of a kiosk (or of the store default). */
export function simulationHref(
	storeId: string,
	kioskId?: string | null,
): string {
	const params = new URLSearchParams({ store: storeId });
	if (kioskId) params.set("kiosk", kioskId);
	return `/kiosks/simulate?${params.toString()}`;
}

/** What the card can do with a kiosk, by status. */
export function kioskActions(kiosk: Pick<Kiosk, "status">) {
	return {
		canActivate: kiosk.status === "pending_activation",
		canInactivate: kiosk.status === "active",
		canReactivate: kiosk.status === "inactive",
		canDelete: kiosk.status === "pending_activation",
		canInstall: kiosk.status === "active",
	};
}
