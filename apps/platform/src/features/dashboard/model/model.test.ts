import { describe, expect, it } from "vitest";
import { overviewFixture } from "../testing";
import { dashboardQueryOf } from "./filters";
import { flowFormSchema, toFlowInput } from "./flow-form";
import {
	formatClock,
	formatDate,
	formatDateTime,
	formatDayMonth,
	formatHour,
	formatInt,
	formatLongDate,
	formatOptionalPercent,
	formatPercent,
	share,
	variationLabel,
} from "./format";
import { heatIntensity, insightView, visibleHours } from "./insights";
import {
	addDays,
	brasiliaToday,
	daysBetween,
	isIsoDate,
	isValidRange,
	periodForDay,
	rangeFor,
} from "./period";

describe("period", () => {
	it("today is the Brasília date (UTC−3)", () => {
		expect(brasiliaToday(new Date("2026-11-11T02:30:00Z"))).toBe("2026-11-10");
		expect(brasiliaToday(new Date("2026-11-11T03:00:00Z"))).toBe("2026-11-11");
	});

	it.each([
		["today", { from: "2026-11-10", to: "2026-11-10" }],
		["yesterday", { from: "2026-11-09", to: "2026-11-09" }],
		["7d", { from: "2026-11-04", to: "2026-11-10" }],
		["30d", { from: "2026-10-12", to: "2026-11-10" }],
	] as const)("preset %s", (preset, range) => {
		expect(rangeFor(preset, "2026-11-10")).toEqual(range);
	});

	it("custom uses the given dates, falling back to today", () => {
		expect(
			rangeFor("custom", "2026-11-10", {
				from: "2026-01-01",
				to: "2026-02-01",
			}),
		).toEqual({ from: "2026-01-01", to: "2026-02-01" });
		expect(rangeFor("custom", "2026-11-10")).toEqual({
			from: "2026-11-10",
			to: "2026-11-10",
		});
	});

	it("validates dates and the 366-day limit", () => {
		expect(isIsoDate("2026-02-30")).toBe(false);
		expect(isIsoDate(null)).toBe(false);
		expect(isIsoDate("2026-02-28")).toBe(true);
		expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
		expect(daysBetween("2026-01-01", "2026-01-07")).toBe(7);
		expect(isValidRange({ from: "2025-01-01", to: "2026-01-01" })).toBe(true);
		expect(isValidRange({ from: "2025-01-01", to: "2026-01-02" })).toBe(false);
		expect(isValidRange({ from: "2026-02-02", to: "2026-02-01" })).toBe(false);
		expect(isValidRange({ from: "x", to: "2026-02-01" })).toBe(false);
	});

	it("after saving a flow the period is Hoje or that single day", () => {
		expect(periodForDay("2026-11-10", "2026-11-10")).toEqual({
			period: "today",
			from: null,
			to: null,
		});
		expect(periodForDay("2026-11-08", "2026-11-10")).toEqual({
			period: "custom",
			from: "2026-11-08",
			to: "2026-11-08",
		});
	});
});

describe("format", () => {
	it("numbers and percentages in pt-BR", () => {
		expect(formatInt(1234)).toBe("1.234");
		expect(formatPercent(12.345)).toBe("12,3%");
		expect(formatPercent(0)).toBe("0,0%");
		expect(formatOptionalPercent(null)).toBe("—");
		expect(formatOptionalPercent(150)).toBe("150,0%");
		expect(share(1, 4)).toBe(25);
		expect(share(1, 0)).toBe(0);
	});

	it.each([
		[{ kind: "up", percent: 12.5 }, "↑ 12,5%", "up"],
		[{ kind: "down", percent: 3 }, "↓ 3,0%", "down"],
		[{ kind: "new", percent: null }, "Novo movimento", "up"],
		[{ kind: "none", percent: null }, "Sem variação", "neutral"],
		[{ kind: "current", percent: null }, "Estado atual", "neutral"],
	] as const)("variation %o", (variation, text, tone) => {
		expect(variationLabel(variation)).toEqual({ text, tone });
	});

	it("dates and times", () => {
		expect(formatDayMonth("2026-10-27")).toBe("27/10");
		expect(formatDate("2026-10-27")).toBe("27/10/2026");
		expect(formatLongDate("2026-10-27")).toBe("27 de outubro de 2026");
		expect(formatClock(new Date("2026-10-27T11:10:21Z"))).toBe("08:10:21");
		expect(formatDateTime("2026-10-27T11:10:21Z")).toBe("27/10/2026, 08:10");
		expect(formatHour(6)).toBe("06h");
	});
});

