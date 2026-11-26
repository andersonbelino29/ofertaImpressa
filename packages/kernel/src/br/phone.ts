/**
 * Brazilian phone/WhatsApp numbers are stored as their national digits:
 * DDD (2) + number (8 or 9). `55` and a leading `0` (trunk) are dropped.
 */
export function normalizePhone(raw: string): string | null {
	let digits = raw.replace(/\D/g, "");
	if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
	if (digits.length > 11 && digits.startsWith("0")) digits = digits.slice(1);
	if (!/^[1-9]{2}\d{8,9}$/.test(digits)) return null;
	return digits;
}

/** A mobile number (WhatsApp): DDD + 9 + 8 digits. */
export function normalizeMobile(raw: string): string | null {
	const digits = normalizePhone(raw);
	return digits && digits.length === 11 && digits[2] === "9" ? digits : null;
}

/** `48999991234` → `(48) 99999-1234`; `4833334444` → `(48) 3333-4444`. */
export function maskPhone(digits: string): string {
	const d = digits.replace(/\D/g, "");
	if (d.length === 11)
		return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
	if (d.length === 10)
		return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
	return d;
}
