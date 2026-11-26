/** CEP to its 8 digits (`01310-100` → `01310100`); `null` when it isn't one. */
export function normalizeZipCode(raw: string): string | null {
	const digits = raw.replace(/[.\-\s]/g, "");
	return /^\d{8}$/.test(digits) ? digits : null;
}