describe("filters", () => {
	const base = {
		period: "7d",
		from: null,
		to: null,
		store: "all",
		origin: "all",
	} as const;

	it("maps the URL to the API query", () => {
		expect(dashboardQueryOf(base, "2026-11-10")).toEqual({
			from: "2026-11-04",
			to: "2026-11-10",
			storeId: undefined,
			origin: "all",
		});
		expect(
			dashboardQueryOf(
				{ ...base, store: "s1", origin: "station", period: "today" },
				"2026-11-10",
			),
		).toMatchObject({ storeId: "s1", origin: "station", from: "2026-11-10" });
	});

	it("is null for an invalid custom range", () => {
		expect(
			dashboardQueryOf(
				{ ...base, period: "custom", from: "2024-01-01", to: "2026-01-01" },
				"2026-11-10",
			),
		).toBeNull();
	});
});

describe("flow form", () => {
	it("accepts integers from 0 up to 2147483647", () => {
		const ok = flowFormSchema.safeParse({
			storeId: "s1",
			day: "2026-11-10",
			coupons: " 0 ",
		});
		expect(ok.success).toBe(true);
		expect(
			toFlowInput({ storeId: "s1", day: "2026-11-10", coupons: "42" }),
		).toEqual({
			storeId: "s1",
			day: "2026-11-10",
			coupons: 42,
		});
	});

	it.each([
		{ storeId: "", day: "2026-11-10", coupons: "1" },
		{ storeId: "s1", day: "2026-13-01", coupons: "1" },
		{ storeId: "s1", day: "2026-11-10", coupons: "1.5" },
		{ storeId: "s1", day: "2026-11-10", coupons: "-1" },
		{ storeId: "s1", day: "2026-11-10", coupons: "2147483648" },
	])("rejects %o with the MVP message", (values) => {
		const result = flowFormSchema.safeParse(values);
		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.message).toBe(
			"Selecione a loja, a data e uma quantidade inteira válida.",
		);
	});
});

describe("insights", () => {
	it("text, link and tone of each kind", () => {
		const views = overviewFixture().insights.map(insightView);
		expect(views.map((v) => [v.title, v.href, v.tone])).toEqual([
			["Bairro está sem oferta vigente", "/promotions", "amber"],
			["Totem 3 está inativo", "/kiosks", "blue"],
			["Maior movimento às 10h", "#horarios", "purple"],
			["Centro lidera as impressões", "#lojas", "green"],
		]);
		expect(views[2]?.body).toBe(
			"40 solicitações de impressão no período selecionado.",
		);
		expect(views[3]?.body).toBe("100 impressões e 25 novos contatos.");
	});

	it("heat intensity 0.18 + 0.82·n/max", () => {
		expect(heatIntensity(0, 10)).toBe(0);
		expect(heatIntensity(5, 0)).toBe(0);
		expect(heatIntensity(10, 10)).toBe(1);
		expect(heatIntensity(5, 10)).toBeCloseTo(0.59);
	});

	it("shows 06h–21h unless there is activity outside", () => {
		const hours = Array.from({ length: 24 }, (_, hour) => ({
			hour,
			impressions: 0,
		}));
		expect(visibleHours(hours).map((h) => h.hour)).toEqual(
			Array.from({ length: 16 }, (_, i) => i + 6),
		);
		const late = hours.map((h) =>
			h.hour === 23 ? { ...h, impressions: 1 } : h,
		);
		expect(visibleHours(late).at(-1)?.hour).toBe(23);
	});
});
