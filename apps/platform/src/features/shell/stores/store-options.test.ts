import { describe, expect, it } from "vitest";
import { list, mockFetch } from "@/testing/fetch-mock";
import {
	ALL_STORES,
	fetchStoreOptions,
	pickerSummary,
	toggleStore,
} from "./store-options";

const stores = [
	{ id: "a", name: "Centro" },
	{ id: "b", name: "Bairro" },
];

describe("pickerSummary", () => {
	it("follows the MVP texts", () => {
		expect(pickerSummary([], stores)).toBe("Selecione uma ou mais lojas");
		expect(pickerSummary(["a"], stores)).toBe("Centro");
		expect(pickerSummary(["a", "b"], stores)).toBe("TODAS AS LOJAS");
		expect(pickerSummary(["a", "x"], stores)).toBe("2 lojas selecionadas");
		expect(pickerSummary(["x"], stores)).toBe("1 loja selecionada");
	});
});

describe("toggleStore", () => {
	it("adds and removes one store", () => {
		expect(toggleStore([], "a", stores)).toEqual(["a"]);
		expect(toggleStore(["a", "b"], "a", stores)).toEqual(["b"]);
	});

	it("selects every store, or clears them when all are selected", () => {
		expect(toggleStore(["a"], ALL_STORES, stores)).toEqual(["a", "b"]);
		expect(toggleStore(["a", "b"], ALL_STORES, stores)).toEqual([]);
	});
});

describe("fetchStoreOptions", () => {
	it("asks for active stores by name", async () => {
		const api = mockFetch({ "GET /v1/stores": () => list(stores) });
		expect(await fetchStoreOptions()).toEqual(stores);
		const request = api.requests[0];
		expect(request?.url.searchParams.get("status")).toBe("active");
		expect(request?.url.searchParams.get("sort")).toBe("name:asc");
		expect(request?.url.searchParams.get("limit")).toBe("100");
	});
});
