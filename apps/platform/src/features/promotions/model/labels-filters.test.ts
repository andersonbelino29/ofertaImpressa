import { describe, expect, it } from "vitest";
import { STORE_A } from "../testing";
import { promotionListQuery, summaryQuery } from "./filters";
import { importStatus } from "./import-status";
import {
	isPromotionStatus,
	STATUS_BADGE,
	STATUS_LABELS,
	TAB_LABELS,
} from "./labels";
import {
	identifiedMessage,
	publishedBatchMessage,
	reportEntries,
} from "./report";

describe("labels", () => {
	it("names the tabs and statuses as in the MVP", () => {
		expect(Object.values(TAB_LABELS)).toEqual([
			"PENDENTES",
			"ATIVAS",
			"PROGRAMADAS",
			"INATIVAS",
		]);
		expect(STATUS_LABELS.pending).toBe("Pendente");
		expect(STATUS_LABELS.scheduled).toBe("Programada");
		expect(STATUS_BADGE.active).toBe("success");
		expect(STATUS_BADGE.pending).toBe("warning");
		expect(isPromotionStatus("inactive")).toBe(true);
		expect(isPromotionStatus("pending")).toBe(true);
		expect(isPromotionStatus("archived")).toBe(false);
	});
});

describe("promotionListQuery", () => {
	const base = {
		tab: "scheduled" as const,
		store: "all",
		search: "  ",
		sort: "name:asc",
		size: 12,
		cursor: null,
	};

	it("leaves out the defaults", () => {
		expect(promotionListQuery(base)).toEqual({
			tab: "scheduled",
			storeId: undefined,
			search: undefined,
			sort: "name:asc",
			limit: 12,
			cursor: undefined,
		});
		expect(summaryQuery("all")).toEqual({ storeId: undefined });
	});

	it("sends the store, the search and the cursor", () => {
		expect(
			promotionListQuery({
				...base,
				store: STORE_A,
				search: " pão ",
				cursor: "c1",
			}),
		).toMatchObject({ storeId: STORE_A, search: "pão", cursor: "c1" });
		expect(summaryQuery(STORE_A)).toEqual({ storeId: STORE_A });
	});
});

describe("importStatus", () => {
	const t = (key: string, values?: Record<string, string | number>) =>
		`${key}${values ? JSON.stringify(values) : ""}`;
	it.each([
		[{ warning: "IA não configurada", model: null }, "warning"],
		[{ warning: null, model: "gemini" }, "success"],
		[{ warning: null, model: null }, "success"],
	] as const)("%p → %p", (result, tone) => {
		const status = importStatus({ items: [], provider: "x", ...result }, t);
		expect(status.tone).toBe(tone);
	});

	it("uses the model and the warning in the text", () => {
		expect(
			importStatus(
				{ items: [], provider: "gemini", model: "flash", warning: null },
				t,
			).text,
		).toBe('done{"model":"flash"}');
		expect(
			importStatus(
				{ items: [], provider: "local", model: null, warning: null },
				t,
			).text,
		).toBe("doneLocal");
	});
});

describe("report", () => {
	it("selects every identified promotion", () => {
		const entries = reportEntries([
			{ name: "A", startsOn: "", endsOn: "", items: [] },
			{ name: "B", startsOn: "", endsOn: "", items: [] },
		]);
		expect(entries.map((e) => [e.key, e.selected])).toEqual([
			["report-0", true],
			["report-1", true],
		]);
	});

	it("words the messages as in the MVP", () => {
		expect(identifiedMessage(2)).toBe(
			"2 promoção(ões) identificada(s) no relatório. Confira antes de publicar.",
		);
		expect(publishedBatchMessage(2, 3)).toBe(
			"2 promoção(ões) publicada(s) em 3 loja(s) com sucesso.",
		);
	});
});
