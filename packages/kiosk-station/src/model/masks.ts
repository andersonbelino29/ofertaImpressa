import { normalizeMobile } from "@offer-hub/kernel";

export const NAME_MAX = 40;
export const NAME_MIN = 3;
export const PHONE_DIGITS = 11;

/** `48999991234` → `(48) 99999-1234`; partial input is masked as typed. */
export function maskWhatsapp(raw: string): string {
	const d = raw.replace(/\D/g, "").slice(0, PHONE_DIGITS);
	if (d.length === 0) return "";
	if (d.length <= 2) return `(${d}`;
	if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
	return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function appendDigit(digits: string, digit: string): string {
	if (!/^\d$/.test(digit) || digits.length >= PHONE_DIGITS) return digits;
	return digits + digit;
}

export function backspace(value: string): string {
	return value.slice(0, -1);
}

/** A mobile WhatsApp: 11 digits, DDD + 9. */
export function isValidWhatsapp(digits: string): boolean {
	return digits.length === PHONE_DIGITS && normalizeMobile(digits) === digits;
}

/** Appends a letter or a space (never leading nor doubled), up to 40 chars. */
export function appendNameChar(name: string, char: string): string {
	if (name.length >= NAME_MAX) return name;
	if (char === " ") {
		if (name.length === 0 || name.endsWith(" ")) return name;
		return `${name} `;
	}
	if (char.length !== 1) return name;
	return name + char;
}

export function isValidName(name: string): boolean {
	const trimmed = name.trim();
	return trimmed.length >= NAME_MIN && trimmed.length <= NAME_MAX;
}

/** Everything the FORM needs before recording a `yes`. */
export function canSubmitForm(form: {
	name: string;
	phone: string;
	consent: boolean;
}): boolean {
	return isValidName(form.name) && isValidWhatsapp(form.phone) && form.consent;
}
