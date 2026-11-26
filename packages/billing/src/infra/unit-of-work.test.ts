import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { useInMemoryTracing } from "@offer-hub/telemetry/testing/in-memory-tracing";
import { randomUUIDv7 } from "bun";
import { startTrial } from "../core/subscriptions/subscription";
import { createUnitOfWork, UOW_SPAN } from "./unit-of-work";

const tracing = useInMemoryTracing();
const db = await createTestDb();
afterAll(() => db.close());
const uow = createUnitOfWork(db);
const now = new Date("2026-11-10T15:00:00.000Z");

describe("UnitOfWork (Postgres)", () => {
	it("commits a successful run", async () => {
		const org = randomUUIDv7();
		await uow.run((repos) =>
			repos.subscriptions.insertIfAbsent(startTrial(org, now, 3)),
		);
		expect(await uow.repos.subscriptions.find(org)).not.toBeNull();
	});

	it("rolls back when the work throws", async () => {
		const org = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			await repos.subscriptions.insertIfAbsent(startTrial(org, now, 3));
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.subscriptions.find(org)).toBeNull();
	});

	it(`traces each run as ${UOW_SPAN}`, async () => {
		tracing.reset();
		await uow.run(async () => undefined);
		expect(tracing.spans().map((s) => s.name)).toContain(UOW_SPAN);
	});
});
