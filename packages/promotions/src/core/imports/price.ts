/**
 * Price text of a spreadsheet or report → cents. Accepts `R$ 1.234,56`,
 * `5,99`, `79.9`, `1.234` (thousands) and numbers; anything else is 0.
 */
export function parsePriceCents(value: unknown): number {
	if (typeof value === "number")
		return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0;
	let text = String(value ?? "")
		.replace(/R\$/gi, "")
		.replace(/\s+/g, "");
	if (text.includes(",")) {
		text = text.replace(/\./g, "").replace(",", ".");
	} else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
		text = text.replace(/\./g, "");
	}
	if (!/^\d+(\.\d+)?$/.test(text)) return 0;
	return Math.round(Number(text) * 100);
}
