import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import { createKiosksTestbed, newJourney } from "../testing";

describe("KioskDirectory", () => {
	it("lists kiosks of the organization, optionally of some stores", async () => {
		const t = createKiosksTestbed();
		const other = t.stores.add(t.organizationId);
		const a = await t.activeKiosk({ name: "A" });
		const b = await t.module.kiosks.create(t.organizationId, {
			storeId: other.id,
			name: "B",
		});
		const all = await t.module.directory.listKiosks(t.organizationId);
		expect(all).toEqual([
			{
				id: a.id,
				storeId: t.store.id,
				name: "A",
				code: a.code,
				status: "active",
				lastSeenAt: null,
			},
			{
				id: b.id,
				storeId: other.id,
				name: "B",
				code: null,
				status: "pending_activation",
				lastSeenAt: null,
			},
		]);
		expect(
			(await t.module.directory.listKiosks(t.organizationId, [other.id])).map(
				(k) => k.id,
			),
		).toEqual([b.id]);
		expect(await t.module.directory.listKiosks(t.organizationId, [])).toEqual(
			[],
		);
		expect(await t.module.directory.listKiosks(randomUUIDv7())).toEqual([]);
	});

	it("returns journey facts in the period, by store and origin", async () => {
		const t = createKiosksTestbed();
		const org = t.organizationId;
		const at = (iso: string) => new Date(iso);
		const inside = newJourney(org, {
			storeId: t.store.id,
			requestedAt: at("2025-08-01T10:00:00Z"),
			choice: "yes",
			contactId: randomUUIDv7(),
			newContact: true,
		});
		const simulation = newJourney(org, {
			storeId: t.store.id,
			origin: "simulation",
			requestedAt: at("2025-08-01T11:00:00Z"),
		});
		const outside = newJourney(org, {
			storeId: t.store.id,
			requestedAt: at("2025-07-01T10:00:00Z"),
		});
		await t.uow.run(async (repos) => {
			for (const j of [inside, simulation, outside])
				await repos.journeys.insert(j);
		});
		const query = {
			from: at("2025-08-01T00:00:00Z"),
			to: at("2025-08-01T23:59:59Z"),
		};
		const facts = await t.module.directory.journeyFacts(org, query);
		expect(facts).toEqual([
			{
				id: inside.id,
				storeId: t.store.id,
				kioskId: null,
				origin: "station",
				requestedAt: inside.requestedAt,
				choice: "yes",
				contactId: inside.contactId,
				newContact: true,
			},
			expect.objectContaining({ id: simulation.id, origin: "simulation" }),
		]);
		expect(
			(
				await t.module.directory.journeyFacts(org, {
					...query,
					origin: "simulation",
				})
			).map((f) => f.id),
		).toEqual([simulation.id]);
		expect(
			await t.module.directory.journeyFacts(org, { ...query, storeIds: [] }),
		).toEqual([]);
	});

	it("counts kiosks and journeys of a store", async () => {
		const t = createKiosksTestbed();
		await t.activeKiosk();
		await t.uow.run((repos) =>
			repos.journeys.insert(
				newJourney(t.organizationId, { storeId: t.store.id }),
			),
		);
		expect(
			await t.module.directory.countByStore(t.organizationId, t.store.id),
		).toBe(2);
		expect(
			await t.module.directory.countByStore(t.organizationId, randomUUIDv7()),
		).toBe(0);
	});
});
