import type { PageMeta } from "../schemas/page-meta.schema";
import { encodeCursor } from "./cursor";

export function paginate<T>(
	rows: T[],
	limit: number,
	cursorOf: (row: T) => unknown,
): { items: T[]; page: PageMeta } {
	const hasMore = rows.length > limit;
	const items = hasMore ? rows.slice(0, limit) : rows;
	const last = items.at(-1);
	return {
		items,
		page: {
			limit,
			hasMore,
			nextCursor:
				hasMore && last !== undefined ? encodeCursor(cursorOf(last)) : null,
		},
	};
}
