export type ReceiptItem = {
	description: string;
	/** Category label, printed in upper case ("AÇOUGUE"). */
	category: string;
	priceCents: number;
	unit: string;
};

export type PaperWidth = 58 | 80;

export type ReceiptOptions = {
	paperWidth: PaperWidth;
	/** Store's local date, `YYYY-MM-DD`. */
	date: string;
};

const ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

export function escapeHtml(value: unknown): string {
	return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

/** `3999` + `KG` → `R$ 39,99/kg` (as printed on the receipt). */
export function receiptPrice(priceCents: number, unit: string): string {
	const value = (priceCents / 100).toFixed(2).replace(".", ",");
	return `R$ ${value}/${(unit || "UN").toLowerCase()}`;
}

/** `2026-09-16` → `16/09/2026`. */
export function brazilianDate(date: string): string {
	const [year, month, day] = date.split("-");
	return `${day}/${month}/${year}`;
}

/** Categories in the order they first appear, with their items. */
export function groupByCategory<T extends { category: string }>(
	items: readonly T[],
): { category: string; items: T[] }[] {
	const groups = new Map<string, T[]>();
	for (const item of items) {
		const group = groups.get(item.category);
		if (group) group.push(item);
		else groups.set(item.category, [item]);
	}
	return [...groups].map(([category, grouped]) => ({
		category,
		items: grouped,
	}));
}

/**
 * The printed coupon "OFERTAS DE HOJE" for a thermal printer of 58 or 80 mm:
 * a full HTML document, every value escaped. No store name or logo (the
 * receipt keeps the MVP model).
 */
export function renderReceipt(
	items: readonly ReceiptItem[],
	{ paperWidth, date }: ReceiptOptions,
): string {
	const rows = groupByCategory(items)
		.map(
			(group) =>
				`<h2>${escapeHtml(group.category.toUpperCase())}</h2>\n${group.items
					.map(
						(item) =>
							`<div class="product"><span>${escapeHtml(item.description)}</span><b>${escapeHtml(receiptPrice(item.priceCents, item.unit))}</b></div>`,
					)
					.join("\n")}`,
		)
		.join("\n");

	return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>OFERTAS DE HOJE</title>
<style>
@page { size: ${paperWidth}mm auto; margin: 0; }
* { box-sizing: border-box; }
html, body { width: ${paperWidth}mm; margin: 0; padding: 0; }
body { font-family: Arial, sans-serif; color: #000; background: #fff; font-size: 9.5px; padding: 3mm 6mm 3mm 4mm; }
h1 { text-align: center; font-size: 16px; margin: 0 0 3px; }
.date { text-align: center; font-size: 9px; font-weight: 700; margin-bottom: 8px; }
h2 { text-align: center; font-size: 9px; border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 4px 0; margin: 7px 0 4px; }
.product { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px; align-items: end; margin: 3.5px 0; }
.product span { min-width: 0; line-height: 1.18; overflow-wrap: anywhere; padding-right: 1px; }
.product b { font-size: 9.5px; white-space: nowrap; }
</style>
</head>
<body>
<h1>OFERTAS DE HOJE</h1>
<div class="date">Ofertas válidas para hoje, dia ${escapeHtml(brazilianDate(date))} ou enquanto durarem os estoques</div>
${rows}
</body>
</html>
`;
}
