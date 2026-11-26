import { describe, expect, it } from "bun:test";
import {
	brazilianDate,
	escapeHtml,
	groupByCategory,
	type ReceiptItem,
	receiptPrice,
	renderReceipt,
} from "./receipt";

const items: ReceiptItem[] = [
	{
		description: "Fraldinha Bovina",
		category: "Açougue",
		priceCents: 3999,
		unit: "KG",
	},
	{
		description: "Cerveja Heineken 330ml",
		category: "Bebidas",
		priceCents: 599,
		unit: "UN",
	},
	{ description: "Picanha", category: "Açougue", priceCents: 7990, unit: "kg" },
];

describe("receiptPrice", () => {
	it.each<[number, string, string]>([
		[3999, "KG", "R$ 39,99/kg"],
		[599, "UN", "R$ 5,99/un"],
		[100, "", "R$ 1,00/un"],
		[123456, "PCT", "R$ 1234,56/pct"],
		[5, "CX", "R$ 0,05/cx"],
	])("%p %p → %p", (cents, unit, expected) => {
		expect(receiptPrice(cents, unit)).toBe(expected);
	});
});

describe("escapeHtml", () => {
	it("escapes the five HTML characters", () => {
		expect(escapeHtml(`<a href="x">Tom & 'Jerry'</a>`)).toBe(
			"&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jerry&#39;&lt;/a&gt;",
		);
		expect(escapeHtml(null)).toBe("");
	});
});

describe("brazilianDate", () => {
	it("formats YYYY-MM-DD as DD/MM/AAAA", () => {
		expect(brazilianDate("2026-09-06")).toBe("06/09/2026");
	});
});

describe("groupByCategory", () => {
	it("keeps the order of first appearance", () => {
		expect(
			groupByCategory(items).map((g) => [g.category, g.items.length]),
		).toEqual([
			["Açougue", 2],
			["Bebidas", 1],
		]);
	});
});

describe("renderReceipt", () => {
	it.each<[58 | 80]>([[58], [80]])("sizes the page for %p mm", (paperWidth) => {
		const html = renderReceipt(items, { paperWidth, date: "2026-09-16" });
		expect(html).toContain(`@page { size: ${paperWidth}mm auto; margin: 0; }`);
		expect(html).toContain(`width: ${paperWidth}mm;`);
	});

	it("prints the title, the date and the categories in order", () => {
		const html = renderReceipt(items, { paperWidth: 80, date: "2026-09-16" });
		expect(html.startsWith("<!doctype html>")).toBe(true);
		expect(html).toContain("<h1>OFERTAS DE HOJE</h1>");
		expect(html).toContain(
			"Ofertas válidas para hoje, dia 16/09/2026 ou enquanto durarem os estoques",
		);
		const acougue = html.indexOf("<h2>AÇOUGUE</h2>");
		const bebidas = html.indexOf("<h2>BEBIDAS</h2>");
		expect(acougue).toBeGreaterThan(-1);
		expect(bebidas).toBeGreaterThan(acougue);
		expect(html.indexOf("Picanha")).toBeLessThan(bebidas);
		expect(html).toContain(
			'<div class="product"><span>Fraldinha Bovina</span><b>R$ 39,99/kg</b></div>',
		);
	});

	it("escapes every value", () => {
		const html = renderReceipt(
			[
				{
					description: "<script>x</script>",
					category: "A&B",
					priceCents: 100,
					unit: "<u>",
				},
			],
			{ paperWidth: 80, date: "2026-09-16" },
		);
		expect(html).not.toContain("<script>");
		expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
		expect(html).toContain("<h2>A&amp;B</h2>");
		expect(html).toContain("R$ 1,00/&lt;u&gt;");
	});

	it("renders an empty list with only the header", () => {
		const html = renderReceipt([], { paperWidth: 58, date: "2026-01-02" });
		expect(html).toContain("dia 02/01/2026");
		expect(html).not.toContain("<h2>");
	});
});
