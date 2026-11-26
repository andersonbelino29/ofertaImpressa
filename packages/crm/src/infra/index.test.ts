import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { systemClock } from "@offer-hub/kernel";
import { createCrmInfra } from "./index";

const db = await createTestDb();
afterAll(() => db.close());

describe("createCrmInfra", () => {
	it("wires the Drizzle unit of work, the system clock and the sheet reader", async () => {
		const infra = createCrmInfra({ db });
		expect(infra.clock).toBe(systemClock);
		expect(await infra.uow.repos.lists.countActive(crypto.randomUUID())).toBe(
			0,
		);
		expect(typeof infra.sheets.read).toBe("function");
	});
});
