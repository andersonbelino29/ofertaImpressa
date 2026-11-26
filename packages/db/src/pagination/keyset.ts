import {
	decodeKeyset,
	encodeKeyset,
	type Page,
	type PageResult,
	type SortDirection,
	sortKey,
} from "@offer-hub/kernel";
import { and, asc, desc, eq, gt, lt, or, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

/**
 * Keyset pagination on (sort column, id): ORDER BY, the "after cursor"
 * condition and the next cursor, for any allowed sort.
 */
export function keyset(
	sort: { field: string; direction: SortDirection },
	column: PgColumn,
	id: PgColumn,
	page: Page,
	toParam: (value: string) => unknown = (value) => value,
) {
	const key = sortKey(sort);
	const dir = sort.direction === "asc" ? asc : desc;
	const after = sort.direction === "asc" ? gt : lt;
	let where: SQL | undefined;
	if (page.cursor) {
		const cursor = decodeKeyset(page.cursor, key);
		const value = toParam(cursor.value);
		where = or(
			after(column, value),
			and(eq(column, value), after(id, cursor.id)),
		);
	}
	return {
		where,
		orderBy: [dir(column), dir(id)],
		take: page.limit + 1,
		result<T extends { id: string }>(
			rows: T[],
			sortValueOf: (row: T) => string,
		): PageResult<T> {
			const items = rows.slice(0, page.limit);
			const last = items.at(-1);
			return {
				items,
				nextCursor:
					rows.length > page.limit && last
						? encodeKeyset({ sort: key, value: sortValueOf(last), id: last.id })
						: null,
			};
		},
	};
}

export const escapeLike = (value: string) =>
	value.replace(/[\\%_]/g, (c) => `\\${c}`);
