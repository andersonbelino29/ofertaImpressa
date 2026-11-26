import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createUnitOfWork } from "@offer-hub/analytics/infra";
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
import { API_KEY_CONFIG } from "@offer-hub/auth";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { analyticsModule } from "../analytics.module";

type Body<T> = { data: T };
type FlowValue = {
	storeId: string;
	day: string;
	coupons: number | null;
	updatedAt: string | null;
};

const stores = new FakeStoreLookup();
const f = await createAreaFixture((t) =>
	analyticsModule({
		auth: t.auth,
		analytics: createAnalyticsModule({
			uow: createUnitOfWork(t.db),
			events: new RecordingEventPublisher(),
			clock: new FixedClock("2026-11-10T15:00:00.000Z"),
			stores,
			kiosks: new FakeKioskDirectory(),
			contacts: new FakeContactDirectory(),
			offers: new FakeOfferCatalog(),
		}),
	}),
);
afterAll(() => f.close());

const owner = f.owner.bearer;
const STORE = storeRef(1, { name: "Centro" });
const FOREIGN = storeRef(2, { name: "Outra rede" });
const PATH = "/v1/analytics/store-flows";
let member: Record<string, string>;
let readonlyKey: Record<string, string>;

beforeAll(async () => {
	stores.add(f.owner.organizationId, STORE);
	const other = await f.signUpWithOrg("owner@other.com", "other");
	stores.add(other.organizationId, FOREIGN);
	const admin = await f.joinAs("admin@acme.com", "admin");
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	const key = await f.auth.api.createApiKey({
		body: {
			configId: API_KEY_CONFIG.org,
			organizationId: f.owner.organizationId,
			userId: admin.userId,
			name: "bi",
		},
	});
	readonlyKey = { "x-api-key": key.key };
});

const query = (storeId: string, day: string) =>
	`${PATH}?storeId=${storeId}&day=${day}`;

describe("PUT /v1/analytics/store-flows", () => {
	it("401 without credentials, 403 for a read-only API key", async () => {
		const body = { storeId: STORE.id, day: "2026-11-10", coupons: 1 };
		const anonymous = await f.send("PUT", PATH, {}, body);
		await anonymous.text();
		expect(anonymous.status).toBe(401);
		const res = await f.send("PUT", PATH, readonlyKey, body);
		expect(((await res.json()) as Problem).code).toBe("forbidden");
		expect(res.status).toBe(403);
	});

	it("saves, then replaces the value of the day (a member can)", async () => {
		const first = await f.send("PUT", PATH, owner, {
			storeId: STORE.id,
			day: "2026-11-10",
			coupons: 1420,
		});
		expect(first.status).toBe(200);
		expect(((await first.json()) as Body<FlowValue>).data).toMatchObject({
			storeId: STORE.id,
			day: "2026-11-10",
			coupons: 1420,
			updatedAt: "2026-11-10T15:00:00.000Z",
		});
		const second = await f.send("PUT", PATH, member, {
			storeId: STORE.id,
			day: "2026-11-10",
			coupons: 0,
		});
		expect(((await second.json()) as Body<FlowValue>).data.coupons).toBe(0);
		const read = await f.call(query(STORE.id, "2026-11-10"), {
			headers: owner,
		});
		expect(((await read.json()) as Body<FlowValue>).data.coupons).toBe(0);
	});

	it("400 with the screen message on the field", async () => {
		const res = await f.send("PUT", PATH, owner, {
			storeId: STORE.id,
			day: "2026-11-10",
			coupons: 2.5,
		});
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).errors?.[0]).toMatchObject({
			path: "coupons",
			message: "Selecione a loja, a data e uma quantidade inteira válida.",
		});
	});

	it("404 for a store of another organization", async () => {
		const res = await f.send("PUT", PATH, owner, {
			storeId: FOREIGN.id,
			day: "2026-11-10",
			coupons: 5,
		});
		expect(res.status).toBe(404);
		expect(((await res.json()) as Problem).title).toBe("Loja não encontrada.");
	});
});

describe("GET /v1/analytics/store-flows", () => {
	it("null coupons for a day never informed", async () => {
		const res = await f.call(query(STORE.id, "2026-11-01"), {
			headers: member,
		});
		expect(res.status).toBe(200);
		expect(((await res.json()) as Body<FlowValue>).data).toEqual({
			storeId: STORE.id,
			day: "2026-11-01",
			coupons: null,
			updatedAt: null,
		});
	});

	it("400 for a bad day, 404 for another organization's store, 403 for the key", async () => {
		const bad = await f.call(query(STORE.id, "01-11-2026"), { headers: owner });
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.length).toBeGreaterThan(0);
		const foreign = await f.call(query(FOREIGN.id, "2026-11-01"), {
			headers: owner,
		});
		await foreign.text();
		expect(foreign.status).toBe(404);
		const key = await f.call(query(STORE.id, "2026-11-01"), {
			headers: readonlyKey,
		});
		await key.text();
		expect(key.status).toBe(403);
	});
});
