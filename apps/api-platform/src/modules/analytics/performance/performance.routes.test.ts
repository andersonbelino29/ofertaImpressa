import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createUnitOfWork } from "@offer-hub/analytics/infra";
import { createAnalyticsModule } from "@offer-hub/analytics/module";
import {
	at,
	FakeContactDirectory,
	FakeKioskDirectory,
	FakeOfferCatalog,
	FakeStoreLookup,
	FixedClock,
	journey,
	kioskRef,
	RecordingEventPublisher,
	storeRef,
} from "@offer-hub/analytics/testing";
import { API_KEY_CONFIG } from "@offer-hub/auth";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { analyticsModule } from "../analytics.module";

const stores = new FakeStoreLookup();
const kiosks = new FakeKioskDirectory();
const f = await createAreaFixture((t) =>
	analyticsModule({
		auth: t.auth,
		analytics: createAnalyticsModule({
			uow: createUnitOfWork(t.db),
			events: new RecordingEventPublisher(),
			clock: new FixedClock("2026-11-10T15:00:00.000Z"),
			stores,
			kiosks,
			contacts: new FakeContactDirectory(),
			offers: new FakeOfferCatalog(),
		}),
	}),
);
afterAll(() => f.close());

const owner = f.owner.bearer;
const CENTRO = storeRef(1, { name: "Centro" });
const FOREIGN = storeRef(2);
const KIOSK = kioskRef(1, CENTRO.id, {
	name: "Entrada",
	lastSeenAt: at("2026-11-10", "11:00"),
});
let readonlyKey: Record<string, string>;

beforeAll(async () => {
	const org = f.owner.organizationId;
	stores.add(org, CENTRO);
	kiosks.addKiosk(org, KIOSK);
	kiosks.addJourney(
		org,
		journey(CENTRO.id, at("2026-11-10", "09:00"), {
			kioskId: KIOSK.id,
			choice: "yes",
		}),
	);
	kiosks.addJourney(org, journey(CENTRO.id, at("2026-11-01", "09:00")));
	const other = await f.signUpWithOrg("owner@other.com", "other");
	stores.add(other.organizationId, FOREIGN);
	const admin = await f.joinAs("admin@acme.com", "admin");
	const key = await f.auth.api.createApiKey({
		body: {
			configId: API_KEY_CONFIG.org,
			organizationId: org,
			userId: admin.userId,
			name: "bi",
		},
	});
	readonlyKey = { "x-api-key": key.key };
});

const get = async (path: string, headers: Record<string, string> = owner) => {
	const res = await f.call(path, { headers });
	return {
		res,
		body: (await res.json()) as { data: Record<string, unknown> } & Problem,
	};
};

describe("GET /v1/analytics/stores-performance", () => {
	it("last 30 days by store; a read-only API key may read reports", async () => {
		const { res, body } = await get(
			"/v1/analytics/stores-performance",
			readonlyKey,
		);
		expect(res.status).toBe(200);
		expect(body.data).toMatchObject({
			period: { from: "2026-10-12", to: "2026-11-10" },
			totals: { stores: 1, impressions: 2, newContacts: 0, conversionRate: 0 },
			stores: [{ name: "Centro", impressions: 2, activeKiosks: 1, share: 100 }],
		});
	});

	it("401, 400 and 404", async () => {
		const anonymous = await f.call("/v1/analytics/stores-performance");
		await anonymous.text();
		expect(anonymous.status).toBe(401);
		const bad = await get("/v1/analytics/stores-performance?from=2026-13-01");
		expect(bad.res.status).toBe(400);
		expect(bad.body.errors?.length).toBeGreaterThan(0);
		const foreign = await get(
			`/v1/analytics/stores-performance?storeId=${FOREIGN.id}`,
		);
		expect(foreign.res.status).toBe(404);
	});
});

describe("GET /v1/analytics/kiosks-performance", () => {
	it("per kiosk with ISO dates", async () => {
		const { res, body } = await get(
			`/v1/analytics/kiosks-performance?from=2026-11-01&to=2026-11-10&storeId=${CENTRO.id}&origin=station`,
		);
		expect(res.status).toBe(200);
		expect(body.data).toMatchObject({
			totals: { kiosks: 1, active: 1, impressions: 2 },
			kiosks: [
				{
					name: "Entrada",
					storeName: "Centro",
					lastSeenAt: "2026-11-10T14:00:00.000Z",
					impressions: 1,
				},
			],
			unattributedImpressions: 1,
		});
		expect(
			(body.data.recent as { requestedAt: string }[])[0]?.requestedAt,
		).toBe("2026-11-10T12:00:00.000Z");
	});
});

describe("GET /v1/analytics/engagement-today", () => {
	it("today's interactions, conversion and recurrence", async () => {
		const { res, body } = await get(
			`/v1/analytics/engagement-today?storeId=${CENTRO.id}`,
		);
		expect(res.status).toBe(200);
		expect(body.data).toEqual({
			interactions: 1,
			yes: 1,
			registered: 0,
			conversionRate: 100,
			recurrenceRate: 0,
		});
	});

	it("400 for a malformed store id, 404 for another organization's", async () => {
		expect(
			(await get("/v1/analytics/engagement-today?storeId=x")).res.status,
		).toBe(400);
		expect(
			(await get(`/v1/analytics/engagement-today?storeId=${FOREIGN.id}`)).res
				.status,
		).toBe(404);
	});
});
