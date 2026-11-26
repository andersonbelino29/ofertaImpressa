import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { useInMemoryTracing } from "@offer-hub/telemetry/testing/in-memory-tracing";
import { randomUUIDv7 } from "bun";
import { createUnitOfWork, UOW_SPAN } from "./unit-of-work";

const tracing = useInMemoryTracing();
const db = await createTestDb();
afterAll(() => db.close());
const uow = createUnitOfWork(db);
const at = new Date("2026-11-01T12:00:00.000Z");

const list = (organizationId: string, name: string) => ({
	organizationId,
	name,
	description: null,
	archivedAt: null,
	createdAt: at,
	updatedAt: at,
});

describe("UnitOfWork (Postgres)", () => {
	it("commits every write of a successful run", async () => {
		const org = randomUUIDv7();
		await uow.run(async (repos) => {
			await repos.lists.insert(list(org, "A"));
			await repos.lists.insert(list(org, "B"));
		});
		expect(await uow.repos.lists.countActive(org)).toBe(2);
	});

	it("rolls back every write when the work throws", async () => {
		const org = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			await repos.lists.insert(list(org, "A"));
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.lists.findByName(org, "A")).toBeNull();
	});

	it("rolls back when a later write violates a unique index", async () => {
		const org = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			await repos.lists.insert(list(org, "Outra"));
			await repos.lists.insert(list(org, "Dup"));
			await repos.lists.insert(list(org, "dup"));
		});
		await expect(failing).rejects.toMatchObject({ code: "conflict" });
		expect(await uow.repos.lists.countActive(org)).toBe(0);
	});

	it(`traces each run as ${UOW_SPAN}`, async () => {
		tracing.reset();
		await uow.run(async () => undefined);
		expect(tracing.spans().map((s) => s.name)).toContain(UOW_SPAN);
	});
});
