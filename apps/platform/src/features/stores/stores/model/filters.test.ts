import { describe, expect, it } from "vitest";
import {
	companyEditHref,
	companyHref,
	companyListQuery,
	normalizeCompanySort,
} from "../../companies/model/filters";
import {
	normalizeSort,
	STORE_SORT_DEFAULT,
	statusesOf,
	storeEditHref,
	storeExportQuery,
	storeHref,
	storeListQuery,
} from "./filters";

const params = {
	search: " centro ",
	status: "active,bogus",
	company: "c-1",
	sort: "city:desc",
	size: 24,
	cursor: "abc",
};

describe("store list filters", () => {
	it("maps the URL state to the API query", () => {
		expect(storeListQuery(params)).toEqual({
			search: "centro",
			status: "active",
			companyId: "c-1",
			sort: "city:desc",
			limit: 24,
			cursor: "abc",
		});
		expect(
			storeListQuery({
				search: "",
				status: "",
				company: "",
				sort: "x",
				size: 12,
				cursor: null,
			}),
		).toEqual({
			search: undefined,
			status: undefined,
			companyId: undefined,
			sort: STORE_SORT_DEFAULT,
			limit: 12,
			cursor: undefined,
		});
	});

	it("exports with the same filters and no paging", () => {
		expect(storeExportQuery(params)).toEqual({
			search: "centro",
			status: "active",
			companyId: "c-1",
			sort: "city:desc",
		});
	});

	it("keeps known statuses and sorts only", () => {
		expect(statusesOf("inactive,active,x")).toEqual(["inactive", "active"]);
		expect(normalizeSort("name:sideways")).toBe(STORE_SORT_DEFAULT);
		expect(normalizeSort("createdAt:desc")).toBe("createdAt:desc");
		expect(storeHref("s-1")).toBe("/stores/s-1");
		expect(storeEditHref("s-1")).toBe("/stores/s-1/edit");
	});
});

describe("company list filters", () => {
	it("maps the URL state to the API query", () => {
		expect(
			companyListQuery({
				search: "bom",
				status: "inactive",
				sort: "legalName:desc",
				size: 12,
				cursor: null,
			}),
		).toEqual({
			search: "bom",
			status: "inactive",
			sort: "legalName:desc",
			limit: 12,
			cursor: undefined,
		});
		expect(
			companyListQuery({
				search: "",
				status: "",
				sort: "bad",
				size: 12,
				cursor: "c",
			}),
		).toMatchObject({ status: undefined, sort: "tradeName:asc", cursor: "c" });
		expect(normalizeCompanySort("tradeName:up")).toBe("tradeName:asc");
		expect(companyHref("c-1")).toBe("/companies/c-1");
		expect(companyEditHref("c-1")).toBe("/companies/c-1/edit");
	});
});
