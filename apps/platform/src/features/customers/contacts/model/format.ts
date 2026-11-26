import { maskPhone } from "@offer-hub/kernel";
import { formatPhone } from "@/lib/br";

/** `2026-10-27T…` → `27/10/2026` (Brasília). */
export function formatDate(iso: string, locale = "pt-BR") {
	return new Intl.DateTimeFormat(locale, {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		timeZone: "America/Sao_Paulo",
	}).format(new Date(iso));
}

/** `27/10/2026 14:05` (Brasília). */
export function formatDateTime(iso: string, locale = "pt-BR") {
	return new Intl.DateTimeFormat(locale, {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "America/Sao_Paulo",
	}).format(new Date(iso));
}

/** `14:05` for chat bubbles (Brasília). */
export function formatTime(iso: string, locale = "pt-BR") {
	return new Intl.DateTimeFormat(locale, {
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "America/Sao_Paulo",
	}).format(new Date(iso));
}

/** Stored digits → `(48) 99912-3456`. */
export function formatWhatsapp(digits: string) {
	return maskPhone(digits);
}

/**
 * Mask while typing, as in the MVP: a pasted `+55` is dropped and at most
 * 11 digits are kept.
 */
export function maskWhatsappInput(value: string) {
	let digits = value.replace(/\D/g, "");
	if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
	return formatPhone(digits.slice(0, 11));
}

/** `x.x%` with a dot, as on the MVP cards; `0.0%` when the base is empty. */
export function formatPercent(count: number, total: number) {
	return formatRate(total ? (count / total) * 100 : 0);
}

/** A percentage already in 0–100 (as the API sends it): `44.4` → `44,4%`. */
export function formatRate(percent: number) {
	return `${percent.toFixed(1).replace(".", ",")}%`;
}

/** 0–100 for progress bars. */
export function shareOf(count: number, total: number) {
	if (!total) return 0;
	return Math.min(100, Math.round((count / total) * 100));
}

/** First letters of the first and last names, for avatars. */
export function initials(name: string) {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.[0] ?? "";
	const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
	return (first + last).toUpperCase();
}
