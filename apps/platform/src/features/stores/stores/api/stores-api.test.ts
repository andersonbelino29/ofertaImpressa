import { describe, expect, it } from "vitest";
import { list, mockFetch, ok } from "@/testing/fetch-mock";
import { companiesApi } from "../../companies/api/companies-api";
import { geoApi } from "../../shared/api/geo-api";
import { cnpjLookupFixture, companyFixture, storeFixture } from "../../testing";
import { defaultWeek } from "../model/opening-hours";
import { emptyStoreForm, toStoreInput } from "../model/store-form";
import { storesApi } from "./stores-api";

const noContent = () => new Response(null, { status: 204 });

describe("storesApi", () => {
	it("lists with filters and maps the page", async () => {
		const api = mockFetch({
			"GET /v1/stores": () => list([storeFixture()], "next"),
		});
		const page = await storesApi.list({ status: "active,inactive", limit: 12 });
		expect(page).toEqual({ items: [storeFixture()], nextCursor: "next" });
		expect(api.requests[0]?.url.searchParams.get("status")).toBe(
			"active,inactive",
		);
	});

	it("reads, creates, updates, changes status, sets hours, deletes and exports", async () => {
		const api = mockFetch({
			"GET /v1/stores/summary": () => ok({ active: 2, inactive: 1, total: 3 }),
			"GET /v1/stores/export.csv": () =>
				new Response("id;nome\n", { headers: { "content-type": "text/csv" } }),
			"GET /v1/stores/s-1": () => ok(storeFixture()),
			"POST /v1/stores": () => ok(storeFixture()),
			"PATCH /v1/stores/s-1": () => ok(storeFixture({ name: "X" })),
			"POST /v1/stores/s-1/status": () =>
				ok(storeFixture({ status: "inactive" })),
			"PUT /v1/stores/s-1/opening-hours": () => ok(storeFixture()),
			"DELETE /v1/stores/s-1": noContent,
		});
		expect(await storesApi.summary()).toEqual({
			active: 2,
			inactive: 1,
			total: 3,
		});
		expect((await storesApi.get("s-1")).id).toBe("s-1");
		const input = toStoreInput({
			...emptyStoreForm("c-1"),
			legalName: "L",
			name: "N",
		});
		await storesApi.create(input);
		expect(api.last("POST", /\/v1\/stores$/)?.body).toEqual(input);
		expect((await storesApi.update("s-1", { name: "X" })).name).toBe("X");
		expect((await storesApi.changeStatus("s-1", "inactive")).status).toBe(
			"inactive",
		);
		expect(api.last("POST", /status$/)?.body).toEqual({ status: "inactive" });
		await storesApi.setOpeningHours("s-1", defaultWeek());
		expect(api.last("PUT", /opening-hours$/)?.body).toEqual({
			openingHours: defaultWeek(),
		});
		await storesApi.delete("s-1");
		expect(api.last("DELETE", /s-1$/)).toBeTruthy();
		const blob = await storesApi.exportCsv({ search: "x" });
		expect(await blob.text()).toBe("id;nome\n");
		expect(
			api.last("GET", /export\.csv$/)?.url.searchParams.get("search"),
		).toBe("x");
	});
});

describe("companiesApi", () => {
	it("covers every call", async () => {
		const api = mockFetch({
			"GET /v1/companies": () => list([companyFixture()]),
			"GET /v1/companies/summary": () =>
				ok({ active: 1, inactive: 0, total: 1 }),
			"GET /v1/companies/c-1": () => ok(companyFixture()),
			"POST /v1/companies": () => ok(companyFixture()),
			"PATCH /v1/companies/c-1": () => ok(companyFixture({ tradeName: "Y" })),
			"POST /v1/companies/c-1/status": () =>
				ok(companyFixture({ status: "inactive" })),
			"DELETE /v1/companies/c-1": noContent,
		});
		expect(await companiesApi.list({ status: "active" })).toEqual({
			items: [companyFixture()],
			nextCursor: null,
		});
		expect((await companiesApi.summary()).total).toBe(1);
		expect((await companiesApi.get("c-1")).id).toBe("c-1");
		await companiesApi.create({
			legalName: "L",
			tradeName: "T",
			cnpj: null,
			email: "a@b.co",
			whatsapp: "48999991234",
			phone: null,
			zipCode: null,
			street: null,
			number: null,
			complement: null,
			neighborhood: null,
			city: null,
			state: null,
		});
		expect(api.last("POST", /companies$/)?.body).toMatchObject({
			tradeName: "T",
		});
		expect(
			(await companiesApi.update("c-1", { tradeName: "Y" })).tradeName,
		).toBe("Y");
		expect((await companiesApi.changeStatus("c-1", "inactive")).status).toBe(
			"inactive",
		);
		await companiesApi.delete("c-1");
		expect(api.last("DELETE", /c-1$/)).toBeTruthy();
	});
});

describe("geoApi", () => {
	it("looks up CNPJ and CEP and uploads the logo", async () => {
		const api = mockFetch({
			"GET /v1/geo/cnpj/11222333000181": () => ok(cnpjLookupFixture()),
			"GET /v1/geo/zip/88010000": () =>
				ok({
					zipCode: "88010000",
					street: "Rua A",
					complement: null,
					neighborhood: "Centro",
					city: "Florianópolis",
					state: "SC",
				}),
			"POST /v1/uploads/logos": () =>
				ok({ url: "https://cdn/logo.png", key: "logos/1.png" }),
		});
		expect((await geoApi.cnpj("11222333000181")).legalName).toBe(
			"Atacadão Sul LTDA",
		);
		expect((await geoApi.zip("88010000")).city).toBe("Florianópolis");
		const result = await geoApi.uploadLogo(
			new File(["x"], "logo.png", { type: "image/png" }),
		);
		expect(result).toEqual({ url: "https://cdn/logo.png", key: "logos/1.png" });
		expect(api.last("POST", /logos$/)?.method).toBe("POST");
	});
});
