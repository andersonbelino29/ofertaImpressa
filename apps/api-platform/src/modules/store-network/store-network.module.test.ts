import { afterAll, describe, expect, it } from "bun:test";
import {
	type Body,
	companyBody,
	createStoreNetworkFixture,
	storeBody,
} from "./store-network.fixture";

const f = await createStoreNetworkFixture("flow");
afterAll(() => f.close());

describe("storeNetworkModule (critical flow)", () => {
	it("a new owner registers the company, a store and its hours, then finds it through the directory", async () => {
		const { bearer, organizationId } = await f.signUpWithOrg(
			"founder@mercado.com",
			"mercado",
		);
		const company = await f.send(
			"POST",
			"/v1/companies",
			bearer,
			companyBody(),
		);
		const companyId = ((await company.json()) as Body<{ id: string }>).data.id;
		const store = await f.send(
			"POST",
			"/v1/stores",
			bearer,
			storeBody(companyId, { cnpj: "45.997.418/0001-53" }),
		);
		expect(store.status).toBe(201);
		const storeId = ((await store.json()) as Body<{ id: string }>).data.id;
		await (
			await f.send("PUT", `/v1/stores/${storeId}/opening-hours`, bearer, {
				openingHours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
					weekday,
					open: true,
					from: "07:00",
					to: "21:00",
				})),
			})
		).json();
		expect(await f.storeNetwork.directory.listActive(organizationId)).toEqual([
			expect.objectContaining({
				id: storeId,
				name: "Mercado Central Centro",
				status: "active",
			}),
		]);
		expect(f.events.events.map((e) => e.type)).toEqual([
			"company.created",
			"store.created",
			"store.updated",
		]);
	});
});
