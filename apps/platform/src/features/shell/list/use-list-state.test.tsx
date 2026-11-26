import { act, renderHook } from "@testing-library/react";
import { parseAsInteger, parseAsString } from "nuqs";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { Providers } from "@/testing/render";
import { useListState } from "./use-list-state";

const parsers = {
	search: parseAsString.withDefault(""),
	sort: parseAsString.withDefault("name:asc"),
	size: parseAsInteger.withDefault(12),
	cursor: parseAsString,
};

type Params = {
	search: string;
	sort: string;
	size: number;
	cursor: string | null;
};

const wrapper = ({ children }: { children: ReactNode }) => (
	<Providers>{children}</Providers>
);

describe("useListState", () => {
	it("walks pages with a cursor stack and goes back to page 1 on filter, sort or size", () => {
		const { result } = renderHook(
			() => useListState<Params>(parsers, "name:asc"),
			{
				wrapper,
			},
		);
		expect(result.current.page).toBe(1);
		expect(result.current.hasPreviousPage).toBe(false);
		act(() => result.current.next("c1"));
		expect(result.current.params.cursor).toBe("c1");
		expect(result.current.page).toBe(2);
		act(() => result.current.next("c2"));
		expect(result.current.page).toBe(3);
		act(() => result.current.previous());
		expect(result.current.params.cursor).toBe("c1");
		act(() => result.current.setFilters({ search: "arroz" }));
		expect(result.current.params).toMatchObject({
			search: "arroz",
			cursor: null,
		});
		expect(result.current.page).toBe(1);
		act(() => result.current.setSorting([{ id: "name", desc: true }]));
		expect(result.current.params.sort).toBe("name:desc");
		expect(result.current.sorting).toEqual([{ id: "name", desc: true }]);
		act(() => result.current.setPageSize(24));
		expect(result.current.params.size).toBe(24);
	});
});
