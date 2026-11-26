import type { SortingState } from "@tanstack/react-table";

export const PAGE_SIZES = [12, 24, 48] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

/** `code:asc` ↔ TanStack sorting (one column). */
export function sortingFromParam(sort: string): SortingState {
	const [id, direction] = sort.split(":");
	if (!id || (direction !== "asc" && direction !== "desc")) return [];
	return [{ id, desc: direction === "desc" }];
}

export function sortingToParam(
	sorting: SortingState,
	fallback: string,
): string {
	const first = sorting[0];
	return first ? `${first.id}:${first.desc ? "desc" : "asc"}` : fallback;
}

export function normalizePageSize(value: number): PageSize {
	return (PAGE_SIZES as readonly number[]).includes(value)
		? (value as PageSize)
		: 12;
}

/**
 * Cursor pagination keeps a stack of the cursors already visited, so
 * "previous" goes back without the API offering offsets.
 */
export function nextPageState(
	stack: string[],
	current: string | null,
	next: string,
) {
	return { stack: [...stack, current ?? ""], cursor: next };
}

export function previousPageState(stack: string[]) {
	const previous = stack.at(-1);
	return { stack: stack.slice(0, -1), cursor: previous ? previous : null };
}
