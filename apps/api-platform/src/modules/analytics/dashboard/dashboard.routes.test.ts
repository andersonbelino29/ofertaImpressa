import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { createUnitOfWork } from "@offer-hub/analytics/infra";
import { createAnalyticsModule } from "@offer-hub/analytics/module";
import {
	acceptedJourney,
	at,
	contact,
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
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../../testing/area-fixture";
import { analyticsModule } from "../analytics.module";

type Overview = {
	period: { from: string; to: string; days: number };
	flowToday: { coupons: number };
	kpis: {
		impressions: {
			value: number;
			flowRate: number | null;
			flowNote: string | null;
		};
		newContacts: { value: number; rate: number };
		kiosks: { active: number; total: number };
	};
	ranking: { name: string; impressions: number }[];
	insights: { kind: string }[];
};

const stores = new FakeStoreLookup();
const kiosks = new FakeKioskDirectory();
const contacts = new FakeContactDirectory();
const offers = new FakeOfferCatalog();
const f = await createAreaFixture((t) =>
	analyticsModule({
		auth: t.auth,
		analytics: createAnalyticsModule({
			uow: createUnitOfWork(t.db),
			events: new RecordingEventPublisher(),
			clock: new FixedClock("2026-11-10T15:00:00.000Z"),
			stores,
			kiosks,
			contacts,
			offers,
		}),
	}),
);
afterAll(() => f.close());

const owner = f.owner.bearer;
const CENTRO = storeRef(1, { name: "Centro; Sul" });
const BAIRRO = storeRef(2, { name: "Bairro" });
const FOREIGN = storeRef(3);
let member: Record<string, string>;

beforeAll(async () => {
	const org = f.owner.organizationId;
	stores.add(org, CENTRO);
	stores.add(org, BAIRRO);
	const other = await f.signUpWithOrg("owner@other.com", "other");
	stores.add(other.organizationId, FOREIGN);
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	const c = contact(CENTRO.id, at("2026-11-09"));
	contacts.add(org, c);
	kiosks.addJourney(org, acceptedJourney(c));
	kiosks.addJourney(org, journey(CENTRO.id, at("2026-11-08")));
	kiosks.addJourney(org, journey(BAIRRO.id, at("2026-11-08")));
	kiosks.addJourney(
		org,
		journey(BAIRRO.id, at("2026-11-08"), { origin: "simulation" }),
	);
	kiosks.addKiosk(org, kioskRef(1, CENTRO.id));
	offers.set(org, "2026-11-10", {
		storeId: CENTRO.id,
		promotions: 1,
		items: 4,
	});
	for (const [storeId, coupons] of [
		[CENTRO.id, 120],
		[BAIRRO.id, 80],
	] as const) {
		const res = await f.send("PUT", "/v1/analytics/store-flows", owner, {
			storeId,
			day: "2026-11-10",
			coupons,
		});
		await res.text();
	}
});

const get = async (path: string, headers: Record<string, string> = owner) => {
	const res = await f.call(path, { headers });
	return { res, body: await res.json() };
};

describe("GET /v1/analytics/dashboard", () => {
	it("401 without credentials", async () => {
		const res = await f.call("/v1/analytics/dashboard");
		await res.text();
		expect(res.status).toBe(401);
	});

	it("the last 7 days for a member", async () => {
		const { res, body } = await get("/v1/analytics/dashboard", member);
		expect(res.status).toBe(200);
		const data = (body as { data: Overview }).data;
		expect(data.period).toEqual({
			from: "2026-11-04",
			to: "2026-11-10",
			days: 7,
			previousFrom: "2026-10-28",
			previousTo: "2026-11-03",
		} as never);
		expect(data.kpis.impressions).toMatchObject({
			value: 4,
			flowRate: null,
			flowNote: "incomplete",
		});
		expect(data.kpis.newContacts).toMatchObject({ value: 1, rate: 25 });
		expect(data.kpis.kiosks).toMatchObject({ active: 1, total: 1 });
		expect(data.flowToday).toEqual({ coupons: 200 });
		expect(data.ranking.map((r) => [r.name, r.impressions])).toEqual([
			["Centro; Sul", 2],
			["Bairro", 2],
		]);
		expect(data.insights[0]?.kind).toBe("store_without_offers");
	});

	it("filters a store and an origin; a complete flow gives the rate", async () => {
		const { body } = await get(
			`/v1/analytics/dashboard?from=2026-11-10&to=2026-11-10&storeId=${CENTRO.id}&origin=station`,
		);
		const data = (body as { data: Overview }).data;
		expect(data.kpis.impressions).toMatchObject({
			value: 0,
			flowRate: 0,
			flowNote: null,
		});
		expect(data.flowToday.coupons).toBe(120);
	});

	it("400 for a period over 366 days and for an unknown origin", async () => {
		const long = await get(
			"/v1/analytics/dashboard?from=2025-01-01&to=2026-11-10",
		);
		expect(long.res.status).toBe(400);
		expect((long.body as Problem).errors?.[0]).toMatchObject({
			path: "to",
			message: "Selecione um intervalo válido de até 366 dias.",
		});
		const origin = await get("/v1/analytics/dashboard?origin=legacy");
		expect(origin.res.status).toBe(400);
		expect((origin.body as Problem).errors?.length).toBeGreaterThan(0);
	});

	it("404 for a store of another organization", async () => {
		const { res } = await get(`/v1/analytics/dashboard?storeId=${FOREIGN.id}`);
		expect(res.status).toBe(404);
	});
});

describe("GET /v1/analytics/dashboard/export.csv", () => {
	it("BOM, `;`, the store comparison and the period file name", async () => {
		const res = await f.call(
			"/v1/analytics/dashboard/export.csv?from=2026-11-04&to=2026-11-10",
			{ headers: owner },
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toContain("text/csv");
		expect(res.headers.get("content-disposition")).toContain(
			"OfertaHub_2026-11-04_2026-11-10.csv",
		);
		const bytes = new Uint8Array(await res.arrayBuffer());
		const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
		expect(text).toBe(
			"﻿Loja;Impressões;Novos cadastros;Ofertas vigentes\r\n" +
				'"Centro; Sul";2;1;1\r\n' +
				"Bairro;2;0;0\r\n",
		);
	});

	it("400 with errors for a bad period", async () => {
		const { res, body } = await get(
			"/v1/analytics/dashboard/export.csv?from=2026-11-10&to=2026-11-01",
		);
		expect(res.status).toBe(400);
		expect((body as Problem).code).toBe("invalid_input");
	});
});
