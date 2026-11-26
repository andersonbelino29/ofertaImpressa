import { afterAll, describe, expect, it } from "bun:test";
import { createGeoFixture } from "./geo.fixture";

const f = await createGeoFixture();
afterAll(() => f.close());

describe("createGeoFixture", () => {
	it("mounts geo with fake providers that tests can fill", async () => {
		f.addresses.addresses.set("88010000", {
			zipCode: "88010000",
			street: "Rua Felipe Schmidt",
			complement: null,
			neighborhood: "Centro",
			city: "Florianópolis",
			state: "SC",
		});
		const res = await f.call("/v1/geo/zip/88010-000", {
			headers: f.owner.bearer,
		});
		expect(res.status).toBe(200);
		await res.json();
	});
});
