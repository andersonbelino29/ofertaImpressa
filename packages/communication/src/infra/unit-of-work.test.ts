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

const draft = (organizationId: string) => ({
	organizationId,
	name: "Quinta",
	storeId: null,
	listId: null,
	body: "Oi",
	templateId: null,
	status: "draft" as const,
	aiGenerated: false,
	scheduledAt: null,
	sentAt: null,
	recipientsCount: 0,
	createdAt: at,
	updatedAt: at,
});

describe("UnitOfWork (Postgres)", () => {
	it("commits every write of a successful run", async () => {
		const org = randomUUIDv7();
		await uow.run(async (repos) => {
			await repos.campaigns.insert(draft(org));
			await repos.campaigns.insert(draft(org));
		});
		expect((await uow.repos.campaigns.counts(org)).draft).toBe(2);
	});

	it("rolls back every write when the work throws", async () => {
		const org = randomUUIDv7();
		const failing = uow.run(async (repos) => {
			const campaign = await repos.campaigns.insert(draft(org));
			await repos.messages.insertMany([
				{
					organizationId: org,
					contactId: randomUUIDv7(),
					storeId: randomUUIDv7(),
					direction: "outbound",
					kind: "campaign",
					campaignId: campaign.id,
					body: "Oi",
					status: "sent",
					aiGenerated: false,
					externalId: null,
					createdAt: at,
				},
			]);
			throw new Error("boom");
		});
		await expect(failing).rejects.toThrow("boom");
		expect((await uow.repos.campaigns.counts(org)).draft).toBe(0);
	});

	it(`traces each run as ${UOW_SPAN}`, async () => {
		tracing.reset();
		await uow.run(async () => undefined);
		expect(tracing.spans().map((s) => s.name)).toContain(UOW_SPAN);
	});
});
