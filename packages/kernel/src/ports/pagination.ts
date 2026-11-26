export type SortDirection = "asc" | "desc";

export type Sort<F extends string = string> = {
	field: F;
	direction: SortDirection;
};

/** `cursor` is opaque: the `nextCursor` of the previous page, unchanged. */
export type Page = { limit: number; cursor?: string };

export type PageResult<T> = { items: T[]; nextCursor: string | null };
