import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { useInMemoryTracing } from "@offer-hub/telemetry/testing/in-memory-tracing";
import { randomUUIDv7 } from "bun";
import { createUnitOfWork, UOW_SPAN } from "./unit-of-work";

const tracing = useInMemoryTracing();
const db = await createTestDb();
afterAll(() => db.close());
const uow = createUnitOfWork(db);
const at = new Date("2026-11-10T15:00:00.000Z");

const flow = (organizationId: string, storeId: string, coupons: number) => ({
	organizationId,
	storeId,
	day: "2026-11-10",
	coupons,
	updatedBy: null,
	updatedAt: at,
});

describe("UnitOfWork (Postgres)", () => {
	it("commits every write of a successful run", async () => {
		const org = randomUUIDv7();
		const store = randomUUIDv7();
		await uow.run((repos) => repos.flows.upsert(flow(org, store, 5)));
		expect(
			(await uow.repos.flows.find(org, store, "2026-11-10"))?.coupons,
		).toBe(5);
	});

	it("rolls back every write when the work throws", async () => {
		const org = randomUUIDv7();
		const store = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			await repos.flows.upsert(flow(org, store, 5));
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.flows.find(org, store, "2026-11-10")).toBeNull();
	});

	it("rejects a negative value (check constraint) without writing", async () => {
		const org = randomUUIDv7();
		const store = randomUUIDv7();
		await expect(
			uow.run((repos) => repos.flows.upsert(flow(org, store, -1))),
		).rejects.toThrow();
		expect(await uow.repos.flows.find(org, store, "2026-11-10")).toBeNull();
	});

	it(`traces each run as ${UOW_SPAN}`, async () => {
		tracing.reset();
		await uow.run(async () => undefined);
		expect(tracing.spans().map((s) => s.name)).toContain(UOW_SPAN);
	});
});
