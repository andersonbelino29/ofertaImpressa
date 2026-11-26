import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { systemClock } from "@offer-hub/kernel";
import { createCommunicationInfra } from "./index";

const db = await createTestDb();
afterAll(() => db.close());

describe("createCommunicationInfra", () => {
	it("wires the Postgres UoW, the system clock and the simulated channel", () => {
		const infra = createCommunicationInfra({ db });
		expect(infra.clock).toBe(systemClock);
		expect(infra.channel.name).toBe("simulated");
		expect(infra.uow.repos.campaigns).toBeDefined();
	});
});
