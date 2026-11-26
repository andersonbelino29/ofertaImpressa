import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createAnalyticsInfra } from "@offer-hub/analytics/infra";
import { createAnalyticsModule } from "@offer-hub/analytics/module";
import {
	FakeContactDirectory,
	FakeKioskDirectory,
	FakeOfferCatalog,
	FakeStoreLookup,
	FixedClock,
	RecordingEventPublisher,
	storeRef,
} from "@offer-hub/analytics/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { analyticsModule, analyticsTags } from "./analytics.module";

const stores = new FakeStoreLookup();
const f = await createAreaFixture((t) =>
	analyticsModule({
		auth: t.auth,
		analytics: createAnalyticsModule({
			...createAnalyticsInfra({ db: t.db }),
			clock: new FixedClock("2026-11-10T15:00:00.000Z"),
			events: new RecordingEventPublisher(),
			stores,
			kiosks: new FakeKioskDirectory(),
			contacts: new FakeContactDirectory(),
			offers: new FakeOfferCatalog(),
		}),
	}),
);
afterAll(() => f.close());

const STORE = storeRef(1, { name: "Centro" });
const today = "2026-11-10";

beforeAll(() => {
	stores.add(f.owner.organizationId, STORE);
});

describe("analyticsModule (critical flow)", () => {
	it("documents Dashboard, Performance and Store flows", () => {
		expect(analyticsTags.map((t) => t.name)).toEqual([
			"Dashboard",
			"Performance",
			"Store flows",
		]);
	});

	it("saves today's flow and the dashboard shows it in the hero card", async () => {
		const saved = await f.send(
			"PUT",
			"/v1/analytics/store-flows",
			f.owner.bearer,
			{
				storeId: STORE.id,
				day: today,
				coupons: 321,
			},
		);
		expect(saved.status).toBe(200);
		await saved.text();
		const res = await f.call("/v1/analytics/dashboard", {
			headers: f.owner.bearer,
		});
		const body = (await res.json()) as {
			data: {
				flowToday: { coupons: number };
				kpis: { monitoredStores: { value: number } };
			};
		};
		expect(res.status).toBe(200);
		expect(body.data.flowToday.coupons).toBe(321);
		expect(body.data.kpis.monitoredStores.value).toBe(1);
	});
});
