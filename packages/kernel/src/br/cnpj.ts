const WEIGHTS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const WEIGHTS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** 12 alphanumeric positions (root + order) and 2 numeric check digits. */
const CNPJ = /^[A-Z0-9]{12}\d{2}$/;

/** Value of a position in the check-digit sum: ASCII code − 48 (`0`–`9` → 0–9, `A` → 17 … `Z` → 42). */
const charValue = (char: string) => char.charCodeAt(0) - 48;

function checkDigit(chars: string[], weights: number[]): number {
	const sum = weights.reduce(
		(acc, w, i) => acc + w * charValue(chars[i] ?? "0"),
		0,
	);
	const rest = sum % 11;
	return rest < 2 ? 0 : 11 - rest;
}

/**
 * Normalizes a CNPJ — numeric or the alphanumeric format the Receita Federal
 * issues from July 2026 — to its 14 characters (mask removed, upper case) when
 * the check digits are right; `null` otherwise. All-equal characters are rejected.
 */
export function normalizeCnpj(raw: string): string | null {
	const value = raw.replace(/[.\-/\s]/g, "").toUpperCase();
	if (!CNPJ.test(value)) return null;
	if (/^(.)\1{13}$/.test(value)) return null;
	const chars = [...value];
	const first = checkDigit(chars, WEIGHTS_1);
	const second = checkDigit(chars, WEIGHTS_2);
	return Number(chars[12]) === first && Number(chars[13]) === second
		? value
		: null;
}

/** `12ABC34501DE35` → `12.ABC.345/01DE-35` (also numeric ones). */
export function formatCnpj(value: string): string {
	return value.replace(
		/^([A-Z0-9]{2})([A-Z0-9]{3})([A-Z0-9]{3})([A-Z0-9]{4})(\d{2})$/,
		"$1.$2.$3/$4-$5",
	);
}
