import { describe, expect, it } from "bun:test";
import {
	erpConnectionSchema,
	erpImportResultSchema,
	toErpConnection,
	toErpImportResult,
} from "./erp.schemas";

describe("toErpConnection", () => {
	it("serializes the view, never a password", () => {
		const body = toErpConnection({
			provider: "sysmo",
			baseUrl: "https://erp.example.com/api",
			username: "user",
			partnerKey: "sysmo",
			enabled: true,
			hasPassword: true,
			storeCodes: [{ storeId: "s1", code: "1" }],
			updatedAt: new Date("2026-11-17T12:00:00.000Z"),
		});
		expect(erpConnectionSchema.parse(body)).toEqual({
			...body,
			updatedAt: "2026-11-17T12:00:00.000Z",
		});
		expect(Object.keys(body)).not.toContain("password");
	});
});

describe("toErpImportResult", () => {
	it("keeps only the documented fields", () => {
		const body = toErpImportResult({
			promotions: [
				{
					externalCode: "1",
					name: "PROMO",
					startsOn: "2026-11-17",
					endsOn: "2026-11-18",
					storeIds: ["s1"],
					items: [
						{
							sku: "10",
							originalDescription: "ARROZ",
							description: "Arroz",
							category: "mercearia",
							priceCents: 100,
							unit: "UN",
						},
					],
				},
			],
			warning: null,
			products: { total: 1, cached: 0, read: 1, missing: 0 },
		});
		expect(erpImportResultSchema.parse(body)).toEqual(body);
	});
});
