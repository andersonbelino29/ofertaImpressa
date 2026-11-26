import { afterAll, describe, expect, it } from "bun:test";
import {
	companyBody,
	createStoreNetworkFixture,
	storeBody,
} from "./store-network.fixture";

const f = await createStoreNetworkFixture("fixture");
afterAll(() => f.close());

describe("createStoreNetworkFixture", () => {
	it("mounts the routes with fake references and builds valid bodies", async () => {
		const company = await f.send(
			"POST",
			"/v1/companies",
			f.owner.bearer,
			companyBody(),
		);
		expect(company.status).toBe(201);
		const { id } = ((await company.json()) as { data: { id: string } }).data;
		expect(storeBody(id)).toMatchObject({
			companyId: id,
			name: "Mercado Central Centro",
		});
		expect(await f.references.countByStore(f.owner.organizationId, "x")).toBe(
			0,
		);
	});
});
