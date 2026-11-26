import { describe, expect, it } from "vitest";
import {
	contactListHref,
	LIST_SORT_DEFAULT,
	listListQuery,
	memberListQuery,
} from "./list-filters";

const base = { search: "", sort: LIST_SORT_DEFAULT, size: 12, cursor: null };

describe("list filters", () => {
	it("maps the URL state to the API query", () => {
		expect(listListQuery(base)).toEqual({
			search: undefined,
			sort: "name:asc",
			limit: 12,
			cursor: undefined,
		});
		expect(
			listListQuery({
				...base,
				search: " vip ",
				sort: "createdAt:desc",
				cursor: "c",
			}),
		).toEqual({
			search: "vip",
			sort: "createdAt:desc",
			limit: 12,
			cursor: "c",
		});
	});

	it("falls back to the default sort", () => {
		expect(listListQuery({ ...base, sort: "memberCount:asc" }).sort).toBe(
			"name:asc",
		);
		expect(memberListQuery({ ...base, sort: "name:sideways" }).sort).toBe(
			"name:asc",
		);
		expect(memberListQuery({ ...base, sort: "createdAt:asc" }).sort).toBe(
			"createdAt:asc",
		);
	});

	it("builds the detail href", () => {
		expect(contactListHref("l1")).toBe("/contact-lists/l1");
	});
});
