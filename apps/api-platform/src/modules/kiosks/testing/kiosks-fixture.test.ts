import { afterAll, describe, expect, it } from "bun:test";
import { createKiosksFixture } from "./kiosks-fixture";

const f = await createKiosksFixture("fixture");
afterAll(() => f.db.close());

describe("createKiosksFixture", () => {
	it("mounts the module with an active store for the owner", async () => {
		expect(
			await f.stores.findStore(f.owner.organizationId, f.store.id),
		).toMatchObject({
			status: "active",
		});
		const res = await f.call("/v1/kiosks/summary", { headers: f.owner.bearer });
		expect(await f.json<unknown>(res)).toEqual({
			total: 0,
			active: 0,
			pendingActivation: 0,
			inactive: 0,
		});
		expect(f.stationHeaders("i", "s")).toEqual({
			"x-station-id": "i",
			"x-station-secret": "s",
		});
	});
});
