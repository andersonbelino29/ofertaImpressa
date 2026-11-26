import { describe, expect, it } from "bun:test";
import {
	DASHBOARD_CSV_HEADER,
	type DashboardOverview,
	dashboardCsvFilename,
	dashboardCsvRows,
} from "./dashboard";

describe("dashboard CSV", () => {
	it("one row per store in ranking order", () => {
		const overview = {
			ranking: [
				{
					storeId: "a",
					name: "Alfa",
					impressions: 9,
					newContacts: 2,
					activeOffers: 1,
				},
				{
					storeId: "b",
					name: "Beta",
					impressions: 0,
					newContacts: 0,
					activeOffers: 0,
				},
			],
		} as DashboardOverview;
		expect(DASHBOARD_CSV_HEADER).toEqual([
			"Loja",
			"Impressões",
			"Novos cadastros",
			"Ofertas vigentes",
		]);
		expect(dashboardCsvRows(overview)).toEqual([
			["Alfa", 9, 2, 1],
			["Beta", 0, 0, 0],
		]);
	});

	it("names the file after the period", () => {
		expect(dashboardCsvFilename({ from: "2026-11-04", to: "2026-11-10" })).toBe(
			"OfertaHub_2026-11-04_2026-11-10.csv",
		);
	});
});
