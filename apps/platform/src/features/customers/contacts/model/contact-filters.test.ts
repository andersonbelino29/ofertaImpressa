import { describe, expect, it } from "vitest";
import {
	CONTACT_SORT_DEFAULT,
	contactExportQuery,
	contactHref,
	contactListQuery,
	normalizeSort,
	storeIdsOf,
} from "./contact-filters";

const base = {
	tab: "all" as const,
	store: "all",
	search: "",
	sort: CONTACT_SORT_DEFAULT,
	size: 12,
	cursor: null,
};

describe("contact filters", () => {
	it("maps the URL state to the API query", () => {
		expect(contactListQuery(base)).toEqual({
			tab: undefined,
			storeId: undefined,
			search: undefined,
			sort: "createdAt:desc",
			limit: 12,
			cursor: undefined,
		});
		expect(
			contactListQuery({
				...base,
				tab: "new",
				store: "s1",
				search: " ana ",
				sort: "name:asc",
				cursor: "c1",
			}),
		).toEqual({
			tab: "new",
			storeId: ["s1"],
			search: "ana",
			sort: "name:asc",
			limit: 12,
			cursor: "c1",
		});
	});

	it("drops paging from the export query", () => {
		expect(
			contactExportQuery({ ...base, tab: "inactive", cursor: "x" }),
		).toEqual({
			tab: "inactive",
			storeId: undefined,
			search: undefined,
			sort: "createdAt:desc",
		});
	});

	it("falls back to the default sort for unknown values", () => {
		expect(normalizeSort("tags:asc")).toBe(CONTACT_SORT_DEFAULT);
		expect(normalizeSort("name:up")).toBe(CONTACT_SORT_DEFAULT);
		expect(normalizeSort("name:desc")).toBe("name:desc");
	});

	it("reads the store filter and builds hrefs", () => {
		expect(storeIdsOf("all")).toBeUndefined();
		expect(storeIdsOf("")).toBeUndefined();
		expect(storeIdsOf("s1")).toEqual(["s1"]);
		expect(contactHref("c1")).toBe("/contacts/c1");
	});
});
