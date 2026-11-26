import { afterAll, describe, expect, it } from "bun:test";
import { createGeoFixture } from "./geo.fixture";
import { geoTags } from "./geo.module";

const f = await createGeoFixture();
afterAll(() => f.close());

describe("geoModule", () => {
	it("mounts /v1/geo behind authentication and documents the Geo section", async () => {
		const res = await f.call("/v1/geo/zip/01310100");
		await res.text();
		expect(res.status).toBe(401);
		expect(geoTags.map((t) => t.name)).toEqual(["Geo"]);
	});
});
