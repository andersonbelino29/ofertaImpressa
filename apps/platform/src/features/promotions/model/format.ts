import { BRAZIL_TIMEZONE, localDate } from "@offer-hub/kernel";

const brl = new Intl.NumberFormat("pt-BR", {
	style: "currency",
	currency: "BRL",
});
const decimal = new Intl.NumberFormat("pt-BR", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

/** `3999` → `R$ 39,99`. */
export function formatBrl(cents: number): string {
	return brl.format(cents / 100).replace(/ /g, " ");
}

/** Cents → the text of the price field (`39,99`, `1.234,56`); empty for 0. */
export function centsToMask(cents: number): string {
	return cents > 0 ? decimal.format(cents / 100) : "";
}

/** Price field text → cents (digits only: typing `3999` gives `39,99`). */
export function maskToCents(value: string): number {
	const digits = value.replace(/\D/g, "").slice(0, 10);
	return digits ? Number(digits) : 0;
}

/** Re-masks what the user typed: `R$ 39,9` → `3,99`; `39990` → `399,90`. */
export function maskBrl(value: string): string {
	return centsToMask(maskToCents(value));
}

/** `2026-09-16` → `16/09/2026` (empty stays empty). */
export function formatDate(date: string | null | undefined): string {
	if (!date) return "";
	const [year, month, day] = date.slice(0, 10).split("-");
	if (!year || !month || !day) return date;
	return `${day}/${month}/${year}`;
}

const dateTime = new Intl.DateTimeFormat("pt-BR", {
	timeZone: BRAZIL_TIMEZONE,
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
});

/** ISO instant → `16/09/2026 14:05:09` (Brasília). */
export function formatDateTime(iso: string): string {
	return dateTime.format(new Date(iso)).replace(",", "");
}

/** `16/09/2026 até 18/09/2026`. */
export function formatVigencia(startsOn: string, endsOn: string): string {
	return `${formatDate(startsOn)} até ${formatDate(endsOn)}`;
}

/** Today in Brasília (`YYYY-MM-DD`): the date the statuses use. */
export function todayInBrazil(now: Date = new Date()): string {
	return localDate(now);
}
