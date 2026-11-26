import { afterAll, describe, expect, it } from "bun:test";
import { createUnavailableTextModel } from "@offer-hub/ai";
import { createTestDb } from "@offer-hub/db/testing";
import { createPromotionsInfra } from "./index";

const db = await createTestDb();
afterAll(() => db.close());

describe("createPromotionsInfra", () => {
	it("wires the unit of work, the clock, the sheet reader and the AI adapters", async () => {
		const infra = createPromotionsInfra({
			db,
			model: createUnavailableTextModel(),
			secret: "x".repeat(32),
		});
		expect(
			await infra.uow.repos.promotions.countByStore(
				"0190a000-0000-7000-8000-00000000000a",
				"0190a000-0000-7000-8000-00000000000b",
			),
		).toBe(0);
		expect(Math.abs(infra.clock.now().getTime() - Date.now())).toBeLessThan(
			1000,
		);
		expect(infra.normalizer.isConfigured()).toBe(false);
		expect(infra.normalizer.provider).toBe("none");
		expect(
			await infra.sheets.readRows({
				name: "a.csv",
				type: "text/csv",
				size: 3,
				bytes: new TextEncoder().encode("a,b"),
			}),
		).toEqual([["a", "b"]]);
		await expect(
			infra.reports.readReport({
				name: "a.pdf",
				type: "application/pdf",
				size: 1,
				bytes: new Uint8Array(1),
			}),
		).rejects.toMatchObject({ code: "ai_not_configured" });
		expect(
			await infra.erpConnections.find("0190a000-0000-7000-8000-00000000000a"),
		).toBeNull();
		expect(await infra.cipher.decrypt(await infra.cipher.encrypt("a"))).toBe(
			"a",
		);
		expect(typeof infra.erpClient.ping).toBe("function");
		expect(
			await infra.erpProducts.findFresh(
				"0190a000-0000-7000-8000-00000000000a",
				[],
				new Date(),
			),
		).toEqual([]);
	});
});
