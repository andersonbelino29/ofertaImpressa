import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { systemClock } from "@offer-hub/kernel";
import { createBillingInfra } from "./index";

const db = await createTestDb();
afterAll(() => db.close());

describe("createBillingInfra", () => {
	it("wires the Postgres unit of work and the system clock", async () => {
		const infra = createBillingInfra({ db });
		expect(infra.clock).toBe(systemClock);
		expect(
			await infra.uow.repos.subscriptions.find(
				"0190a000-0000-7000-8000-00000000000a",
			),
		).toBeNull();
	});
});
