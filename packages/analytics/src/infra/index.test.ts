import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { systemClock } from "@offer-hub/kernel";
import { createAnalyticsInfra } from "./index";

const db = await createTestDb();
afterAll(() => db.close());

describe("createAnalyticsInfra", () => {
	it("wires the Postgres unit of work and the system clock", async () => {
		const infra = createAnalyticsInfra({ db });
		expect(infra.clock).toBe(systemClock);
		expect(
			await infra.uow.repos.flows.listRange(
				"0190a000-0000-7000-8000-00000000000a",
				{
					from: "2026-11-01",
					to: "2026-11-30",
				},
			),
		).toEqual([]);
	});
});
