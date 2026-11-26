import { afterAll, describe, expect, it } from "bun:test";
import { createPlatformFixture } from "./testing/platform-fixture";

const f = await createPlatformFixture();
afterAll(() => f.close());

type Operation = { tags: string[]; responses?: Record<string, unknown> };
type Spec = {
	tags: { name: string }[];
	paths: Record<string, Record<string, Operation>>;
	components: { securitySchemes: Record<string, unknown> };
};

describe("createPlatformApi docs", () => {
	it("documents platform routes with the three security schemes", async () => {
		const spec = (await (await f.call("/docs/json")).json()) as Spec;
		expect(Object.keys(spec.components.securitySchemes).sort()).toEqual([
			"apiKeyAuth",
			"bearerAuth",
			"cookieAuth",
		]);
		for (const path of [
			"/v1/me",
			"/v1/organization/members",
			"/v1/organization/api-keys",
		]) {
			expect(spec.paths[path]).toBeUndefined();
		}
		expect(Object.keys(spec.paths).some((p) => p.startsWith("/api/auth"))).toBe(
			false,
		);
	});

	it("documents every area of OfertaHub with their Problems", async () => {
		const spec = (await (await f.call("/docs/json")).json()) as Spec;
		const tags = spec.tags.map((t) => t.name);
		expect(tags).toEqual(
			expect.arrayContaining([
				"Stores",
				"Companies",
				"Geo",
				"Files",
				"Account",
			]),
		);
		const createStore = spec.paths["/v1/stores"]?.post;
		expect(createStore?.tags).toEqual(["Stores"]);
		expect(Object.keys(createStore?.responses ?? {}).sort()).toEqual(
			["201", "400", "401", "403", "409"].sort(),
		);
		for (const path of [
			"/v1/companies",
			"/v1/kiosks",
			"/v1/promotions",
			"/v1/contacts",
			"/v1/message-campaigns",
			"/v1/analytics/dashboard",
			"/v1/account",
			"/v1/integrations/status",
			"/v1/geo/cnpj/{cnpj}",
			"/v1/uploads/logos",
		]) {
			expect(spec.paths[path]).toBeDefined();
		}
	});

	it("lets the browser send the Totem station headers (CORS)", async () => {
		const res = await f.call("/v1/station/snapshot", {
			method: "OPTIONS",
			headers: {
				origin: "http://localhost:3001",
				"access-control-request-method": "GET",
				"access-control-request-headers": "x-station-id,x-station-secret",
			},
		});
		await res.text();
		expect(
			res.headers.get("access-control-allow-headers")?.toLowerCase(),
		).toContain("x-station-secret");
	});

	it("allows the Totem web origin (:5173) for station activate", async () => {
		const res = await f.call("/v1/station/activate", {
			method: "OPTIONS",
			headers: {
				origin: "http://localhost:5173",
				"access-control-request-method": "POST",
				"access-control-request-headers": "content-type",
			},
		});
		await res.text();
		expect(res.headers.get("access-control-allow-origin")).toBe(
			"http://localhost:5173",
		);
	});

	it("serves the Scalar UI", async () => {
		expect((await f.call("/docs")).status).toBe(200);
	});
});
