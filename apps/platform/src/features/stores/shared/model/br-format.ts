import {
	formatCnpj,
	maskPhone,
	normalizeCnpj,
	normalizePhone,
	normalizeZipCode,
} from "@offer-hub/kernel";

/** Keeps letters and digits (alphanumeric CNPJ), upper case, at most 14. */
function cnpjChars(value: string) {
	return value
		.replace(/[^0-9a-z]/gi, "")
		.toUpperCase()
		.slice(0, 14);
}

/** Progressive mask while typing: `12ABC3` → `12.ABC.3`, complete → `12.ABC.345/01DE-35`. */
export function typeCnpj(value: string): string {
	const c = cnpjChars(value);
	let out = c.slice(0, 2);
	if (c.length > 2) out += `.${c.slice(2, 5)}`;
	if (c.length > 5) out += `.${c.slice(5, 8)}`;
	if (c.length > 8) out += `/${c.slice(8, 12)}`;
	if (c.length > 12) out += `-${c.slice(12, 14)}`;
	return out;
}

/** Progressive phone mask: `(48) 99999-1234` / `(48) 3333-4444`. */
export function typePhone(value: string): string {
	const d = value.replace(/\D/g, "").slice(0, 11);
	if (d.length === 0) return "";
	if (d.length <= 2) return `(${d}`;
	const rest = d.slice(2);
	const split = d.length === 11 ? 5 : 4;
	return rest.length > split
		? `(${d.slice(0, 2)}) ${rest.slice(0, split)}-${rest.slice(split)}`
		: `(${d.slice(0, 2)}) ${rest}`;
}

/** Progressive CEP mask: `01310-100`. */
export function typeZipCode(value: string): string {
	const d = value.replace(/\D/g, "").slice(0, 8);
	return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

/** Display of a stored CNPJ (14 chars) — `—` when missing. */
export function displayCnpj(value: string | null | undefined): string {
	if (!value) return "—";
	return formatCnpj(value);
}

export function displayPhone(value: string | null | undefined): string {
	if (!value) return "—";
	return maskPhone(value);
}

export function displayZipCode(value: string | null | undefined): string {
	if (!value) return "—";
	return typeZipCode(value);
}

/** Masked form value → API value (`null` when empty); invalid values are kept for the server to reject. */
export function cnpjToApi(value: string): string | null {
	const raw = value.trim();
	if (!raw) return null;
	return normalizeCnpj(raw) ?? cnpjChars(raw);
}

export function phoneToApi(value: string): string | null {
	const raw = value.trim();
	if (!raw) return null;
	return normalizePhone(raw) ?? raw.replace(/\D/g, "");
}

export function zipToApi(value: string): string | null {
	const raw = value.trim();
	if (!raw) return null;
	return normalizeZipCode(raw) ?? raw.replace(/\D/g, "");
}

export const isValidCnpj = (value: string) => normalizeCnpj(value) !== null;
export const isValidPhone = (value: string) => normalizePhone(value) !== null;
export const isValidZipCode = (value: string) =>
	normalizeZipCode(value) !== null;

/** Empty string → `null` (optional text fields). */
export function textOrNull(value: string | null | undefined): string | null {
	const trimmed = (value ?? "").trim();
	return trimmed === "" ? null : trimmed;
}

/** `Rua X, 10 · Centro` — the address line of lists and detail. */
export function addressLine(a: {
	street?: string | null;
	number?: string | null;
	neighborhood?: string | null;
}): string | null {
	const street = [a.street, a.number].filter(Boolean).join(", ");
	const line = [street, a.neighborhood].filter(Boolean).join(" · ");
	return line || null;
}

export function cityState(a: {
	city?: string | null;
	state?: string | null;
}): string | null {
	const value = [a.city, a.state].filter(Boolean).join(" / ");
	return value || null;
}

/** Up to two initials of a name (`Mercado Centro` → `MC`). */
export function initialsOf(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	const letters =
		words.length > 1
			? `${words[0]?.[0] ?? ""}${words.at(-1)?.[0] ?? ""}`
			: (words[0]?.slice(0, 2) ?? "");
	return letters.toUpperCase() || "?";
}

export function formatDate(iso: string | null | undefined): string {
	if (!iso) return "—";
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}
