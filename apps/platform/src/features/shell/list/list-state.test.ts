import { describe, expect, it } from "vitest";
import {
	nextPageState,
	normalizePageSize,
	previousPageState,
	sortingFromParam,
	sortingToParam,
} from "./list-state";

describe("sort ↔ URL", () => {
	it("reads field:direction", () => {
		expect(sortingFromParam("code:desc")).toEqual([{ id: "code", desc: true }]);
		expect(sortingFromParam("name:asc")).toEqual([{ id: "name", desc: false }]);
		expect(sortingFromParam("name:up")).toEqual([]);
		expect(sortingFromParam("")).toEqual([]);
	});

	it("writes the first column or the fallback", () => {
		expect(sortingToParam([{ id: "city", desc: false }], "code:asc")).toBe(
			"city:asc",
		);
		expect(sortingToParam([{ id: "city", desc: true }], "code:asc")).toBe(
			"city:desc",
		);
		expect(sortingToParam([], "code:asc")).toBe("code:asc");
	});
});

describe("page size", () => {
	it("accepts 12, 24 and 48 only", () => {
		expect(normalizePageSize(24)).toBe(24);
		expect(normalizePageSize(100)).toBe(12);
	});
});

describe("cursor stack", () => {
	it("goes forward and back without offsets", () => {
		const first = nextPageState([], null, "c1");
		expect(first).toEqual({ stack: [""], cursor: "c1" });
		const second = nextPageState(first.stack, first.cursor, "c2");
		expect(second).toEqual({ stack: ["", "c1"], cursor: "c2" });
		expect(previousPageState(second.stack)).toEqual({
			stack: [""],
			cursor: "c1",
		});
		expect(previousPageState([""])).toEqual({ stack: [], cursor: null });
		expect(previousPageState([])).toEqual({ stack: [], cursor: null });
	});
});
