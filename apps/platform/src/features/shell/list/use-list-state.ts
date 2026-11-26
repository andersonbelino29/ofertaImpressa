"use client";

import type { SortingState } from "@tanstack/react-table";
import { type ParserMap, useQueryStates } from "nuqs";
import { useState } from "react";
import {
	nextPageState,
	normalizePageSize,
	previousPageState,
	sortingFromParam,
	sortingToParam,
} from "@/features/shell/list/list-state";

type ListParams = { sort: string; size: number; cursor: string | null };

/**
 * Filters, sort, page size and cursor live in the URL (shareable links, the
 * back button works). Changing a filter, the sort or the size goes back to
 * the first page; "previous" walks a stack of visited cursors.
 */
export function useListState<P extends ListParams>(
	parsers: ParserMap,
	fallbackSort: string,
) {
	const [raw, setRaw] = useQueryStates(parsers, { history: "push" });
	const params = raw as unknown as P;
	const [stack, setStack] = useState<string[]>([]);

	const setFilters = (patch: Partial<Omit<P, "cursor">>) => {
		setStack([]);
		void setRaw({ ...patch, cursor: null } as never);
	};

	return {
		params: { ...params, size: normalizePageSize(params.size) },
		setFilters,
		sorting: sortingFromParam(params.sort),
		setSorting: (sorting: SortingState) =>
			setFilters({ sort: sortingToParam(sorting, fallbackSort) } as Partial<
				Omit<P, "cursor">
			>),
		setPageSize: (size: number) =>
			setFilters({ size } as Partial<Omit<P, "cursor">>),
		page: stack.length + 1,
		hasPreviousPage: params.cursor !== null,
		next: (nextCursor: string) => {
			const state = nextPageState(stack, params.cursor, nextCursor);
			setStack(state.stack);
			void setRaw({ cursor: state.cursor } as never);
		},
		previous: () => {
			const state = previousPageState(stack);
			setStack(state.stack);
			void setRaw({ cursor: state.cursor } as never);
		},
	};
}

export type ListState<P extends ListParams> = ReturnType<
	typeof useListState<P>
>;
