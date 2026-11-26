import { afterAll, describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { useInMemoryTracing } from "@offer-hub/telemetry/testing/in-memory-tracing";
import { randomUUIDv7 } from "bun";
import { newKiosk } from "../testing/fixtures";
import { createKiosksInfra } from "./index";
import { createUnitOfWork, UOW_SPAN } from "./unit-of-work";

const tracing = useInMemoryTracing();
const db = await createTestDb();
afterAll(() => db.close());
const uow = createUnitOfWork(db);

describe("UnitOfWork (Postgres)", () => {
	it("commits every write of a successful run", async () => {
		const org = randomUUIDv7();
		await uow.run(async (repos) => {
			await repos.kiosks.insert(newKiosk(org, { name: "A" }));
			await repos.kiosks.insert(newKiosk(org, { name: "B" }));
		});
		expect((await uow.repos.kiosks.listAll(org)).map((k) => k.name)).toEqual([
			"A",
			"B",
		]);
	});

	it("rolls back every write when the work throws", async () => {
		const org = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			await repos.kiosks.insert(newKiosk(org));
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect(await uow.repos.kiosks.listAll(org)).toEqual([]);
	});

	it("rolls back when a later write violates a unique index", async () => {
		const org = randomUUIDv7();
		const code = `D${randomUUIDv7().replace(/-/g, "").slice(-9).toUpperCase()}`;
		const failing = uow.run(async (repos) => {
			await repos.kiosks.insert(newKiosk(org, { code }));
			await repos.kiosks.insert(newKiosk(org, { code }));
		});
		await expect(failing).rejects.toMatchObject({ code: "conflict" });
		expect(await uow.repos.kiosks.listAll(org)).toEqual([]);
	});

	it(`traces each run as ${UOW_SPAN}`, async () => {
		tracing.reset();
		await uow.run(async () => undefined);
		expect(tracing.spans().map((s) => s.name)).toContain(UOW_SPAN);
	});
});

describe("createKiosksInfra", () => {
	it("gives the unit of work and the system clock", () => {
		const infra = createKiosksInfra({ db });
		expect(infra.uow.repos.kiosks).toBeDefined();
		expect(Math.abs(infra.clock.now().getTime() - Date.now())).toBeLessThan(
			1000,
		);
	});
});
