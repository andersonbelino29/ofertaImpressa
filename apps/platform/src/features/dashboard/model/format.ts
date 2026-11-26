import type { Variation } from "./types";

const integer = new Intl.NumberFormat("pt-BR");
const oneDecimal = new Intl.NumberFormat("pt-BR", {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1,
});

/** `1.234` (pt-BR grouping). */
export function formatInt(value: number): string {
	return integer.format(value);
}

/** `12,5%` — one decimal, comma. */
export function formatPercent(value: number): string {
	return `${oneDecimal.format(value)}%`;
}

/** `—` when there is no rate (no impressions / incomplete flow). */
export function formatOptionalPercent(value: number | null): string {
	return value === null ? "—" : formatPercent(value);
}

export type VariationTone = "up" | "down" | "neutral";

/**
 * "↑ 12,5%" / "↓ 3,0%" (red) / "Novo movimento" / "Sem variação" /
 * "Estado atual".
 */
export function variationLabel(variation: Variation): {
	text: string;
	tone: VariationTone;
} {
	switch (variation.kind) {
		case "up":
			return { text: `↑ ${formatPercent(variation.percent)}`, tone: "up" };
		case "down":
			return { text: `↓ ${formatPercent(variation.percent)}`, tone: "down" };
		case "new":
			return { text: "Novo movimento", tone: "up" };
		case "current":
			return { text: "Estado atual", tone: "neutral" };
		default:
			return { text: "Sem variação", tone: "neutral" };
	}
}

/** `27/10` of a `YYYY-MM-DD`. */
export function formatDayMonth(day: string): string {
	return `${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

/** `27/10/2026` of a `YYYY-MM-DD`. */
export function formatDate(day: string): string {
	return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
}

const longDate = new Intl.DateTimeFormat("pt-BR", {
	timeZone: "UTC",
	day: "numeric",
	month: "long",
	year: "numeric",
});

/** `27 de outubro de 2026`. */
export function formatLongDate(day: string): string {
	return longDate.format(new Date(`${day}T12:00:00Z`));
}

const clock = new Intl.DateTimeFormat("pt-BR", {
	timeZone: "America/Sao_Paulo",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
});

/** `08:10:21` (Brasília). */
export function formatClock(at: Date | number): string {
	return clock.format(at);
}

const dateTime = new Intl.DateTimeFormat("pt-BR", {
	timeZone: "America/Sao_Paulo",
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

/** `27/10/2026, 08:10` (Brasília). */
export function formatDateTime(iso: string): string {
	return dateTime.format(new Date(iso));
}

/** `06h`. */
export function formatHour(hour: number): string {
	return `${String(hour).padStart(2, "0")}h`;
}

export const WEEKDAYS_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const WEEKDAYS_LONG = [
	"Segunda",
	"Terça",
	"Quarta",
	"Quinta",
	"Sexta",
	"Sábado",
	"Domingo",
];

/** `part ÷ total × 100` (0 without a total). */
export function share(part: number, total: number): number {
	return total === 0 ? 0 : (part / total) * 100;
}
