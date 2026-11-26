import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { useInMemoryTracing } from "@offer-hub/telemetry/testing/in-memory-tracing";
import { randomUUIDv7 } from "bun";
import { contractItem } from "../testing/promotion-repository.contract";
import { createUnitOfWork, UOW_SPAN } from "./unit-of-work";

const tracing = useInMemoryTracing();
const db = await createTestDb();
afterAll(() => db.close());
const uow = createUnitOfWork(db);
const at = new Date("2026-09-16T12:00:00.000Z");

const promotion = (organizationId: string, storeId: string) => ({
	organizationId,
	storeId,
	groupId: randomUUIDv7(),
	name: "Oferta",
	startsOn: "2026-09-16",
	endsOn: "2026-09-16",
	enabled: true,
	disabledAt: null,
	source: "manual" as const,
	externalCode: null,
	approval: "approved" as const,
	createdAt: at,
	updatedAt: at,
});

describe("UnitOfWork (Postgres)", () => {
	it("commits every write of a successful run", async () => {
		const org = randomUUIDv7();
		const store = randomUUIDv7();
		await uow.run(async (repos) => {
			await repos.promotions.insert(promotion(org, store), [contractItem(0)]);
			await repos.promotions.insert(promotion(org, store), [contractItem(0)]);
		});
		expect(await uow.repos.promotions.countByStore(org, store)).toBe(2);
	});

	it("rolls back promotions and items when the work throws", async () => {
		const org = randomUUIDv7();
		const store = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			await repos.promotions.insert(promotion(org, store), [contractItem(0)]);
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.promotions.countByStore(org, store)).toBe(0);
	});

	it(`traces each run as ${UOW_SPAN}`, async () => {
		tracing.reset();
		await uow.run(async () => undefined);
		expect(tracing.spans().map((s) => s.name)).toContain(UOW_SPAN);
	});
});
